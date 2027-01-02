// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

//! Embeds BetterGI's main window inside the main window's content area, like a
//! page, and restores it to a normal standalone window when leaving the page.

use tauri::AppHandle;

use crate::snapshots::SnapshotError;

#[cfg(windows)]
mod platform {
    #![expect(unsafe_code, reason = "Win32 window embedding calls")]
    #![expect(
        clippy::undocumented_unsafe_blocks,
        reason = "Win32 window embedding calls: handles are checked with IsWindow or come from the window search, and buffers are sized for the call"
    )]

    use std::path::{Path, PathBuf};
    use std::sync::Mutex;
    use std::sync::atomic::{AtomicBool, AtomicIsize, AtomicU32, AtomicU64, Ordering};
    use std::thread;
    use std::time::Duration;

    use tauri::{AppHandle, Manager};
    use windows_sys::Win32::Foundation::{
        COLORREF, CloseHandle, HWND, LPARAM, LRESULT, POINT, RECT, WAIT_OBJECT_0, WPARAM,
    };
    use windows_sys::Win32::Graphics::Gdi::{
        BeginPaint, ClientToScreen, CreateRoundRectRgn, CreateSolidBrush, DeleteObject, EndPaint,
        FillRect, GetDC, GetPixel, InvalidateRect, PAINTSTRUCT, ReleaseDC, SetWindowRgn,
    };
    use windows_sys::Win32::System::LibraryLoader::GetModuleHandleW;
    use windows_sys::Win32::System::Threading::{
        OpenProcess, PROCESS_SYNCHRONIZE, PROCESS_TERMINATE, TerminateProcess, WaitForSingleObject,
    };
    use windows_sys::Win32::UI::Shell::{
        NIM_DELETE, NOTIFYICONDATAW, NOTIFYICONIDENTIFIER, Shell_NotifyIconGetRect,
        Shell_NotifyIconW,
    };
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        CreateWindowExW, DefWindowProcW, DispatchMessageW, EnumWindows, GWL_EXSTYLE, GWL_STYLE,
        GWLP_HWNDPARENT, GetClassNameW, GetClientRect, GetForegroundWindow, GetMessageW,
        GetWindowLongPtrW, GetWindowPlacement, GetWindowRect, GetWindowTextLengthW, GetWindowTextW,
        GetWindowThreadProcessId, IsIconic, IsWindow, IsWindowVisible, MA_NOACTIVATE, MSG,
        PostMessageW, RegisterClassW, RegisterWindowMessageW, SMTO_ABORTIFHUNG, SW_HIDE,
        SW_MAXIMIZE, SW_MINIMIZE, SW_RESTORE, SW_SHOWNA, SWP_FRAMECHANGED, SWP_NOACTIVATE,
        SWP_NOZORDER, SWP_SHOWWINDOW, SendMessageTimeoutW, SetWindowLongPtrW, SetWindowPos,
        ShowWindow, TranslateMessage, WINDOWPLACEMENT, WM_CLOSE, WM_ERASEBKGND, WM_MOUSEACTIVATE,
        WM_PAINT, WNDCLASSW, WS_EX_APPWINDOW, WS_EX_NOACTIVATE, WS_EX_TOOLWINDOW, WS_MAXIMIZE,
        WS_MAXIMIZEBOX, WS_MINIMIZE, WS_MINIMIZEBOX, WS_POPUP, WS_SYSMENU, WS_VISIBLE,
    };

    use crate::snapshots::SnapshotError;

    /// Three caption buttons (minimize, maximize, close) plus the unused
    /// hide-to-tray (32 DIP) and theme switch (40 DIP) buttons.
    const COVER_WIDTH_DIP: f64 = 204.0;
    /// FluentWindow title bar height in DIP.
    const COVER_HEIGHT_DIP: f64 = 49.0;
    /// The hidden window BetterGI's tray icon library keeps.
    const TRAY_TITLE: &str = "BetterGI Tray Icon";
    /// Fixed BetterGI theme for the embedded view: DarkAcrylic (ThemeType = 2).
    const DEFAULT_THEME: u8 = 2;

    /// The BetterGI window stays a top-level (owned) window so its Mica
    /// backdrop keeps working; it is docked over the page's content rectangle.
    #[derive(Clone)]
    struct Embedded {
        hwnd: isize,
        host: isize,
        config: Option<PathBuf>,
        scale: f64,
        style: isize,
        exstyle: isize,
        rect: (i32, i32, i32, i32),
        bounds: (i32, i32, i32, i32),
        css: (f64, f64, f64, f64),
        client: (i32, i32),
        was_iconic: bool,
        was_maximized: bool,
        stowed: bool,
    }

    static EMBED: Mutex<Option<Embedded>> = Mutex::new(None);
    static TRAY_ICON: Mutex<Option<(isize, u32, u32)>> = Mutex::new(None);
    static TRAY_WATCHER: AtomicBool = AtomicBool::new(false);
    static OVERLAY_HWND: AtomicIsize = AtomicIsize::new(0);
    static OVERLAY_OWNER: AtomicIsize = AtomicIsize::new(0);
    static OVERLAY_COLOR: AtomicU32 = AtomicU32::new(0);
    static OVERLAY_SIZE: AtomicU32 = AtomicU32::new(0);
    static OVERLAY_LOCK: Mutex<()> = Mutex::new(());
    static SUSPENDED: AtomicBool = AtomicBool::new(false);
    /// Bumped by every attach or detach so an older attach that finishes late does nothing.
    static OPEN_EPOCH: AtomicU64 = AtomicU64::new(0);
    /// Set when a task relaunch closes an active docked window; the new
    /// BetterGI process is docked back if the page still wants it.
    static RELAUNCH_DOCK: AtomicBool = AtomicBool::new(false);

    fn to_hwnd(value: isize) -> HWND {
        value as HWND
    }

    struct Search {
        best: Option<(isize, i64)>,
        main: Option<(isize, i64)>,
        visible_only: bool,
    }

    /// The main window's title is localized (Chinese, "Better Genshin
    /// Impact", ...), so know its translated titles too; the script
    /// repository, web page and desktop-twin windows use other titles.
    fn is_main_title(title: &str) -> bool {
        let title = title.trim();
        matches!(
            title,
            "\u{66f4}\u{597d}\u{7684}\u{539f}\u{795e}"
                | "Better Genshin Impact"
                | "\u{539f}\u{795e}\u{3092}\u{3082}\u{3063}\u{3068}\u{5feb}\u{9069}\u{306b}"
                | "\u{041b}\u{0443}\u{0447}\u{0448}\u{0438}\u{0439} Genshin Impact"
        ) || title.starts_with("BetterGI \u{00b7}")
            || title.starts_with("BetterGI -")
    }

    /// WPF helper windows and BetterGI's game overlay that share its class
    /// prefix but are not its main window.
    fn is_internal_title(title: &str) -> bool {
        let title = title.trim();
        title == TRAY_TITLE
            || matches!(
                title,
                "MaskWindow"
                    | "Hidden Window"
                    | "SystemResourceNotifyWindow"
                    | "MediaContextNotificationWindow"
            )
    }

    unsafe fn consider(search: &mut Search, hwnd: HWND) {
        let raw = hwnd as isize;
        if search.visible_only && unsafe { IsWindowVisible(hwnd) } == 0 {
            return;
        }
        let mut class = [0u16; 256];
        let len = unsafe { GetClassNameW(hwnd, class.as_mut_ptr(), class.len() as i32) };
        if len <= 0 {
            return;
        }
        let class = String::from_utf16_lossy(&class[..len as usize]);
        if !class.starts_with("HwndWrapper[BetterGI") {
            return;
        }
        let title_len = unsafe { GetWindowTextLengthW(hwnd) };
        if title_len <= 0 {
            return;
        }
        let mut title = vec![0u16; title_len as usize + 1];
        unsafe { GetWindowTextW(hwnd, title.as_mut_ptr(), title_len + 1) };
        let title = String::from_utf16_lossy(&title[..title_len as usize]);
        if is_internal_title(&title) {
            return;
        }
        // "BetterGI ..." titles other than the main window's are its helper
        // windows (such as the desktop twin session).
        if title.trim_start().starts_with("BetterGI ") && !is_main_title(&title) {
            return;
        }
        let mut placement = WINDOWPLACEMENT {
            length: std::mem::size_of::<WINDOWPLACEMENT>() as u32,
            ..Default::default()
        };
        if unsafe { GetWindowPlacement(hwnd, &mut placement) } == 0 {
            return;
        }
        let width = placement.rcNormalPosition.right - placement.rcNormalPosition.left;
        let height = placement.rcNormalPosition.bottom - placement.rcNormalPosition.top;
        if width < 100 || height < 100 {
            return;
        }
        let area = i64::from(width) * i64::from(height);
        if area > search.best.map_or(0, |(_, best)| best) {
            search.best = Some((raw, area));
        }
        if is_main_title(&title) && area > search.main.map_or(0, |(_, best)| best) {
            search.main = Some((raw, area));
        }
    }

    unsafe extern "system" fn find_proc(hwnd: HWND, lparam: LPARAM) -> i32 {
        let search = unsafe { &mut *(lparam as *mut Search) };
        unsafe { consider(search, hwnd) };
        1
    }

    fn search_windows(visible_only: bool) -> Search {
        let mut search = Search {
            best: None,
            main: None,
            visible_only,
        };
        unsafe {
            EnumWindows(Some(find_proc), &mut search as *mut Search as LPARAM);
        }
        search
    }

    /// BetterGI's main window, whether shown, minimized or hidden to its tray.
    fn find_main_window(visible_only: bool) -> Option<isize> {
        search_windows(visible_only).main.map(|(hwnd, _)| hwnd)
    }

    /// A visible BetterGI window, for an older BetterGI whose main title is not
    /// one of the known translations.
    fn find_visible_window() -> Option<isize> {
        search_windows(true).best.map(|(hwnd, _)| hwnd)
    }

    fn find_window() -> Option<isize> {
        let search = search_windows(true);
        search.main.or(search.best).map(|(hwnd, _)| hwnd)
    }

    fn find_window_any() -> Option<isize> {
        let search = search_windows(false);
        search.main.or(search.best).map(|(hwnd, _)| hwnd)
    }

    fn tray_host(pid: u32) -> Option<isize> {
        struct TraySearch {
            pid: u32,
            found: Option<isize>,
        }
        unsafe extern "system" fn find_tray(hwnd: HWND, lparam: LPARAM) -> i32 {
            let search = unsafe { &mut *(lparam as *mut TraySearch) };
            let mut proc: u32 = 0;
            unsafe { GetWindowThreadProcessId(hwnd, &mut proc) };
            if proc != search.pid {
                return 1;
            }
            let len = unsafe { GetWindowTextLengthW(hwnd) };
            if len <= 0 || len > 64 {
                return 1;
            }
            let mut buf = [0u16; 65];
            let n = unsafe { GetWindowTextW(hwnd, buf.as_mut_ptr(), buf.len() as i32) };
            if n <= 0 {
                return 1;
            }
            if String::from_utf16_lossy(&buf[..n as usize]).trim() == TRAY_TITLE {
                search.found = Some(hwnd as isize);
            }
            1
        }
        let mut search = TraySearch { pid, found: None };
        unsafe { EnumWindows(Some(find_tray), &mut search as *mut TraySearch as LPARAM) };
        search.found
    }

    fn tray_icon_exists(host: isize, uid: u32) -> bool {
        let mut identifier: NOTIFYICONIDENTIFIER = unsafe { std::mem::zeroed() };
        identifier.cbSize = std::mem::size_of::<NOTIFYICONIDENTIFIER>() as u32;
        identifier.hWnd = to_hwnd(host);
        identifier.uID = uid;
        let mut rect: RECT = unsafe { std::mem::zeroed() };
        unsafe { Shell_NotifyIconGetRect(&identifier, &mut rect) == 0 }
    }

    fn tray_uid(host: isize) -> Option<u32> {
        (0..=32).find(|uid| tray_icon_exists(host, *uid))
    }

    fn delete_tray_icon(host: isize, uid: u32) -> bool {
        let mut data: NOTIFYICONDATAW = unsafe { std::mem::zeroed() };
        data.cbSize = std::mem::size_of::<NOTIFYICONDATAW>() as u32;
        data.hWnd = to_hwnd(host);
        data.uID = uid;
        unsafe { Shell_NotifyIconW(NIM_DELETE, &data) != 0 }
    }

    fn forget_tray_icon() {
        let mut tray = TRAY_ICON.lock().unwrap_or_else(|err| err.into_inner());
        *tray = None;
    }

    /// Removes BetterGI's notification-area icon while its window is embedded,
    /// so Windows does not show it as a separate tray app beside this one.
    fn suppress_tray_icon(pid: u32) {
        let mut tray = TRAY_ICON.lock().unwrap_or_else(|err| err.into_inner());
        if let Some((host, uid, owner)) = *tray {
            if owner == pid && unsafe { IsWindow(to_hwnd(host)) } != 0 {
                if tray_icon_exists(host, uid) {
                    delete_tray_icon(host, uid);
                }
                return;
            }
            *tray = None;
        }
        let Some(host) = tray_host(pid) else {
            return;
        };
        let Some(uid) = tray_uid(host) else {
            return;
        };
        delete_tray_icon(host, uid);
        *tray = Some((host, uid, pid));
    }

    /// Has BetterGI register its tray icon again, for a window left standalone.
    fn restore_tray_icon(pid: u32) {
        let cached = {
            let mut tray = TRAY_ICON.lock().unwrap_or_else(|err| err.into_inner());
            tray.take()
        };
        let host = cached
            .filter(|(host, _, owner)| *owner == pid && unsafe { IsWindow(to_hwnd(*host)) } != 0)
            .map(|(host, _, _)| host)
            .or_else(|| tray_host(pid));
        let Some(host) = host else {
            return;
        };
        let name: Vec<u16> = "TaskbarCreated\0".encode_utf16().collect();
        let message = unsafe { RegisterWindowMessageW(name.as_ptr()) };
        if message != 0 {
            let mut result: usize = 0;
            unsafe {
                SendMessageTimeoutW(
                    to_hwnd(host),
                    message,
                    0,
                    0,
                    SMTO_ABORTIFHUNG,
                    1000,
                    &mut result,
                );
            }
        }
    }

    fn watch_embedded(hwnd: isize) {
        ensure_tray_watcher();
        let mut pid: u32 = 0;
        unsafe { GetWindowThreadProcessId(to_hwnd(hwnd), &mut pid) };
        if pid != 0 {
            suppress_tray_icon(pid);
        }
    }

    fn watcher_tick() {
        let snapshot = current_embed();
        let Some(embedded) = snapshot else {
            return;
        };
        let child = to_hwnd(embedded.hwnd);
        if unsafe { IsWindow(child) } == 0 {
            forget_tray_icon();
            return;
        }
        let mut pid: u32 = 0;
        unsafe { GetWindowThreadProcessId(child, &mut pid) };
        if pid != 0 {
            suppress_tray_icon(pid);
        }
        if embedded.stowed || SUSPENDED.load(Ordering::Relaxed) || !host_active(embedded.host) {
            if unsafe { IsWindowVisible(child) } != 0 {
                unsafe { ShowWindow(child, SW_HIDE) };
            }
            hide_overlay();
        }
    }

    fn ensure_tray_watcher() {
        if TRAY_WATCHER
            .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
            .is_err()
        {
            return;
        }
        let _ = thread::Builder::new()
            .name("bettergi-tray".to_owned())
            .spawn(|| {
                loop {
                    thread::sleep(Duration::from_millis(500));
                    watcher_tick();
                }
            });
    }

    /// Whether a BetterGI window exists, shown or minimized/hidden to its tray.
    pub fn running() -> bool {
        find_main_window(false).is_some() || find_visible_window().is_some()
    }

    fn window_rect(hwnd: isize) -> RECT {
        let mut rect = RECT::default();
        unsafe { GetWindowRect(to_hwnd(hwnd), &mut rect) };
        rect
    }

    fn is_normal(hwnd: isize) -> bool {
        if unsafe { IsIconic(to_hwnd(hwnd)) } != 0 {
            return false;
        }
        let rect = window_rect(hwnd);
        rect.right - rect.left > 400 && rect.bottom - rect.top > 300
    }

    fn scale_of(app: &AppHandle) -> f64 {
        app.get_window("main")
            .map_or(1.0, |window| window.scale_factor().unwrap_or(1.0))
    }

    fn child_bounds(
        app: &AppHandle,
        x: f64,
        y: f64,
        width: f64,
        height: f64,
    ) -> (i32, i32, i32, i32) {
        let scale = scale_of(app);
        (
            (x * scale).round() as i32,
            (y * scale).round() as i32,
            (width * scale).round().max(1.0) as i32,
            (height * scale).round().max(1.0) as i32,
        )
    }

    fn current_embed() -> Option<Embedded> {
        let guard = EMBED.lock().unwrap_or_else(|err| err.into_inner());
        guard.as_ref().cloned()
    }

    fn screen_position(host: isize, bounds: (i32, i32, i32, i32)) -> (i32, i32, i32, i32) {
        let mut origin = POINT { x: 0, y: 0 };
        unsafe { ClientToScreen(to_hwnd(host), &mut origin) };
        (origin.x + bounds.0, origin.y + bounds.1, bounds.2, bounds.3)
    }

    unsafe extern "system" fn overlay_proc(
        hwnd: HWND,
        msg: u32,
        wparam: WPARAM,
        lparam: LPARAM,
    ) -> LRESULT {
        match msg {
            WM_ERASEBKGND => 1,
            WM_MOUSEACTIVATE => MA_NOACTIVATE as isize,
            WM_PAINT => {
                let mut paint: PAINTSTRUCT = unsafe { std::mem::zeroed() };
                let hdc = unsafe { BeginPaint(hwnd, &mut paint) };
                if !hdc.is_null() {
                    let mut client = RECT::default();
                    if unsafe { GetClientRect(hwnd, &mut client) } != 0 {
                        let brush =
                            unsafe { CreateSolidBrush(OVERLAY_COLOR.load(Ordering::Relaxed)) };
                        if !brush.is_null() {
                            unsafe { FillRect(hdc, &client, brush) };
                            unsafe { DeleteObject(brush) };
                        }
                    }
                    unsafe { EndPaint(hwnd, &paint) };
                }
                0
            }
            _ => unsafe { DefWindowProcW(hwnd, msg, wparam, lparam) },
        }
    }

    fn overlay_thread_main() {
        unsafe {
            let instance = GetModuleHandleW(std::ptr::null());
            let class: Vec<u16> = "TravelLogBetterGiCover\0".encode_utf16().collect();
            let wc = WNDCLASSW {
                style: 0,
                lpfnWndProc: Some(overlay_proc),
                cbClsExtra: 0,
                cbWndExtra: 0,
                hInstance: instance,
                hIcon: std::ptr::null_mut(),
                hCursor: std::ptr::null_mut(),
                hbrBackground: std::ptr::null_mut(),
                lpszMenuName: std::ptr::null(),
                lpszClassName: class.as_ptr(),
            };
            RegisterClassW(&wc);
            let hwnd = CreateWindowExW(
                WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE,
                class.as_ptr(),
                std::ptr::null(),
                WS_POPUP,
                0,
                0,
                1,
                1,
                std::ptr::null_mut(),
                std::ptr::null_mut(),
                instance,
                std::ptr::null(),
            );
            if hwnd.is_null() {
                return;
            }
            let raw = hwnd as isize;
            OVERLAY_HWND.store(raw, Ordering::Relaxed);
            let mut msg: MSG = std::mem::zeroed();
            while GetMessageW(&mut msg, std::ptr::null_mut(), 0, 0) > 0 {
                TranslateMessage(&msg);
                DispatchMessageW(&msg);
            }
            let _ = OVERLAY_HWND.compare_exchange(raw, 0, Ordering::Relaxed, Ordering::Relaxed);
            OVERLAY_OWNER.store(0, Ordering::Relaxed);
            OVERLAY_SIZE.store(0, Ordering::Relaxed);
        }
    }

    fn overlay_hwnd() -> isize {
        let existing = OVERLAY_HWND.load(Ordering::Relaxed);
        if existing != 0 && unsafe { IsWindow(to_hwnd(existing)) } != 0 {
            return existing;
        }
        let _guard = OVERLAY_LOCK.lock().unwrap_or_else(|err| err.into_inner());
        let existing = OVERLAY_HWND.load(Ordering::Relaxed);
        if existing != 0 && unsafe { IsWindow(to_hwnd(existing)) } != 0 {
            return existing;
        }
        OVERLAY_HWND.store(0, Ordering::Relaxed);
        OVERLAY_OWNER.store(0, Ordering::Relaxed);
        OVERLAY_SIZE.store(0, Ordering::Relaxed);
        let _ = thread::Builder::new()
            .name("bettergi-cover".to_owned())
            .spawn(overlay_thread_main);
        for _ in 0..500 {
            let hwnd = OVERLAY_HWND.load(Ordering::Relaxed);
            if hwnd != 0 && unsafe { IsWindow(to_hwnd(hwnd)) } != 0 {
                return hwnd;
            }
            thread::sleep(Duration::from_millis(1));
        }
        0
    }

    fn hide_overlay() {
        let hwnd = OVERLAY_HWND.load(Ordering::Relaxed);
        if hwnd == 0 {
            return;
        }
        if unsafe { IsWindow(to_hwnd(hwnd)) } == 0 {
            let _ = OVERLAY_HWND.compare_exchange(hwnd, 0, Ordering::Relaxed, Ordering::Relaxed);
            OVERLAY_OWNER.store(0, Ordering::Relaxed);
            OVERLAY_SIZE.store(0, Ordering::Relaxed);
            return;
        }
        OVERLAY_OWNER.store(0, Ordering::Relaxed);
        unsafe {
            SetWindowLongPtrW(to_hwnd(hwnd), GWLP_HWNDPARENT, 0);
            ShowWindow(to_hwnd(hwnd), SW_HIDE);
        }
    }

    /// Places the opaque cover over BetterGI's caption buttons. A real
    /// top-level owned window is used because DWM's acrylic backdrop paints
    /// over window-region holes.
    fn sync_overlay(embedded: &Embedded) {
        let child = to_hwnd(embedded.hwnd);
        if unsafe { IsWindow(child) } == 0 {
            return;
        }
        if unsafe { IsWindowVisible(child) } == 0 || unsafe { IsIconic(child) } != 0 {
            hide_overlay();
            return;
        }
        let overlay = overlay_hwnd();
        if overlay == 0 {
            return;
        }
        let rect = window_rect(embedded.hwnd);
        let width = rect.right - rect.left;
        let height = rect.bottom - rect.top;
        let cover_width = (COVER_WIDTH_DIP * embedded.scale).round().max(1.0) as i32;
        let cover_height = (COVER_HEIGHT_DIP * embedded.scale).round().max(1.0) as i32;
        if width <= cover_width || height <= cover_height {
            return;
        }
        let x = rect.right - cover_width;
        let inset = embedded.scale.ceil().max(1.0) as i32;
        let y = rect.top + inset;
        let overlay_height = (cover_height - inset).max(1);
        let overlay_hwnd = to_hwnd(overlay);
        unsafe {
            if OVERLAY_OWNER.swap(embedded.hwnd, Ordering::Relaxed) != embedded.hwnd {
                SetWindowLongPtrW(overlay_hwnd, GWLP_HWNDPARENT, embedded.hwnd);
            }
            SetWindowPos(
                overlay_hwnd,
                child,
                x,
                y,
                cover_width,
                overlay_height,
                SWP_NOACTIVATE | SWP_SHOWWINDOW,
            );
            let size_key = ((cover_width as u32) << 16) | (cover_height as u32);
            if OVERLAY_SIZE.swap(size_key, Ordering::Relaxed) != size_key {
                let radius = (8.0 * embedded.scale).round().max(1.0) as i32;
                let region = CreateRoundRectRgn(
                    0,
                    0,
                    cover_width + 1,
                    cover_height + 1,
                    radius * 2,
                    radius * 2,
                );
                if !region.is_null() && SetWindowRgn(overlay_hwnd, region, 1) == 0 {
                    DeleteObject(region);
                }
            }
        }
    }

    fn publish_title_color(color: COLORREF) {
        if OVERLAY_COLOR.swap(color, Ordering::Relaxed) != color {
            let hwnd = OVERLAY_HWND.load(Ordering::Relaxed);
            if hwnd != 0 && unsafe { IsWindow(to_hwnd(hwnd)) } != 0 {
                unsafe { InvalidateRect(to_hwnd(hwnd), std::ptr::null(), 1) };
            }
        }
    }

    fn host_client(host: isize) -> (i32, i32) {
        let mut rect = RECT::default();
        if unsafe { GetClientRect(to_hwnd(host), &mut rect) } == 0 {
            return (0, 0);
        }
        (rect.right - rect.left, rect.bottom - rect.top)
    }

    fn host_active(host: isize) -> bool {
        let target = to_hwnd(host);
        // SAFETY: `target` is the main window handle passed in by the caller.
        unsafe { IsWindow(target) != 0 && IsWindowVisible(target) != 0 && IsIconic(target) == 0 }
    }

    /// Keeps the docked window at the content rectangle and undoes minimize,
    /// maximize, drag or resize attempts.
    fn normalize(embedded: &Embedded) {
        if embedded.stowed || SUSPENDED.load(Ordering::Relaxed) {
            return;
        }
        let hwnd = to_hwnd(embedded.hwnd);
        if unsafe { IsWindow(hwnd) } == 0 || !host_active(embedded.host) {
            return;
        }
        let (ex, ey, ew, eh) = screen_position(embedded.host, embedded.bounds);
        let style = unsafe { GetWindowLongPtrW(hwnd, GWL_STYLE) };
        let iconic = unsafe { IsIconic(hwnd) } != 0;
        let maximized = style & WS_MAXIMIZE as isize != 0;
        let current = window_rect(embedded.hwnd);
        let off = (current.left - ex).abs() > 1
            || (current.top - ey).abs() > 1
            || (current.right - current.left - ew).abs() > 1
            || (current.bottom - current.top - eh).abs() > 1;
        if iconic || maximized || off {
            if iconic || maximized {
                unsafe { ShowWindow(hwnd, SW_RESTORE) };
            }
            unsafe {
                SetWindowPos(
                    hwnd,
                    to_hwnd(embedded.host),
                    ex,
                    ey,
                    ew,
                    eh,
                    SWP_NOACTIVATE | SWP_SHOWWINDOW,
                );
            }
        }
        sync_overlay(embedded);
    }

    fn read_theme_type(path: &Path) -> Option<u8> {
        let text = std::fs::read_to_string(path).ok()?;
        let value: serde_json::Value = serde_json::from_str(&text).ok()?;
        let kind = value
            .get("commonConfig")?
            .get("currentThemeType")?
            .as_u64()?;
        u8::try_from(kind).ok()
    }

    /// Reads BetterGI's title bar background so the page's caption cover follows
    /// its theme.
    fn sample_title_color(host: isize, child: isize, scale: f64) -> Option<COLORREF> {
        let host_hwnd = to_hwnd(host);
        let child_hwnd = to_hwnd(child);
        if unsafe { IsWindow(host_hwnd) } == 0 || unsafe { IsWindow(child_hwnd) } == 0 {
            return None;
        }
        if unsafe { IsWindowVisible(host_hwnd) } == 0 || unsafe { IsIconic(host_hwnd) } != 0 {
            return None;
        }
        if unsafe { IsWindowVisible(child_hwnd) } == 0 || unsafe { IsIconic(child_hwnd) } != 0 {
            return None;
        }
        let rect = window_rect(child);
        let width = rect.right - rect.left;
        let height = rect.bottom - rect.top;
        let title_height = (COVER_HEIGHT_DIP * scale).round().max(1.0) as i32;
        if width <= 0 || height <= title_height {
            return None;
        }
        let x = rect.left + (f64::from(width) * 0.45).round() as i32;
        let y = rect.top + title_height / 2;
        let foreground = unsafe { GetForegroundWindow() };
        if foreground != host_hwnd && foreground != child_hwnd {
            return None;
        }
        let screen = std::ptr::null_mut();
        let dc = unsafe { GetDC(screen) };
        if dc.is_null() {
            return None;
        }
        let pixel = unsafe { GetPixel(dc, x, y) };
        unsafe { ReleaseDC(screen, dc) };
        (pixel != u32::MAX).then_some(pixel)
    }

    fn refresh_title_color(embedded: &Embedded) {
        if let Some(color) = sample_title_color(embedded.host, embedded.hwnd, embedded.scale) {
            publish_title_color(color);
        }
    }

    /// Clicks BetterGI's title bar theme button (Blur24) via UI Automation to
    /// cycle its theme.
    fn click_theme_button(child: isize, scale: f64) {
        use windows::Win32::Foundation::POINT as UiaPoint;
        use windows::Win32::System::Com::{
            CLSCTX_INPROC_SERVER, COINIT_MULTITHREADED, CoCreateInstance, CoInitializeEx,
            CoUninitialize,
        };
        use windows::Win32::UI::Accessibility::{
            CUIAutomation, IUIAutomation, IUIAutomationInvokePattern, UIA_InvokePatternId,
        };

        let rect = window_rect(child);
        let x = rect.right - (184.0 * scale).round() as i32;
        let y = rect.top + (16.0 * scale).round() as i32;
        unsafe {
            let initialized = CoInitializeEx(None, COINIT_MULTITHREADED).is_ok();
            let _ = (|| -> windows::core::Result<()> {
                let automation: IUIAutomation =
                    CoCreateInstance(&CUIAutomation, None, CLSCTX_INPROC_SERVER)?;
                let walker = automation.ControlViewWalker()?;
                let mut element = automation.ElementFromPoint(UiaPoint { x, y })?;
                for _ in 0..5 {
                    if let Ok(pattern) = element
                        .GetCurrentPatternAs::<IUIAutomationInvokePattern>(UIA_InvokePatternId)
                    {
                        pattern.Invoke()?;
                        return Ok(());
                    }
                    element = walker.GetParentElement(&element)?;
                }
                Ok(())
            })();
            if initialized {
                CoUninitialize();
            }
        }
    }

    /// The content bounds of an actively docked, visible BetterGI page, when
    /// a relaunch should dock the fresh BetterGI process back into it.
    pub fn active_bounds() -> Option<(f64, f64, f64, f64)> {
        let guard = EMBED.lock().unwrap_or_else(|err| err.into_inner());
        let embedded = guard.as_ref()?;
        if embedded.stowed
            || SUSPENDED.load(Ordering::Relaxed)
            || unsafe { IsWindow(to_hwnd(embedded.hwnd)) } == 0
        {
            return None;
        }
        RELAUNCH_DOCK.store(true, Ordering::SeqCst);
        Some(embedded.css)
    }

    pub fn cancel_relaunch() {
        RELAUNCH_DOCK.store(false, Ordering::SeqCst);
    }

    /// Waits for the BetterGI process launched by a task and docks it back
    /// into the page that was showing it before the relaunch.
    pub async fn reopen_after_relaunch(app: &AppHandle, bounds: (f64, f64, f64, f64)) -> bool {
        for _ in 0..200 {
            if !RELAUNCH_DOCK.load(Ordering::SeqCst) {
                return false;
            }
            if current_embed().is_some() {
                RELAUNCH_DOCK.store(false, Ordering::SeqCst);
                return true;
            }
            if find_main_window(false).is_some() || find_visible_window().is_some() {
                if !RELAUNCH_DOCK.swap(false, Ordering::SeqCst) {
                    return false;
                }
                let ok = open(app, bounds.0, bounds.1, bounds.2, bounds.3)
                    .await
                    .is_ok();
                if !ok {
                    tracing::warn!("the relaunched BetterGI could not be docked back");
                }
                return ok;
            }
            tokio::time::sleep(Duration::from_millis(100)).await;
        }
        RELAUNCH_DOCK.store(false, Ordering::SeqCst);
        tracing::warn!("the relaunched BetterGI window did not appear to dock");
        false
    }

    pub fn epoch() -> u64 {
        OPEN_EPOCH.load(Ordering::SeqCst)
    }

    pub async fn open(
        app: &AppHandle,
        x: f64,
        y: f64,
        width: f64,
        height: f64,
    ) -> Result<(), SnapshotError> {
        RELAUNCH_DOCK.store(false, Ordering::SeqCst);
        let epoch = OPEN_EPOCH.fetch_add(1, Ordering::SeqCst).wrapping_add(1);
        let window = app
            .get_window("main")
            .ok_or_else(|| SnapshotError::BetterGi("main window is missing".to_owned()))?;
        let host = window
            .hwnd()
            .map(|hwnd| hwnd.0 as isize)
            .map_err(|err| SnapshotError::BetterGi(err.to_string()))?;
        let (px, py, pw, ph) = child_bounds(app, x, y, width, height);
        let scale = scale_of(app);
        let config = crate::bettergi::find_exe(app)
            .and_then(|(exe, _)| exe.parent().map(|dir| dir.join("User").join("config.json")));

        let existing_embed = {
            let mut guard = EMBED.lock().unwrap_or_else(|err| err.into_inner());
            if let Some(embedded) = guard.as_mut() {
                if unsafe { IsWindow(to_hwnd(embedded.hwnd)) } != 0 {
                    embedded.bounds = (px, py, pw, ph);
                    embedded.css = (x, y, width, height);
                    embedded.scale = scale;
                    embedded.client = host_client(host);
                    if embedded.config.is_none() {
                        embedded.config = config.clone();
                    }
                    let was_stowed = embedded.stowed;
                    embedded.stowed = false;
                    Some((embedded.clone(), was_stowed))
                } else {
                    *guard = None;
                    None
                }
            } else {
                None
            }
        };
        if let Some((embedded, was_stowed)) = existing_embed {
            if was_stowed || unsafe { IsWindowVisible(to_hwnd(embedded.hwnd)) } == 0 {
                unsafe { ShowWindow(to_hwnd(embedded.hwnd), SW_SHOWNA) };
            }
            if unsafe { IsIconic(to_hwnd(embedded.hwnd)) } != 0 {
                unsafe { ShowWindow(to_hwnd(embedded.hwnd), SW_RESTORE) };
            }
            normalize(&embedded);
            refresh_title_color(&embedded);
            apply_default_theme().await;
            if OPEN_EPOCH.load(Ordering::SeqCst) != epoch {
                return Ok(());
            }
            if let Some(snapshot) = current_embed() {
                normalize(&snapshot);
                refresh_title_color(&snapshot);
            }
            watch_embedded(embedded.hwnd);
            return Ok(());
        }

        // Prefer an existing BetterGI main window (including one minimized or
        // hidden to the tray) over starting another process, which would ask
        // for elevation again or go through BetterGI's single-instance handoff.
        let mut was_iconic = false;
        let mut hwnd = None;
        let main = find_main_window(false);
        let candidate = main.or_else(|| {
            // An older BetterGI with a title not in our list: only visible
            // windows are considered so helper windows are not taken.
            if main.is_none() {
                find_visible_window()
            } else {
                None
            }
        });
        if let Some(found) = candidate {
            was_iconic = unsafe { IsWindowVisible(to_hwnd(found)) } == 0
                || unsafe { IsIconic(to_hwnd(found)) } != 0;
            if was_iconic || !is_normal(found) {
                unsafe { ShowWindow(to_hwnd(found), SW_RESTORE) };
                for _ in 0..20 {
                    if OPEN_EPOCH.load(Ordering::SeqCst) != epoch {
                        return Ok(());
                    }
                    if unsafe { IsWindow(to_hwnd(found)) } != 0
                        && unsafe { IsWindowVisible(to_hwnd(found)) } != 0
                        && unsafe { IsIconic(to_hwnd(found)) } == 0
                        && is_normal(found)
                    {
                        hwnd = Some(found);
                        break;
                    }
                    tokio::time::sleep(Duration::from_millis(100)).await;
                }
            } else {
                hwnd = Some(found);
            }
        }
        if hwnd.is_none() {
            crate::bettergi::spawn_ui(app)?;
            for _ in 0..80 {
                tokio::time::sleep(Duration::from_millis(200)).await;
                if OPEN_EPOCH.load(Ordering::SeqCst) != epoch {
                    return Ok(());
                }
                if let Some(found) = find_window()
                    && is_normal(found)
                {
                    hwnd = Some(found);
                    break;
                }
            }
        }
        if OPEN_EPOCH.load(Ordering::SeqCst) != epoch {
            return Ok(());
        }
        let hwnd = hwnd
            .ok_or_else(|| SnapshotError::BetterGi("BetterGI window did not appear".to_owned()))?;
        let mut style = unsafe { GetWindowLongPtrW(to_hwnd(hwnd), GWL_STYLE) };
        let was_maximized = style & WS_MAXIMIZE as isize != 0;
        if was_maximized || unsafe { IsIconic(to_hwnd(hwnd)) } != 0 {
            if unsafe { IsIconic(to_hwnd(hwnd)) } != 0 {
                was_iconic = true;
            }
            unsafe { ShowWindow(to_hwnd(hwnd), SW_RESTORE) };
            tokio::time::sleep(Duration::from_millis(300)).await;
            style = unsafe { GetWindowLongPtrW(to_hwnd(hwnd), GWL_STYLE) };
        }
        if OPEN_EPOCH.load(Ordering::SeqCst) != epoch {
            return Ok(());
        }
        // A maximized or minimized state bit must not stay on the docked window:
        // normalize() would keep trying to restore it on every tick.
        style &= !((WS_MAXIMIZE | WS_MINIMIZE) as isize);
        let exstyle = unsafe { GetWindowLongPtrW(to_hwnd(hwnd), GWL_EXSTYLE) };
        let rect = window_rect(hwnd);
        let client = host_client(host);
        let embedded = Embedded {
            hwnd,
            host,
            config,
            scale,
            style,
            exstyle,
            bounds: (px, py, pw, ph),
            css: (x, y, width, height),
            client,
            rect: (
                rect.left,
                rect.top,
                rect.right - rect.left,
                rect.bottom - rect.top,
            ),
            was_iconic,
            was_maximized,
            stowed: false,
        };

        let clear =
            (WS_MAXIMIZEBOX | WS_MINIMIZEBOX | WS_SYSMENU | WS_MAXIMIZE | WS_MINIMIZE) as isize;
        let new_style = style & !clear;
        let new_ex = (exstyle & !(WS_EX_APPWINDOW as isize)) | WS_EX_TOOLWINDOW as isize;
        unsafe {
            SetWindowLongPtrW(to_hwnd(hwnd), GWLP_HWNDPARENT, host);
            SetWindowLongPtrW(to_hwnd(hwnd), GWL_STYLE, new_style);
            SetWindowLongPtrW(to_hwnd(hwnd), GWL_EXSTYLE, new_ex);
        }
        let (sx, sy, sw, sh) = screen_position(host, embedded.bounds);
        unsafe {
            SetWindowPos(
                to_hwnd(hwnd),
                to_hwnd(host),
                sx,
                sy,
                sw,
                sh,
                SWP_NOACTIVATE | SWP_FRAMECHANGED | SWP_SHOWWINDOW,
            );
        }
        refresh_title_color(&embedded);
        {
            let mut guard = EMBED.lock().unwrap_or_else(|err| err.into_inner());
            *guard = Some(embedded);
        }
        watch_embedded(hwnd);
        apply_default_theme().await;
        if OPEN_EPOCH.load(Ordering::SeqCst) != epoch {
            return Ok(());
        }
        if let Some(snapshot) = current_embed() {
            normalize(&snapshot);
            refresh_title_color(&snapshot);
        }
        Ok(())
    }

    pub fn bounds(app: &AppHandle, x: f64, y: f64, width: f64, height: f64) {
        let (px, py, pw, ph) = child_bounds(app, x, y, width, height);
        let scale = scale_of(app);
        let snapshot = {
            let mut guard = EMBED.lock().unwrap_or_else(|err| err.into_inner());
            let Some(embedded) = guard.as_mut() else {
                return;
            };
            if unsafe { IsWindow(to_hwnd(embedded.hwnd)) } == 0 {
                return;
            }
            embedded.bounds = (px, py, pw, ph);
            embedded.css = (x, y, width, height);
            embedded.scale = scale;
            embedded.client = host_client(embedded.host);
            embedded.clone()
        };
        normalize(&snapshot);
        refresh_title_color(&snapshot);
    }

    pub fn window_moved(app: &AppHandle) {
        let scale = scale_of(app);
        let snapshot = {
            let mut guard = EMBED.lock().unwrap_or_else(|err| err.into_inner());
            guard.as_mut().map(|embedded| {
                let (x, y, width, height) = embedded.css;
                embedded.scale = scale;
                embedded.client = host_client(embedded.host);
                embedded.bounds = (
                    (x * scale).round() as i32,
                    (y * scale).round() as i32,
                    (width * scale).round().max(1.0) as i32,
                    (height * scale).round().max(1.0) as i32,
                );
                embedded.clone()
            })
        };
        if let Some(embedded) = snapshot {
            normalize(&embedded);
        }
    }

    /// Keeps BetterGI and its cover in step while the host window is resized,
    /// instead of waiting for the page's ResizeObserver round trip.
    pub fn window_resized(app: &AppHandle) {
        let scale = scale_of(app);
        let snapshot = {
            let mut guard = EMBED.lock().unwrap_or_else(|err| err.into_inner());
            guard.as_mut().and_then(|embedded| {
                if unsafe { IsWindow(to_hwnd(embedded.hwnd)) } == 0 {
                    return None;
                }
                let client = host_client(embedded.host);
                let delta_width = client.0 - embedded.client.0;
                let delta_height = client.1 - embedded.client.1;
                if delta_width == 0 && delta_height == 0 && embedded.scale == scale {
                    return None;
                }
                embedded.client = client;
                embedded.scale = scale;
                embedded.bounds.2 = (embedded.bounds.2 + delta_width).max(1);
                embedded.bounds.3 = (embedded.bounds.3 + delta_height).max(1);
                embedded.css.2 = (embedded.css.2 + f64::from(delta_width) / scale).max(1.0);
                embedded.css.3 = (embedded.css.3 + f64::from(delta_height) / scale).max(1.0);
                Some(embedded.clone())
            })
        };
        if let Some(embedded) = snapshot {
            normalize(&embedded);
            refresh_title_color(&embedded);
        }
    }

    pub fn host_hidden() {
        let snapshot = {
            let guard = EMBED.lock().unwrap_or_else(|err| err.into_inner());
            guard.as_ref().cloned()
        };
        if let Some(embedded) = snapshot {
            if unsafe { IsWindow(to_hwnd(embedded.hwnd)) } != 0 {
                unsafe { ShowWindow(to_hwnd(embedded.hwnd), SW_HIDE) };
            }
            hide_overlay();
        }
    }

    pub fn host_shown() {
        if SUSPENDED.load(Ordering::Relaxed) {
            return;
        }
        let snapshot = {
            let guard = EMBED.lock().unwrap_or_else(|err| err.into_inner());
            guard.as_ref().cloned()
        };
        if let Some(embedded) = snapshot {
            if embedded.stowed
                || !host_active(embedded.host)
                || unsafe { IsWindow(to_hwnd(embedded.hwnd)) } == 0
            {
                return;
            }
            unsafe { ShowWindow(to_hwnd(embedded.hwnd), SW_SHOWNA) };
            normalize(&embedded);
            refresh_title_color(&embedded);
        }
    }

    pub fn set_suspended(suspended: bool) {
        SUSPENDED.store(suspended, Ordering::Relaxed);
        if suspended {
            host_hidden();
        } else {
            host_shown();
        }
    }

    fn restore(embedded: &Embedded) {
        hide_overlay();
        let hwnd = to_hwnd(embedded.hwnd);
        if unsafe { IsWindow(hwnd) } == 0 {
            return;
        }
        unsafe {
            SetWindowLongPtrW(hwnd, GWLP_HWNDPARENT, 0);
            SetWindowLongPtrW(hwnd, GWL_STYLE, embedded.style);
            SetWindowLongPtrW(hwnd, GWL_EXSTYLE, embedded.exstyle);
            SetWindowPos(
                hwnd,
                std::ptr::null_mut(),
                embedded.rect.0,
                embedded.rect.1,
                embedded.rect.2,
                embedded.rect.3,
                SWP_NOZORDER | SWP_FRAMECHANGED | SWP_SHOWWINDOW,
            );
        }
        if embedded.was_iconic {
            unsafe { ShowWindow(hwnd, SW_MINIMIZE) };
        } else if embedded.was_maximized {
            unsafe { ShowWindow(hwnd, SW_MAXIMIZE) };
        } else {
            unsafe { ShowWindow(hwnd, SW_RESTORE) };
        }
    }

    /// Keeps a window hidden when BetterGI's activation from a forwarded
    /// command line tries to show it while its page is not open.
    pub fn rehide_if_stowed() {
        let snapshot = {
            let guard = EMBED.lock().unwrap_or_else(|err| err.into_inner());
            guard.as_ref().filter(|embedded| embedded.stowed).cloned()
        };
        let Some(embedded) = snapshot else {
            return;
        };
        let hwnd = to_hwnd(embedded.hwnd);
        if unsafe { IsWindow(hwnd) } == 0 {
            return;
        }
        let visible = unsafe { GetWindowLongPtrW(hwnd, GWL_STYLE) } & WS_VISIBLE as isize != 0;
        if visible {
            unsafe { ShowWindow(hwnd, SW_HIDE) };
        }
        hide_overlay();
    }

    pub fn detach() {
        RELAUNCH_DOCK.store(false, Ordering::SeqCst);
        OPEN_EPOCH.fetch_add(1, Ordering::SeqCst);
        let snapshot = {
            let mut guard = EMBED.lock().unwrap_or_else(|err| err.into_inner());
            guard.as_mut().map(|embedded| {
                embedded.stowed = true;
                embedded.clone()
            })
        };
        if let Some(embedded) = snapshot {
            if unsafe { IsWindow(to_hwnd(embedded.hwnd)) } != 0 {
                unsafe { ShowWindow(to_hwnd(embedded.hwnd), SW_HIDE) };
            }
            hide_overlay();
        }
    }

    pub fn release() {
        RELAUNCH_DOCK.store(false, Ordering::SeqCst);
        let pid = {
            let guard = EMBED.lock().unwrap_or_else(|err| err.into_inner());
            let Some(embedded) = guard.as_ref() else {
                return;
            };
            let mut pid: u32 = 0;
            unsafe { GetWindowThreadProcessId(to_hwnd(embedded.hwnd), &mut pid) };
            pid
        };
        match close_for_restart() {
            Ok(_) => forget_tray_icon(),
            Err(_) => {
                if pid != 0 {
                    restore_tray_icon(pid);
                }
            }
        }
    }

    /// Closes a running BetterGI before a task launch. BetterGI only runs
    /// `--startGroups` / `start` / `startOneDragon` for a fresh primary
    /// process; a forwarded command line to an existing instance does not run
    /// the task. Returns whether a BetterGI window was closed; an error means
    /// it is still running.
    /// Closes a BetterGI window left docked by a previous process that exited
    /// without releasing it; a standalone BetterGI keeps its normal window style.
    pub fn close_orphan() {
        if current_embed().is_some() {
            return;
        }
        let Some(hwnd) = find_main_window(false) else {
            return;
        };
        let style = unsafe { GetWindowLongPtrW(to_hwnd(hwnd), GWL_STYLE) };
        let exstyle = unsafe { GetWindowLongPtrW(to_hwnd(hwnd), GWL_EXSTYLE) };
        if style & WS_SYSMENU as isize == 0 && exstyle & WS_EX_TOOLWINDOW as isize != 0 {
            let _ = close_for_restart();
        }
    }

    pub fn close_for_restart() -> Result<bool, SnapshotError> {
        OPEN_EPOCH.fetch_add(1, Ordering::SeqCst);
        let embedded = {
            let mut guard = EMBED.lock().unwrap_or_else(|err| err.into_inner());
            guard.take()
        };
        hide_overlay();
        let hwnd = embedded
            .as_ref()
            .map(|embedded| embedded.hwnd)
            .filter(|hwnd| unsafe { IsWindow(to_hwnd(*hwnd)) } != 0)
            .or_else(find_window_any);
        let Some(hwnd) = hwnd else {
            forget_tray_icon();
            return Ok(false);
        };
        let mut pid: u32 = 0;
        unsafe { GetWindowThreadProcessId(to_hwnd(hwnd), &mut pid) };
        if pid == 0 {
            if let Some(embedded) = embedded.as_ref() {
                restore(embedded);
            }
            return Err(SnapshotError::BetterGi(
                "could not identify the running BetterGI process".to_owned(),
            ));
        }
        let process = unsafe { OpenProcess(PROCESS_SYNCHRONIZE | PROCESS_TERMINATE, 0, pid) };
        unsafe {
            PostMessageW(to_hwnd(hwnd), WM_CLOSE, 0, 0);
        }
        if !process.is_null() {
            let exited = unsafe { WaitForSingleObject(process, 2500) } == WAIT_OBJECT_0;
            if !exited {
                unsafe {
                    TerminateProcess(process, 1);
                    WaitForSingleObject(process, 1500);
                }
            }
            unsafe { CloseHandle(process) };
        } else {
            for _ in 0..25 {
                if unsafe { IsWindow(to_hwnd(hwnd)) } == 0 {
                    break;
                }
                thread::sleep(Duration::from_millis(100));
            }
        }
        thread::sleep(Duration::from_millis(120));
        if unsafe { IsWindow(to_hwnd(hwnd)) } != 0 {
            if let Some(embedded) = embedded.as_ref() {
                restore(embedded);
            }
            restore_tray_icon(pid);
            return Err(SnapshotError::BetterGi(
                "BetterGI did not close; close it yourself and try again".to_owned(),
            ));
        }
        forget_tray_icon();
        Ok(true)
    }

    pub fn alive() -> bool {
        enum Action {
            Missing,
            Stowed,
            Hidden(Box<Embedded>),
            Active(Embedded),
        }
        let action = {
            let mut guard = EMBED.lock().unwrap_or_else(|err| err.into_inner());
            let Some(embedded) = guard.as_ref() else {
                return false;
            };
            let hwnd = embedded.hwnd;
            if unsafe { IsWindow(to_hwnd(hwnd)) } == 0 {
                *guard = None;
                Action::Missing
            } else if embedded.stowed
                || SUSPENDED.load(Ordering::Relaxed)
                || !host_active(embedded.host)
            {
                Action::Stowed
            } else {
                let visible = unsafe { GetWindowLongPtrW(to_hwnd(hwnd), GWL_STYLE) }
                    & WS_VISIBLE as isize
                    != 0;
                if visible {
                    Action::Active(embedded.clone())
                } else {
                    Action::Hidden(Box::new(
                        guard.take().expect("the embedded window was just read"),
                    ))
                }
            }
        };
        match action {
            Action::Missing => {
                forget_tray_icon();
                hide_overlay();
                false
            }
            Action::Stowed => true,
            Action::Hidden(embedded) => {
                restore(&embedded);
                if unsafe { IsWindow(to_hwnd(embedded.hwnd)) } != 0 {
                    unsafe { ShowWindow(to_hwnd(embedded.hwnd), SW_HIDE) };
                }
                false
            }
            Action::Active(embedded) => {
                normalize(&embedded);
                refresh_title_color(&embedded);
                true
            }
        }
    }

    pub async fn apply_default_theme() {
        let snapshot = {
            let guard = EMBED.lock().unwrap_or_else(|err| err.into_inner());
            guard.as_ref().map(|embedded| {
                (
                    embedded.hwnd,
                    embedded.host,
                    embedded.scale,
                    embedded.config.clone(),
                )
            })
        };
        let Some((hwnd, host, scale, Some(path))) = snapshot else {
            return;
        };
        if unsafe { IsWindow(to_hwnd(hwnd)) } == 0 || read_theme_type(&path).is_none() {
            return;
        }
        if read_theme_type(&path) == Some(DEFAULT_THEME) {
            return;
        }
        hide_overlay();
        for _ in 0..4 {
            click_theme_button(hwnd, scale);
            let mut matched = false;
            for _ in 0..12 {
                tokio::time::sleep(Duration::from_millis(80)).await;
                if unsafe { IsWindow(to_hwnd(hwnd)) } == 0 {
                    return;
                }
                if EMBED
                    .lock()
                    .unwrap_or_else(|err| err.into_inner())
                    .as_ref()
                    .is_none_or(|embedded| embedded.hwnd != hwnd || embedded.stowed)
                {
                    return;
                }
                if read_theme_type(&path) == Some(DEFAULT_THEME) {
                    matched = true;
                    break;
                }
            }
            if matched {
                tokio::time::sleep(Duration::from_millis(200)).await;
                if let Some(color) = sample_title_color(host, hwnd, scale) {
                    publish_title_color(color);
                }
                return;
            }
        }
    }

    #[cfg(test)]
    mod tests {
        use super::*;

        #[test]
        fn the_main_window_is_told_apart_from_script_and_web_windows() {
            assert!(is_main_title("\u{66f4}\u{597d}\u{7684}\u{539f}\u{795e}"));
            assert!(is_main_title("Better Genshin Impact"));
            assert!(is_main_title(
                "BetterGI \u{00b7} \u{66f4}\u{597d}\u{7684}\u{539f}\u{795e}"
            ));
            assert!(!is_main_title("BetterGI \u{684c}\u{9762}\u{5206}\u{8eab}"));
            assert!(!is_main_title("BetterGI Tray Icon"));
            assert!(!is_main_title("\u{811a}\u{672c}\u{4ed3}\u{5e93}"));
            assert!(!is_main_title(
                "Genshin Copilot Scripts | BetterGI \u{811a}\u{672c}\u{672c}\u{5730}\u{4e2d}\u{592e}\u{4ed3}\u{5e93}"
            ));
            assert!(is_internal_title("MaskWindow"));
            assert!(is_internal_title("Hidden Window"));
            assert!(is_internal_title("SystemResourceNotifyWindow"));
        }
    }
}

#[cfg(not(windows))]
mod platform {
    use tauri::AppHandle;

    use crate::snapshots::SnapshotError;

    pub fn epoch() -> u64 {
        0
    }

    pub async fn open(
        _app: &AppHandle,
        _x: f64,
        _y: f64,
        _width: f64,
        _height: f64,
    ) -> Result<(), SnapshotError> {
        Err(SnapshotError::BetterGi(
            "embedding BetterGI is only supported on Windows".to_owned(),
        ))
    }

    pub fn active_bounds() -> Option<(f64, f64, f64, f64)> {
        None
    }

    pub fn cancel_relaunch() {}

    pub async fn reopen_after_relaunch(_app: &AppHandle, _bounds: (f64, f64, f64, f64)) -> bool {
        false
    }

    pub fn bounds(_app: &AppHandle, _x: f64, _y: f64, _width: f64, _height: f64) {}

    pub fn detach() {}

    pub fn release() {}

    pub fn close_orphan() {}

    pub fn close_for_restart() -> Result<bool, SnapshotError> {
        Ok(false)
    }

    pub fn window_moved(_app: &AppHandle) {}

    pub fn window_resized(_app: &AppHandle) {}

    pub fn host_hidden() {}

    pub fn host_shown() {}

    pub fn set_suspended(_suspended: bool) {}

    pub fn rehide_if_stowed() {}

    pub fn running() -> bool {
        false
    }

    pub fn alive() -> bool {
        false
    }

    pub fn title_color() -> Option<String> {
        None
    }
}

#[tauri::command]
pub async fn bettergi_embed_open(
    app: AppHandle,
    x: f64,
    y: f64,
    width: f64,
    height: f64,
) -> Result<(), SnapshotError> {
    let epoch = platform::epoch();
    crate::bettergi::ensure_available(&app).await?;
    // Leaving the page while the bundled copy was prepared cancels the dock.
    if platform::epoch() != epoch {
        return Ok(());
    }
    if let Some((exe, _)) = crate::bettergi::find_exe(&app) {
        crate::bettergi::prepare_webview_data(&exe);
    }
    platform::open(&app, x, y, width, height).await
}

#[tauri::command]
pub async fn bettergi_embed_bounds(
    app: AppHandle,
    x: f64,
    y: f64,
    width: f64,
    height: f64,
) -> Result<(), SnapshotError> {
    platform::bounds(&app, x, y, width, height);
    Ok(())
}

#[tauri::command]
pub async fn bettergi_embed_detach() -> Result<(), SnapshotError> {
    platform::detach();
    Ok(())
}

#[tauri::command]
pub fn bettergi_embed_alive() -> bool {
    platform::alive()
}

pub fn running() -> bool {
    platform::running()
}

pub fn release() {
    platform::release();
}

pub fn close_orphan() {
    platform::close_orphan();
}

pub fn close_for_restart() -> Result<bool, SnapshotError> {
    platform::close_for_restart()
}

pub fn window_moved(app: &AppHandle) {
    platform::window_moved(app);
}

pub fn window_resized(app: &AppHandle) {
    platform::window_resized(app);
}

pub fn host_hidden() {
    platform::host_hidden();
}

pub fn host_shown() {
    platform::host_shown();
}

pub fn set_suspended(suspended: bool) {
    platform::set_suspended(suspended);
}

pub fn rehide_if_stowed() {
    platform::rehide_if_stowed();
}

pub fn active_bounds() -> Option<(f64, f64, f64, f64)> {
    platform::active_bounds()
}

pub fn cancel_relaunch() {
    platform::cancel_relaunch();
}

pub async fn reopen_after_relaunch(app: &AppHandle, bounds: (f64, f64, f64, f64)) -> bool {
    platform::reopen_after_relaunch(app, bounds).await
}
