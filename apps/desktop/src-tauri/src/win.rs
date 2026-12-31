// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

//! The app's Windows FFI: native dialogs that work without the webview, and
//! what auto sync needs from Windows.

pub mod capture;
pub mod credentials;
pub mod firmware;
pub mod grant;
pub mod input;
pub mod instance;
pub mod screen;
pub mod shell;
pub mod starward;
pub mod trust;

pub use capture::ElevateError;

use webview2_com::Microsoft::Web::WebView2::Win32::{
    COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW, COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL,
    ICoreWebView2_19,
};
use windows::Win32::Graphics::DirectWrite::{
    DWRITE_FACTORY_TYPE_SHARED, DWriteCreateFactory, IDWriteFactory, IDWriteLocalizedStrings,
};
use windows::core::{BOOL, Interface, PCWSTR};
use windows_sys::Win32::Globalization::GetUserDefaultUILanguage;
use windows_sys::Win32::UI::WindowsAndMessaging::{
    IDYES, MB_ICONERROR, MB_ICONWARNING, MB_OK, MB_YESNO, MESSAGEBOX_STYLE, MessageBoxW,
};

/// Tells WebView2 whether the window shows. Minimizing or hiding the window
/// does not: the page kept drawing every frame and never saw itself hidden.
/// Told it is hidden, it stops drawing and its timers slow down, and with a
/// low memory target it hands back what it can.
pub fn set_webview_visible(window: &tauri::WebviewWindow, visible: bool) {
    let sent = window.with_webview(move |webview| {
        let level = if visible {
            COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL
        } else {
            COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW
        };
        let controller = webview.controller();
        // SAFETY: the controller is a live COM pointer that wry hands out on
        // the thread it belongs to, which is where this runs.
        if let Err(err) = unsafe { controller.SetIsVisible(visible) } {
            tracing::warn!(%err, "could not tell the webview whether it shows");
        }
        // SAFETY: as above; the core webview comes from the same controller.
        let target = unsafe {
            controller
                .CoreWebView2()
                .and_then(|core| core.cast::<ICoreWebView2_19>())
                .and_then(|core| core.SetMemoryUsageTargetLevel(level))
        };
        if let Err(err) = target {
            tracing::warn!(%err, "could not set the webview's memory target");
        }
    });
    if let Err(err) = sent {
        tracing::warn!(%err, "could not reach the webview");
    }
}

/// Whether Windows shows its own UI in Chinese.
pub fn system_is_chinese() -> bool {
    const LANG_CHINESE: u16 = 0x04;
    // SAFETY: takes no arguments and only reads the user's setting.
    let language = unsafe { GetUserDefaultUILanguage() };
    language & 0x3ff == LANG_CHINESE
}

/// The font families installed on this computer, in the name its UI language
/// shows them, sorted for a picker list. Empty when Windows cannot list them.
pub fn installed_fonts() -> Vec<String> {
    match system_font_families() {
        Ok(mut names) => {
            names.sort_by_key(|name| name.to_lowercase());
            names.dedup();
            names
        }
        Err(err) => {
            tracing::warn!(%err, "could not list the installed fonts");
            Vec::new()
        }
    }
}

/// Walks the system font collection DirectWrite keeps for this user.
fn system_font_families() -> windows::core::Result<Vec<String>> {
    // SAFETY: creates the shared DirectWrite factory; it lives for the whole
    // read below and every family comes from it.
    let factory: IDWriteFactory = unsafe { DWriteCreateFactory(DWRITE_FACTORY_TYPE_SHARED)? };
    let mut collection = None;
    // SAFETY: `collection` is a valid out-pointer the factory fills in.
    unsafe { factory.GetSystemFontCollection(&mut collection, false)? };
    let Some(collection) = collection else {
        return Ok(Vec::new());
    };
    let mut names = Vec::new();
    // SAFETY: the collection stays alive through the loop.
    for index in 0..unsafe { collection.GetFontFamilyCount() } {
        // SAFETY: `index` is below the count the collection just reported.
        let Ok(family) = (unsafe { collection.GetFontFamily(index) }) else {
            continue;
        };
        // SAFETY: the family belongs to the collection, which stays alive through the loop.
        let Ok(list) = (unsafe { family.GetFamilyNames() }) else {
            continue;
        };
        if let Some(name) = family_name(&list) {
            names.push(name);
        }
    }
    Ok(names)
}

/// A family's name in the system's UI language, else its English name, else
/// the first name the font carries.
fn family_name(list: &IDWriteLocalizedStrings) -> Option<String> {
    // SAFETY: every call goes through the COM interface the family returned.
    if unsafe { list.GetCount() } == 0 {
        return None;
    }
    let locales: &[&str] = if system_is_chinese() {
        &["zh-cn", "zh-hans", "en-us"]
    } else {
        &["en-us"]
    };
    let mut chosen = 0;
    for locale in locales {
        let locale = wide(locale);
        let mut index = 0u32;
        let mut exists = BOOL(0);
        // SAFETY: the locale is a NUL-terminated UTF-16 buffer that outlives
        // the call, and both out-pointers are valid for it.
        if unsafe { list.FindLocaleName(PCWSTR(locale.as_ptr()), &mut index, &mut exists) }.is_ok()
            && exists.as_bool()
        {
            chosen = index;
            break;
        }
    }
    // SAFETY: `chosen` is an index below the list's own count.
    let len = unsafe { list.GetStringLength(chosen) }.ok()? as usize;
    let mut buffer = vec![0u16; len + 1];
    // SAFETY: the buffer holds the room `GetString` asks for.
    unsafe { list.GetString(chosen, &mut buffer) }.ok()?;
    let name = String::from_utf16_lossy(&buffer[..len]).trim().to_owned();
    if name.is_empty() { None } else { Some(name) }
}

pub fn error_box(title: &str, message: &str) {
    message_box(title, message, MB_OK | MB_ICONERROR);
}

/// A yes/no question; true when the user picks yes.
pub fn ask(title: &str, message: &str) -> bool {
    message_box(title, message, MB_YESNO | MB_ICONWARNING) == IDYES
}

fn message_box(title: &str, message: &str, style: MESSAGEBOX_STYLE) -> i32 {
    let title = wide(title);
    let message = wide(message);
    // SAFETY: both pointers are NUL-terminated UTF-16 buffers that outlive the
    // call, and a null owner window is allowed.
    unsafe {
        MessageBoxW(
            std::ptr::null_mut(),
            message.as_ptr(),
            title.as_ptr(),
            style,
        )
    }
}

fn wide(text: &str) -> Vec<u16> {
    text.encode_utf16().chain(std::iter::once(0)).collect()
}

#[cfg(test)]
mod tests {
    use super::installed_fonts;

    #[test]
    fn lists_the_installed_font_families() {
        let fonts = installed_fonts();
        assert!(!fonts.is_empty(), "Windows always has system fonts");
        assert!(
            fonts
                .iter()
                .all(|name| !name.is_empty() && name == name.trim())
        );
    }
}
