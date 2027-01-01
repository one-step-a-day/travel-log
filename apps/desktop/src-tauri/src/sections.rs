// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

//! The report's section images: the page cut into its sections, each rendered
//! by a headless browser at three times its size and cropped to its content,
//! and a preview of the whole page.
//!
//! Fork addition. The rules follow the report project's own
//! `mk_sections_card.py` and `shot.py`: one width for every image, only the
//! blank rows above and below cropped away, the page painted one flat colour
//! while it is shot, and the preview dropped to JPEG when it is over the
//! upload limit.

use std::fs;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::sync::Mutex;
use std::sync::atomic::{AtomicU64, Ordering};
use std::time::{Duration, Instant};

use image::RgbImage;
use image::imageops::FilterType;
use jpeg_encoder::{ColorType, Encoder, SamplingFactor};

use crate::report::ReportError;

/// The page's own width, plus the padding its frame needs.
const WIDTH: u32 = 1160;
/// The scale every section image is rendered at.
const SCALE: u32 = 3;
/// The scale the whole-page previews are rendered at (half the pixels of 3x).
const PREVIEW_SCALE: u32 = 2;
/// What one rendered image may hold, in pixels.
const PIXEL_CAP: u64 = 24_000_000;
/// The height a probe starts at; a taller page is probed again at twice the
/// height until the footer shows.
const PROBE_HEIGHT: u32 = 24_000;
/// The tallest a probe grows to; past this the page is cut rather than using
/// memory the machine may not have.
const PROBE_MAX: u32 = 64_000;
/// The rows kept above and below the content.
const MARGIN: u32 = 34;
/// How long the browser is given for the page's own timers, in milliseconds.
const BUDGET_MS: u32 = 25_000;
/// The preview's size limit, in bytes.
const PREVIEW_CAP: u64 = 18_500_000;
/// The small preview's size limit, in bytes.
const SMALL_CAP: u64 = 10_000_000;
/// The colour the page is painted with while it is shot.
const PAPER: [i32; 3] = [243, 238, 227];

/// What the page needs while it is shot: no fixed background, one flat
/// colour, and nothing sticking to the top of the window.
const SHOT_CSS: &str = "html{overflow:hidden!important}\
body{background-attachment:scroll!important;background-image:none!important;background-color:#F3EEE3!important;padding-bottom:0!important}\
body.rpt-v2{background-image:none!important;background-color:#1B2B3A!important;background-attachment:scroll!important;padding-bottom:0!important}\
thead th{position:static!important}tr.cat td{position:static!important}\
.hero .hscene{display:none!important}\
#rpt-tip,#rpt-mask,#rpt-pins,.cpin,.hero-fold,#top{display:none!important}body{overflow:visible!important}";

/// Where the section images and the preview went.
pub struct Sections {
    pub dir: PathBuf,
    pub files: Vec<PathBuf>,
    /// What was asked for and did not get written, for the log and the page.
    pub errors: Vec<String>,
}

/// A browser that can shoot a page headless: Edge, then Chrome.
fn browser() -> Option<PathBuf> {
    [
        r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    ]
    .iter()
    .map(PathBuf::from)
    .find(|path| path.is_file())
}

/// Injects `css` before the page's `</head>`.
fn inject(page: &str, css: &str) -> String {
    page.replacen("</head>", &format!("<style>{css}</style></head>"), 1)
}

static SHOT_SEQ: AtomicU64 = AtomicU64::new(1);
static WRITE_LOCK: Mutex<()> = Mutex::new(());

/// Reads a PNG only once its `IEND` trailer is written and it decodes whole;
/// a file still being written reads as `None` and is polled again.
fn read_finished_png(path: &Path) -> Option<RgbImage> {
    let bytes = fs::read(path).ok()?;
    if bytes.len() < 8 || &bytes[bytes.len() - 8..] != b"IEND\xAE\x42\x60\x82" {
        return None;
    }
    image::load_from_memory_with_format(&bytes, image::ImageFormat::Png)
        .ok()
        .map(|image| image.to_rgb8())
}

/// Lets a browser that has just written its screenshot let go of its profile.
fn cleanup_profile(profile: &Path) {
    for _ in 0..12 {
        if fs::remove_dir_all(profile).is_ok() {
            return;
        }
        std::thread::sleep(Duration::from_millis(250));
    }
}

/// Shoots the page at `scale` and returns the picture once its PNG is whole
/// on disk. The browser's own words go to a per-shot log beside the work.
///
/// An elevated app cannot trust the browser handle it spawned to exit when
/// the picture is done: Edge hands the job to a non-elevated browser and the
/// launcher exits with 0 right away, with the file following seconds later.
/// Each shot therefore gets its own output file and profile and waits on a
/// complete PNG, never on that first exit.
fn shoot(
    browser: &Path,
    work: &Path,
    page: &Path,
    height: u32,
    scale: u32,
) -> Result<RgbImage, ReportError> {
    let seq = SHOT_SEQ.fetch_add(1, Ordering::Relaxed);
    let out = work.join(format!("_shot_{seq}.png"));
    let profile = work.join(format!("profile-{seq}"));
    let log_path = work.join(format!("_shot_{seq}.log"));
    let url = format!("file:///{}", page.display().to_string().replace('\\', "/"));
    let log = fs::File::create(&log_path).map_err(|err| ReportError::Save(err.to_string()))?;
    let errors = log
        .try_clone()
        .map_err(|err| ReportError::Save(err.to_string()))?;
    let mut child = Command::new(browser)
        .args([
            "--headless=new",
            "--disable-gpu",
            "--hide-scrollbars",
            "--no-first-run",
            &format!("--user-data-dir={}", profile.display()),
            &format!("--force-device-scale-factor={scale}"),
            &format!("--virtual-time-budget={BUDGET_MS}"),
            &format!("--window-size={WIDTH},{height}"),
            &format!("--screenshot={}", out.display()),
            &url,
        ])
        // The app has no console to hand on, and a child that is given no
        // stdio of its own can leave without writing anything.
        .stdin(Stdio::null())
        .stdout(Stdio::from(log))
        .stderr(Stdio::from(errors))
        .current_dir(work)
        // A Windows compatibility shim in the app's own environment reaches
        // the browser and makes it leave at once, without a picture and
        // without a word.
        .env_remove("__COMPAT_LAYER")
        .spawn()
        .map_err(|err| {
            ReportError::Save(format!(
                "the browser at {} did not start: {err}",
                browser.display()
            ))
        })?;
    let deadline = Instant::now() + Duration::from_secs(120);
    loop {
        if let Some(image) = read_finished_png(&out) {
            let _ = fs::remove_file(&out);
            drop(child);
            cleanup_profile(&profile);
            let _ = fs::remove_file(&log_path);
            return Ok(image);
        }
        if let Ok(Some(status)) = child.try_wait()
            && !status.success()
        {
            let message = format!("the browser exited with {status}: {}", tail(&log_path));
            cleanup_profile(&profile);
            return Err(ReportError::Save(message));
        }
        if Instant::now() >= deadline {
            break;
        }
        std::thread::sleep(Duration::from_millis(120));
    }
    cleanup_profile(&profile);
    Err(ReportError::Save(format!(
        "the browser did not write a finished picture in time: {}",
        tail(&log_path)
    )))
}

/// The last words of the browser's log, on one line.
fn tail(path: &Path) -> String {
    let text = fs::read_to_string(path).unwrap_or_default();
    let text = text.trim();
    let from = text.len().saturating_sub(400);
    let start = text
        .char_indices()
        .map(|(at, _)| at)
        .find(|at| *at >= from)
        .unwrap_or(text.len());
    text[start..].replace('\n', " ")
}

/// What one row of the probe holds: how much of it changes from pixel to
/// pixel, how much of it is white, and how much of it is the page's colour.
struct Row {
    spikes: f64,
    white: f64,
    paper: f64,
}

fn row_of(image: &RgbImage, y: u32, threshold: f64) -> Row {
    let width = image.width() as usize;
    let raw = image.as_raw();
    let row = &raw[y as usize * width * 3..(y as usize + 1) * width * 3];
    let at = |x: usize| {
        (
            row[x * 3] as i32,
            row[x * 3 + 1] as i32,
            row[x * 3 + 2] as i32,
        )
    };
    let (mut spikes, mut white, mut paper) = (0usize, 0usize, 0usize);
    for x in 2..width {
        let (a, b, c) = (at(x), at(x - 1), at(x - 2));
        let change =
            (a.0 - 2 * b.0 + c.0).abs() + (a.1 - 2 * b.1 + c.1).abs() + (a.2 - 2 * b.2 + c.2).abs();
        if change as f64 > threshold {
            spikes += 1;
        }
        if a.0 > 250 && a.1 > 250 && a.2 > 250 {
            white += 1;
        }
        if (a.0 - PAPER[0]).abs() + (a.1 - PAPER[1]).abs() + (a.2 - PAPER[2]).abs() < 12 {
            paper += 1;
        }
    }
    let all = (width - 2).max(1) as f64;
    Row {
        spikes: spikes as f64 / all,
        white: white as f64 / all,
        paper: paper as f64 / all,
    }
}

/// The first and last row of the page's content, in the probe's own pixels:
/// the rows that change from pixel to pixel and are not white, then on down
/// through the panel's own colour so a plain footer is kept.
fn content_rows(image: &RgbImage) -> Option<(u32, u32)> {
    let threshold = (8.0 * image.width() as f64 / 940.0).clamp(6.0, 14.0);
    let mut first = None;
    let mut last = 0;
    for y in 0..image.height() {
        let row = row_of(image, y, threshold);
        if row.spikes > 0.01 && row.white < 0.6 {
            first.get_or_insert(y);
            last = y;
        }
    }
    let first = first?;
    let limit = image.height().saturating_sub(1).min(last + 700);
    let mut end = last;
    for y in last + 1..=limit {
        let row = row_of(image, y, threshold);
        // 2.0 paints the page on a dark night scene: stop on that uniform
        // background as well, not only on the old white/paper margins.
        let dark_bg = row.spikes <= 0.01 && row.paper <= 0.05 && row.white <= 0.05;
        if row.paper > 0.98 || row.white > 0.6 || dark_bg {
            break;
        }
        end = y;
    }
    Some((first, end))
}

/// How much of one row of a rendered image is white.
fn white_of(image: &RgbImage, y: u32) -> f64 {
    let width = image.width() as usize;
    let raw = image.as_raw();
    let row = &raw[y as usize * width * 3..(y as usize + 1) * width * 3];
    let white = row
        .chunks(3)
        .filter(|p| p[0] > 250 && p[1] > 250 && p[2] > 250)
        .count();
    white as f64 / width as f64
}

/// Injected into the probe copy only: paints a small fixed square at the top
/// left magenta when the page is taller than the viewport and cyan when it
/// fits, so the probe can tell a cut-off page from a finished one.
const PROBE_SCRIPT: &str = "<script>(function(){function mark(){var over=document.documentElement.scrollHeight>window.innerHeight+1;var d=document.createElement('div');d.style.cssText='position:fixed;left:0;top:0;width:8px;height:8px;z-index:2147483647;pointer-events:none;background:'+(over?'rgb(255,0,255)':'rgb(0,255,255)');(document.body||document.documentElement).appendChild(d);}if(document.readyState==='complete')mark();else window.addEventListener('load',mark);})();</script>";

/// The colours of the probe marker: page taller than the viewport, or fitting.
const PROBE_OVERFLOW: [u8; 3] = [255, 0, 255];
const PROBE_FITS: [u8; 3] = [0, 255, 255];

/// Whether the probe marker says the page is cut off; `None` when the marker
/// did not appear and the row heuristic has to decide instead.
fn probe_overflow(image: &RgbImage) -> Option<bool> {
    if image.width() < 4 || image.height() < 4 {
        return None;
    }
    let pixel = image.get_pixel(2, 2);
    let near =
        |colour: [u8; 3]| (0..3).all(|i| (i16::from(pixel[i]) - i16::from(colour[i])).abs() <= 12);
    if near(PROBE_OVERFLOW) {
        Some(true)
    } else if near(PROBE_FITS) {
        Some(false)
    } else {
        None
    }
}

/// The nonce of the report's own scripts, when the page carries one.
fn page_nonce(page: &str) -> Option<&str> {
    let marker = "<script nonce=\"";
    let start = page.find(marker)? + marker.len();
    let rest = &page[start..];
    let end = rest.find('"')?;
    let nonce = &rest[..end];
    (!nonce.is_empty()
        && nonce
            .chars()
            .all(|ch| ch.is_ascii_alphanumeric() || ch == '-' || ch == '_'))
    .then_some(nonce)
}

/// Puts the probe marker script before the body's end, with the page's CSP
/// nonce when it has one so the report's Content-Security-Policy lets it run.
fn with_probe_script(page: &str) -> String {
    let script = match page_nonce(page) {
        Some(nonce) => PROBE_SCRIPT.replacen("<script>", &format!("<script nonce=\"{nonce}\">"), 1),
        None => PROBE_SCRIPT.to_owned(),
    };
    match page.rfind("</body>") {
        Some(at) => format!("{}{}{}", &page[..at], script, &page[at..]),
        None => format!("{page}{script}"),
    }
}

/// Whether the probe's last content sits on its bottom edge, so a height that
/// only reaches this far has cut the page off.
fn probe_cut_off(bottom: u32, height: u32) -> bool {
    bottom + 8 >= height
}

/// The height the next probe uses when this one cut the page off, using the
/// marker's word when it appeared and the content rows otherwise; `None` once
/// the page fits or the probe has reached its cap.
fn next_probe_height(overflow: Option<bool>, bottom: u32, height: u32) -> Option<u32> {
    let cut = overflow.unwrap_or_else(|| probe_cut_off(bottom, height));
    if !cut || height >= PROBE_MAX {
        None
    } else {
        Some(height.saturating_mul(2).min(PROBE_MAX))
    }
}

/// The stylesheet for one slice of a tiled shot: the page moved up by its
/// offset, with sticky bookmark tabs kept where the page put them so they are
/// drawn once, not repeated at the top of every slice.
fn slice_css(offset: u32) -> String {
    format!("body{{margin-top:-{offset}px!important}}.book-tabs{{position:static!important}}")
}

/// Shoots a page taller than one image may hold, in slices that are stitched
/// back together: each slice is the page moved up by its offset.
fn tiled(
    browser: &Path,
    page: &Path,
    logic_h: u32,
    work: &Path,
    scale: u32,
) -> Result<RgbImage, ReportError> {
    let source = fs::read_to_string(page).map_err(|err| ReportError::Save(err.to_string()))?;
    let seg = (PIXEL_CAP / (WIDTH as u64 * scale as u64 * scale as u64)) as u32;
    let seg = seg.clamp(800, 6000);
    let count = logic_h.div_ceil(seg);
    let mut parts = Vec::new();
    for index in 0..count {
        let offset = index * seg;
        let slice = work.join("_shot_seg.html");
        let css = slice_css(offset);
        fs::write(&slice, inject(&source, &css))
            .map_err(|err| ReportError::Save(err.to_string()))?;
        let image = shoot(browser, work, &slice, seg + 20, scale)?;
        let k = image.width() as f64 / WIDTH as f64;
        // The window is a little taller than the slice, so only its first rows
        // are taken: the rest would overlap the next slice.
        let take = if index + 1 == count {
            logic_h.saturating_sub(offset).max(1).min(seg)
        } else {
            seg
        };
        let rows = ((take as f64 * k).round() as u32).min(image.height());
        parts.push(image::imageops::crop_imm(&image, 0, 0, image.width(), rows).to_image());
    }
    let width = parts[0].width();
    let height: u32 = parts.iter().map(|part| part.height()).sum();
    let mut canvas = RgbImage::from_pixel(width, height, *parts[0].get_pixel(2, 2));
    let mut y = 0;
    for part in &parts {
        image::imageops::replace(&mut canvas, part, 0, y as i64);
        y += part.height();
    }
    Ok(canvas)
}

/// Shoots one page at full width and crops the blank rows above and below it.
fn full_width(
    browser: &Path,
    page: &Path,
    work: &Path,
    scale: u32,
) -> Result<RgbImage, ReportError> {
    let source = fs::read_to_string(page).map_err(|err| ReportError::Save(err.to_string()))?;
    let patched = work.join("_shot_patched.html");
    fs::write(&patched, inject(&source, SHOT_CSS))
        .map_err(|err| ReportError::Save(err.to_string()))?;
    let probe = work.join("_shot_probe.html");
    let probe_source = with_probe_script(
        &fs::read_to_string(&patched).map_err(|err| ReportError::Save(err.to_string()))?,
    );
    fs::write(&probe, probe_source).map_err(|err| ReportError::Save(err.to_string()))?;
    // A shot that fails is tried once more on a fresh profile of its own.
    // The 2.0 page with every section runs past 21,500 CSS px; probe tall
    // enough to see its footer, growing it while the page is taller than the
    // probe (the marker says so, or content reaches the bottom edge), so a
    // longer page is not silently cut off.
    let mut probe_height = PROBE_HEIGHT;
    let (top, bottom) = loop {
        let probe_image = shoot(browser, work, &probe, probe_height, 1).or_else(|first| {
            std::thread::sleep(Duration::from_millis(1_500));
            shoot(browser, work, &probe, probe_height, 1).map_err(|second| {
                let ReportError::Save(first) = first;
                let ReportError::Save(second) = second;
                ReportError::Save(format!("{first}; and again: {second}"))
            })
        })?;
        let (top, bottom) = content_rows(&probe_image)
            .ok_or_else(|| ReportError::Save("the page has no content to shoot".to_owned()))?;
        match next_probe_height(probe_overflow(&probe_image), bottom, probe_height) {
            Some(next) => probe_height = next,
            None => break (top, bottom),
        }
    };
    let logic_h = bottom + MARGIN;
    let top = top.saturating_sub(MARGIN);
    let pixels = (logic_h as u64 + 20) * scale as u64 * (WIDTH as u64 * scale as u64);
    let full = if pixels <= PIXEL_CAP {
        shoot(browser, work, &patched, logic_h + 20, scale)?
    } else {
        tiled(browser, &patched, logic_h, work, scale)?
    };
    let k = full.width() as f64 / WIDTH as f64;
    let from = ((top as f64 * k).round() as u32).min(full.height());
    let mut to = ((logic_h as f64 * k).round() as u32).min(full.height());
    while to.saturating_sub(from) > 10 && white_of(&full, to - 1) > 0.6 {
        to -= 1;
    }
    Ok(
        image::imageops::crop_imm(&full, 0, from, full.width(), to.saturating_sub(from).max(1))
            .to_image(),
    )
}

/// The largest width or height a JPEG's header can hold.
const JPEG_MAX_DIM: u32 = 65_535;

/// Encodes `image` as JPEG into memory, with the chroma sampling the report's
/// preview needs: 4:4:4 keeps the fine gold lines sharp. Anything over what a
/// JPEG header can hold is refused rather than wrapping to a short strip.
fn encode_jpeg(
    image: &RgbImage,
    quality: u8,
    sampling: SamplingFactor,
) -> Result<Vec<u8>, ReportError> {
    if image.width() > JPEG_MAX_DIM || image.height() > JPEG_MAX_DIM {
        return Err(ReportError::Save(format!(
            "the picture is {}x{}, over what JPEG can hold",
            image.width(),
            image.height()
        )));
    }
    let mut out = Vec::new();
    let mut encoder = Encoder::new(&mut out, quality);
    encoder.set_sampling_factor(sampling);
    encoder.set_optimized_huffman_tables(true);
    encoder
        .encode(
            image.as_raw(),
            image.width() as u16,
            image.height() as u16,
            ColorType::Rgb,
        )
        .map_err(|err| ReportError::Save(err.to_string()))?;
    Ok(out)
}

/// The size a candidate of `width` is encoded at: `width` at most, in
/// proportion, and never taller or wider than JPEG's header can hold.
fn target_size(image: &RgbImage, width: u32) -> (u32, u32) {
    let orig_w = u64::from(image.width()).max(1);
    let orig_h = u64::from(image.height()).max(1);
    let cap_w = u64::from(JPEG_MAX_DIM).min(orig_w);
    let cap_h = u64::from(JPEG_MAX_DIM).min(orig_h);
    let w = u64::from(width)
        .min(cap_w)
        .min(orig_w * cap_h / orig_h)
        .max(1);
    let h = ((orig_h * w) / orig_w).max(1).min(cap_h);
    (w as u32, h as u32)
}

/// Encodes one candidate at `width`, without copying the image when it is
/// already the right size. Triangle is several times faster than Lanczos3 on
/// the huge canvases a long report makes, and sharp enough for a preview.
fn encode_candidate(
    image: &RgbImage,
    width: u32,
    quality: u8,
    sampling: SamplingFactor,
) -> Result<Vec<u8>, ReportError> {
    let (w, h) = target_size(image, width);
    if w == image.width() && h == image.height() {
        return encode_jpeg(image, quality, sampling);
    }
    let resized = image::imageops::resize(image, w, h, FilterType::Triangle);
    encode_jpeg(&resized, quality, sampling)
}

fn size_of(path: &Path) -> u64 {
    fs::metadata(path)
        .map(|meta| meta.len())
        .unwrap_or(u64::MAX)
}

/// Runs a ladder of (width, quality) candidates and writes only the first
/// whose file fits `cap`, so a failed run never leaves an oversized file
/// behind. When the ladder is not small enough — a very long page — it keeps
/// shrinking from smaller widths until one fits.
fn write_under_cap(
    image: &RgbImage,
    path: &Path,
    candidates: &[(u32, u8)],
    cap: u64,
    sampling: SamplingFactor,
) -> Result<PathBuf, ReportError> {
    // Very long pages encode much faster when oversize candidates are skipped:
    // about 6.5 bytes per pixel at these JPEG qualities, with margin.
    let max_pixels = cap.saturating_mul(13) / 2;
    let fits: Vec<(u32, u8)> = candidates
        .iter()
        .copied()
        .filter(|&(width, _)| {
            let h = (u64::from(width) * u64::from(image.height())
                / u64::from(image.width().max(1)))
            .max(1);
            u64::from(width) * h <= max_pixels
        })
        .collect();
    let candidates = if fits.is_empty() {
        candidates.to_vec()
    } else {
        fits
    };
    for &(width, quality) in &candidates {
        let bytes = encode_candidate(image, width, quality, sampling)?;
        if u64::try_from(bytes.len()).unwrap_or(u64::MAX) <= cap {
            fs::write(path, &bytes).map_err(|err| ReportError::Save(err.to_string()))?;
            return Ok(path.to_path_buf());
        }
    }
    let mut width = (u64::from(image.width()) * 2 / 5).clamp(600, 1800) as u32;
    let mut quality: u8 = 80;
    for _ in 0..18 {
        let bytes = encode_candidate(image, width, quality, sampling)?;
        if u64::try_from(bytes.len()).unwrap_or(u64::MAX) <= cap {
            fs::write(path, &bytes).map_err(|err| ReportError::Save(err.to_string()))?;
            return Ok(path.to_path_buf());
        }
        width = ((f64::from(width) * 0.82).round() as u32).max(160);
        quality = quality.saturating_sub(3).max(62);
    }
    Err(ReportError::Save(
        "the preview is over its size limit even at its smallest".to_owned(),
    ))
}

/// Writes the whole-page preview: PNG while it fits the limit, then JPEG at
/// lower quality, then narrower, until it does.
fn write_preview_capped(
    image: &RgbImage,
    dir: &Path,
    stem: &str,
    cap: u64,
) -> Result<PathBuf, ReportError> {
    let png = dir.join(format!("{stem}.png"));
    // A very tall page never fits the PNG cap and compressing one wastes minutes.
    let pixels = u64::from(image.width()) * u64::from(image.height());
    if pixels <= 48_000_000 {
        image
            .save(&png)
            .map_err(|err| ReportError::Save(err.to_string()))?;
        if size_of(&png) <= cap {
            return Ok(png);
        }
        fs::remove_file(&png).map_err(|err| ReportError::Save(err.to_string()))?;
    }
    let jpg = dir.join(format!("{stem}.jpg"));
    let full = image.width();
    write_under_cap(
        image,
        &jpg,
        &[
            (full, 92),
            (full, 90),
            (3000, 92),
            (2800, 92),
            (2600, 92),
            (2400, 90),
            (2000, 88),
            (1600, 84),
        ],
        cap,
        SamplingFactor::R_4_4_4,
    )
}

/// Writes the small copy of the whole page, for a chat: under its size limit,
/// and allowed the 4:2:2 chroma sampling the big preview must not have.
fn write_small_capped(
    image: &RgbImage,
    dir: &Path,
    stem: &str,
    cap: u64,
) -> Result<PathBuf, ReportError> {
    let jpg = dir.join(format!("{stem}_小.jpg"));
    let full = image.width();
    write_under_cap(
        image,
        &jpg,
        &[
            (full, 92),
            (full, 88),
            (3000, 93),
            (2700, 94),
            (2400, 93),
            (2100, 92),
            (1800, 90),
            (1500, 86),
            (1200, 82),
        ],
        cap,
        SamplingFactor::R_4_2_2,
    )
}

/// Writes the small copy and the big preview independently, so a small copy
/// that will not fit never costs the big preview. Returns the files written
/// and what failed; an encoding failure leaves no partial file behind.
fn write_overview_products(
    image: &RgbImage,
    dir: &Path,
    stem: &str,
    small: bool,
    preview: bool,
    small_cap: u64,
    preview_cap: u64,
) -> (Vec<PathBuf>, Vec<String>) {
    let mut files = Vec::new();
    let mut errors = Vec::new();
    if small {
        match write_small_capped(image, dir, stem, small_cap) {
            Ok(path) => files.push(path),
            Err(ReportError::Save(message)) => {
                tracing::warn!(error = %message, "the small preview was not written");
                errors.push("全图小".to_owned());
            }
        }
    }
    if preview {
        match write_preview_capped(image, dir, stem, preview_cap) {
            Ok(path) => files.push(path),
            Err(ReportError::Save(message)) => {
                tracing::warn!(error = %message, "the preview was not written");
                errors.push("全图".to_owned());
            }
        }
    }
    (files, errors)
}

/// The page's sections, with the text before the first and after the last.
fn split(page: &str) -> Option<(&str, Vec<&str>, &str)> {
    const OPEN: &str = "<section class=\"csec\">";
    const CLOSE: &str = "</section>";
    let mut blocks = Vec::new();
    let mut cursor = 0;
    let mut first = None;
    while let Some(start) = page[cursor..].find(OPEN) {
        let start = cursor + start;
        let end = start + page[start..].find(CLOSE)? + CLOSE.len();
        first.get_or_insert(start);
        blocks.push(&page[start..end]);
        cursor = end;
    }
    Some((&page[..first?], blocks, &page[cursor..]))
}

/// A section's name for its file: its heading, without spaces or slashes.
fn label_of(block: &str, index: usize) -> String {
    let heading = block
        .find("class=\"ctitle\"")
        .and_then(|at| block[at..].find('>').map(|end| at + end + 1))
        .and_then(|start| {
            block[start..]
                .find('<')
                .map(|end| &block[start..start + end])
        })
        .unwrap_or_default();
    let label = heading.trim().replace('/', "·").replace(' ', "");
    if label.is_empty() {
        format!("段{index}")
    } else {
        label
    }
}

/// Extra stylesheet for one section slice: the first image keeps the page's
/// head, the last its foot, and the overview band belongs to the head. Later
/// slices hide the whole masthead (title and range meta, which sits outside
/// `.hero` now) so the report title never floats over a body slice.
fn section_hide_css(index: usize, last: usize) -> String {
    let mut hide = String::from("html,body{min-height:0!important}");
    if index != 1 {
        // 2.0 主题：封面名片与序章总览属于第一张切图；后面的分类段直接从书页开始。
        hide.push_str(
            ".masthead,.hero,.overview,.topmeta,.dash,.book-rail{display:none!important}",
        );
        hide.push_str("body.rpt-v2 .hero,body.rpt-v2 .overview,body.rpt-v2 .book-rail,body.rpt-v2 .masthead{display:none!important}");
        hide.push_str(
            "body.rpt-v2 .journal-shell{margin-top:0!important;padding-left:0!important}",
        );
    }
    if index != last {
        hide.push_str(".foot{display:none!important}");
    }
    hide
}

/// Whether an image in the output folder is one a previous run wrote there:
/// the preview and its small copy, or a numbered section shot. Any other
/// picture the user put in the folder is left alone.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum OwnImage {
    Section,
    Preview,
    Small,
}

fn own_image_kind(name: &str, stem: &str) -> Option<OwnImage> {
    let lower = name.to_lowercase();
    let stem = stem.to_lowercase();
    if lower == format!("{stem}_小.jpg") {
        return Some(OwnImage::Small);
    }
    if lower == format!("{stem}.png") || lower == format!("{stem}.jpg") {
        return Some(OwnImage::Preview);
    }
    let (index, rest) = lower.split_once('_')?;
    (!index.is_empty()
        && index.chars().all(|ch| ch.is_ascii_digit())
        && rest.len() > 4
        && rest.ends_with(".png"))
    .then_some(OwnImage::Section)
}

#[cfg(test)]
fn is_own_image(name: &str, stem: &str) -> bool {
    own_image_kind(name, stem).is_some()
}

/// Whether an old picture in the folder is of a kind this run is writing again.
fn clean_requested(name: &str, stem: &str, sections: bool, preview: bool, small: bool) -> bool {
    match own_image_kind(name, stem) {
        Some(OwnImage::Section) => sections,
        Some(OwnImage::Preview) => preview,
        Some(OwnImage::Small) => small,
        None => false,
    }
}

/// Writes the pictures asked for into `dir`, first removing earlier pictures
/// only of the kinds this run writes again: one image per section, the whole
/// page, and the small copy of the whole page. The browser's own profile and the pages it shoots live
/// under `work_root`, never beside the pictures, and go when it has.
pub fn write(
    html: &Path,
    dir: &Path,
    stem: &str,
    sections: bool,
    preview: bool,
    small: bool,
    work_root: &Path,
) -> Result<Sections, ReportError> {
    // Two runs of this process must not share a work folder or shoot over
    // each other, even when a caller invokes the command twice.
    let _guard = WRITE_LOCK.lock().unwrap_or_else(|err| err.into_inner());
    let browser = browser()
        .ok_or_else(|| ReportError::Save("no Edge or Chrome to shoot the page with".to_owned()))?;
    let page = fs::read_to_string(html).map_err(|err| ReportError::Save(err.to_string()))?;
    // A span whose items all held still has no sections at all; the whole-page
    // preview and its small copy can still be shot.
    let (head, blocks, tail) = split(&page).unwrap_or_default();
    if dir.is_dir() {
        for entry in fs::read_dir(dir).map_err(|err| ReportError::Save(err.to_string()))? {
            let entry = entry.map_err(|err| ReportError::Save(err.to_string()))?;
            let name = entry.file_name().to_string_lossy().into_owned();
            if clean_requested(&name, stem, sections, preview, small) {
                let _ = fs::remove_file(entry.path());
            }
        }
    }
    fs::create_dir_all(dir).map_err(|err| ReportError::Save(err.to_string()))?;
    let work = work_root.join(format!("report-work-{}", std::process::id()));
    let _ = fs::remove_dir_all(&work);
    fs::create_dir_all(&work).map_err(|err| ReportError::Save(err.to_string()))?;
    let done = render(
        &browser, &work, html, head, &blocks, tail, dir, stem, sections, preview, small,
    );
    let done = Ok(done);
    // A browser may still be shutting down; give it a moment before the
    // folder goes, and leave it to the next run when it will not.
    for _ in 0..5 {
        if fs::remove_dir_all(&work).is_ok() {
            break;
        }
        std::thread::sleep(Duration::from_millis(400));
    }
    done
}

/// Shoots the sections and the whole page that were asked for into `dir`.
#[expect(clippy::too_many_arguments, reason = "one place, called once")]
fn render(
    browser: &Path,
    work: &Path,
    html: &Path,
    head: &str,
    blocks: &[&str],
    tail: &str,
    dir: &Path,
    stem: &str,
    sections: bool,
    preview: bool,
    small: bool,
) -> Sections {
    let mut files = Vec::new();
    let mut errors = Vec::new();
    for (index, block) in blocks.iter().enumerate() {
        if !sections {
            break;
        }
        let index = index + 1;
        let hide = section_hide_css(index, blocks.len());
        let file = dir.join(format!("{index}_{}.png", label_of(block, index)));
        let shot = (|| -> Result<PathBuf, ReportError> {
            let page = work.join(format!("secc_{index}.html"));
            let cut = inject(&format!("{head}{block}{tail}"), &hide);
            fs::write(&page, cut).map_err(|err| ReportError::Save(err.to_string()))?;
            let image = full_width(browser, &page, work, SCALE)?;
            image
                .save(&file)
                .map_err(|err| ReportError::Save(err.to_string()))?;
            Ok(file.clone())
        })();
        match shot {
            Ok(written) => files.push(written),
            Err(ReportError::Save(message)) => {
                tracing::warn!(index, error = %message, "a section image was not written");
                let _ = fs::remove_file(&file);
                errors.push(format!("第 {index} 段图片"));
            }
        }
    }
    if preview || small {
        match full_width(browser, html, work, PREVIEW_SCALE) {
            Ok(whole) => {
                let (overview_files, overview_errors) = write_overview_products(
                    &whole,
                    dir,
                    stem,
                    small,
                    preview,
                    SMALL_CAP,
                    PREVIEW_CAP,
                );
                files.extend(overview_files);
                errors.extend(overview_errors);
            }
            Err(ReportError::Save(message)) => {
                tracing::warn!(error = %message, "the whole page could not be shot");
                errors.extend(overview_names(small, preview));
            }
        }
    }
    Sections {
        dir: dir.to_path_buf(),
        files,
        errors,
    }
}

/// Names of the overview products that were asked for.
fn overview_names(small: bool, preview: bool) -> Vec<String> {
    let mut names = Vec::new();
    if small {
        names.push("全图小".to_owned());
    }
    if preview {
        names.push("全图".to_owned());
    }
    names
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A directory of this test run's own, under the build directory, which
    /// is where this machine keeps what it builds.
    fn tmp(name: &str) -> PathBuf {
        let dir = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
            .join("../../../target/report-tests")
            .join(format!("{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).expect("the directory is made");
        dir
    }

    #[test]
    fn a_partially_written_png_is_not_read_as_a_shot() {
        let dir = tmp("partial_png");
        let _ = fs::create_dir_all(&dir);
        let png = dir.join("shot.png");
        let pixels = RgbImage::from_pixel(4, 4, image::Rgb([10, 20, 30]));
        let mut bytes = Vec::new();
        image::DynamicImage::ImageRgb8(pixels)
            .write_to(
                &mut std::io::Cursor::new(&mut bytes),
                image::ImageFormat::Png,
            )
            .unwrap();
        fs::write(&png, &bytes[..bytes.len() - 12]).unwrap();
        assert!(read_finished_png(&png).is_none());
        fs::write(&png, &bytes).unwrap();
        let read = read_finished_png(&png).expect("whole png");
        assert_eq!(read.dimensions(), (4, 4));
        let _ = fs::remove_dir_all(&dir);
    }

    /// Section images shoot the still poster of the live header, not a video frame.
    #[test]
    fn shots_hide_the_header_video_layer() {
        assert!(SHOT_CSS.contains(".hero .hscene{display:none!important}"));
        assert!(SHOT_CSS.contains(".hero-fold,#top{display:none!important}"));
        assert!(SHOT_CSS.contains(
            "body.rpt-v2{background-image:none!important;background-color:#1B2B3A!important"
        ));
        let page = "<head></head><body><video class=\"hscene\"></video></body>";
        assert!(inject(page, SHOT_CSS).contains(".hscene{display:none!important}"));
    }

    /// Later section slices hide the title masthead outside .hero as well, so
    /// the report title only appears on the first slice.
    #[test]
    fn later_section_shots_hide_the_title_masthead() {
        let first = section_hide_css(1, 3);
        assert!(!first.contains(".masthead"));
        assert!(!first.contains(".hero,"));
        assert!(first.contains(".foot{display:none!important}"));

        for index in [2, 3] {
            let hide = section_hide_css(index, 3);
            assert!(hide.contains(
                ".masthead,.hero,.overview,.topmeta,.dash,.book-rail{display:none!important}"
            ));
            assert!(hide.contains("body.rpt-v2 .hero,body.rpt-v2 .overview,body.rpt-v2 .book-rail,body.rpt-v2 .masthead{display:none!important}"));
            assert!(hide.contains(
                "body.rpt-v2 .journal-shell{margin-top:0!important;padding-left:0!important}"
            ));
        }
        let third = section_hide_css(3, 3);
        assert!(!third.contains(".foot{"));
    }

    #[test]
    fn a_report_with_no_changed_items_has_no_sections() {
        assert!(
            split("<!DOCTYPE html><html><body><div class=\"overview\"></div></body></html>")
                .is_none()
        );
    }

    #[test]
    fn only_own_pictures_are_cleaned_from_the_folder() {
        assert!(is_own_image("preview.png", "preview"));
        assert!(is_own_image("preview.jpg", "preview"));
        assert!(is_own_image("preview_小.jpg", "preview"));
        assert!(is_own_image("1_货币.png", "preview"));
        assert!(is_own_image("12_特色·料理.png", "旅行日志_预览"));
        assert!(!is_own_image("holiday.png", "preview"));
        assert!(!is_own_image("preview-extra.png", "preview"));
        assert!(!is_own_image("_notes.png", "preview"));
        assert!(!is_own_image("1_notes.jpg", "preview"));
    }

    #[test]
    fn regenerating_only_cleans_the_kinds_asked_for() {
        // A section-only rerun leaves an earlier preview and small copy alone.
        assert!(clean_requested("1_货币.png", "preview", true, false, false));
        assert!(!clean_requested(
            "preview.png",
            "preview",
            true,
            false,
            false
        ));
        assert!(!clean_requested(
            "preview_小.jpg",
            "preview",
            true,
            false,
            false
        ));
        // A preview-only rerun leaves earlier section images alone.
        assert!(clean_requested(
            "preview.jpg",
            "preview",
            false,
            true,
            false
        ));
        assert!(!clean_requested(
            "1_货币.png",
            "preview",
            false,
            true,
            false
        ));
        // A small-copy-only rerun leaves the full preview alone.
        assert!(clean_requested(
            "preview_小.jpg",
            "preview",
            false,
            false,
            true
        ));
        assert!(!clean_requested(
            "preview.png",
            "preview",
            false,
            false,
            true
        ));
        assert!(!clean_requested("holiday.png", "preview", true, true, true));
    }

    #[test]
    fn a_tiled_slice_keeps_sticky_tabs_in_place() {
        let css = slice_css(1200);
        assert!(css.contains("body{margin-top:-1200px!important}"));
        assert!(css.contains(".book-tabs{position:static!important}"));
    }

    #[test]
    fn a_probe_grows_until_the_footer_is_seen() {
        assert!(probe_cut_off(PROBE_HEIGHT - 4, PROBE_HEIGHT));
        assert!(!probe_cut_off(PROBE_HEIGHT - 20, PROBE_HEIGHT));
        assert_eq!(
            next_probe_height(None, PROBE_HEIGHT - 4, PROBE_HEIGHT),
            Some(48_000)
        );
        assert_eq!(
            next_probe_height(None, PROBE_HEIGHT - 20, PROBE_HEIGHT),
            None
        );
        // The marker overrules the row heuristic, including when the cut lands in a blank gap.
        assert_eq!(
            next_probe_height(Some(true), PROBE_HEIGHT - 200, PROBE_HEIGHT),
            Some(48_000)
        );
        assert_eq!(
            next_probe_height(Some(false), PROBE_HEIGHT - 1, PROBE_HEIGHT),
            None
        );
        assert_eq!(next_probe_height(Some(true), PROBE_HEIGHT, PROBE_MAX), None);

        let fits = RgbImage::from_pixel(20, 20, image::Rgb(PROBE_FITS));
        assert_eq!(probe_overflow(&fits), Some(false));
        let over = RgbImage::from_pixel(20, 20, image::Rgb(PROBE_OVERFLOW));
        assert_eq!(probe_overflow(&over), Some(true));
        let plain = RgbImage::from_pixel(20, 20, image::Rgb([243, 238, 227]));
        assert_eq!(probe_overflow(&plain), None);

        let page = "<html><body><p>x</p></body></html>";
        let marked = with_probe_script(page);
        assert!(marked.contains(PROBE_SCRIPT));
        assert!(marked.rfind(PROBE_SCRIPT).unwrap() < marked.rfind("</body>").unwrap());
        let nonced =
            "<html><head><script nonce=\"abc123\">x</script></head><body><p>x</p></body></html>";
        let marked = with_probe_script(nonced);
        assert!(marked.contains("<script nonce=\"abc123\">(function(){"));
        assert!(marked.contains("<script nonce=\"abc123\">x</script>"));
    }

    #[test]
    fn a_page_is_cut_into_its_sections() {
        let page = "<head></head><div class=\"wrap\"><section class=\"csec\">\
            <span class=\"ctitle\">食材 / 素材</span></section><section class=\"csec\">\
            <span class=\"ctitle\">货币</span></section></div><div class=\"foot\"></div>";
        let (head, blocks, tail) = split(page).expect("the page has sections");
        assert_eq!(head, "<head></head><div class=\"wrap\">");
        assert_eq!(blocks.len(), 2);
        assert_eq!(tail, "</div><div class=\"foot\"></div>");
        assert_eq!(label_of(blocks[0], 1), "食材·素材");
        assert_eq!(label_of(blocks[1], 2), "货币");
        assert_eq!(label_of("<section class=\"csec\"></section>", 3), "段3");
    }

    #[test]
    fn the_content_rows_leave_the_blank_ones_out() {
        // A band of changing pixels on the page's colour, then blank rows.
        let mut image = RgbImage::from_pixel(64, 40, image::Rgb([243, 238, 227]));
        for y in 10..20 {
            for x in 0..64 {
                let shade = if (x + y) % 2 == 0 { 20 } else { 220 };
                image.put_pixel(x, y, image::Rgb([shade, shade, shade]));
            }
        }
        let (first, last) = content_rows(&image).expect("the band is content");
        assert_eq!(first, 10);
        assert_eq!(last, 19);
    }

    #[test]
    fn the_content_rows_leave_the_dark_scene_rows_out() {
        // 2.0 paints the page on a dark night scene: the blank rows below
        // the page are dark, not paper/white, and must still be trimmed.
        let mut image = RgbImage::from_pixel(64, 40, image::Rgb([27, 43, 58]));
        for y in 10..20 {
            for x in 0..64 {
                let shade = if (x + y) % 2 == 0 { 30 } else { 230 };
                image.put_pixel(x, y, image::Rgb([shade, shade, shade]));
            }
        }
        let (first, last) = content_rows(&image).expect("the band is content");
        assert_eq!(first, 10);
        assert_eq!(last, 19);
    }

    #[test]
    fn the_preview_drops_to_jpeg_when_it_is_too_big() {
        // Noise is incompressible, so this PNG is over the limit.
        let mut image = RgbImage::new(3480, 2400);
        let mut state = 0x2545_F491_4F6C_DD1Du64;
        for pixel in image.pixels_mut() {
            state ^= state << 13;
            state ^= state >> 7;
            state ^= state << 17;
            *pixel = image::Rgb([state as u8, (state >> 8) as u8, (state >> 16) as u8]);
        }
        let dir = tmp("preview");
        let file = write_preview_capped(&image, &dir, "preview", PREVIEW_CAP)
            .expect("the preview is written");
        assert!(file.extension().is_some_and(|ext| ext == "jpg"));
        assert!(fs::metadata(&file).expect("the file is there").len() <= PREVIEW_CAP);
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn the_small_preview_is_written_under_its_own_limit() {
        let mut image = RgbImage::new(600, 400);
        let mut state = 0x2545_F491_4F6C_DD1Du64;
        for pixel in image.pixels_mut() {
            state ^= state << 13;
            state ^= state >> 7;
            state ^= state << 17;
            *pixel = image::Rgb([state as u8, (state >> 8) as u8, (state >> 16) as u8]);
        }
        let dir = tmp("small");
        let file = write_small_capped(&image, &dir, "preview", SMALL_CAP)
            .expect("the small preview is written");
        assert!(file.ends_with("preview_小.jpg"));
        assert!(size_of(&file) <= SMALL_CAP);
        let _ = fs::remove_dir_all(&dir);
    }

    /// The whole way through, on a machine that has a browser to shoot with.
    #[test]
    fn a_page_is_shot_into_its_sections() {
        if browser().is_none() {
            return;
        }
        let dir = tmp("sections");
        let html = dir.join("page.html");
        fs::write(
            &html,
            "<!DOCTYPE html><html><head><meta charset=\"utf-8\"><style>\
             body{margin:0;background:#F3EEE3;font-family:sans-serif}\
             .wrap{width:1120px;margin:0 auto}.csec{padding:40px;margin:20px 0;background:#fff}\
             .ctitle{font-size:24px}</style></head><body><div class=\"wrap\">\
             <div class=\"topmeta\">head</div><div class=\"hero\">hero</div><div class=\"dash\">dash</div>\
             <section class=\"csec\"><span class=\"ctitle\">甲</span><p>content</p></section>\
             <section class=\"csec\"><span class=\"ctitle\">乙</span><p>content</p></section>\
             <div class=\"foot\">foot</div></div></body></html>",
        )
        .expect("the page is written");
        let done = write(
            &html,
            &dir.join("sections"),
            "preview",
            true,
            true,
            false,
            &dir,
        )
        .expect("the page is shot");
        assert_eq!(done.files.len(), 3);
        for file in &done.files {
            let image = image::open(file).expect("the picture reads");
            // The whole-page preview is rendered at PREVIEW_SCALE; sections at SCALE.
            let scale = if file.to_string_lossy().ends_with("preview.png") {
                PREVIEW_SCALE
            } else {
                SCALE
            };
            // Headless does not always give exactly the width it was asked for.
            assert!(
                (WIDTH * scale - 80..=WIDTH * scale + 80).contains(&image.width()),
                "{} is {} wide",
                file.display(),
                image.width()
            );
            assert!(image.height() > 0);
        }
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn a_page_without_sections_still_shoots_its_preview() {
        if browser().is_none() {
            return;
        }
        let dir = tmp("no-sections");
        let html = dir.join("page.html");
        fs::write(
            &html,
            "<!DOCTYPE html><html><head><meta charset=\"utf-8\"><style>\
             body{margin:0;background:#F3EEE3;font-family:sans-serif}\
             .wrap{width:1120px;margin:0 auto;padding:40px}\
             .band{height:60px;background:repeating-linear-gradient(90deg,#222 0 4px,#eee 4px 8px)}\
             </style></head><body><div class=\"wrap\"><div class=\"overview\">\
             <div class=\"band\"></div></div><div class=\"foot\">foot</div></div></body></html>",
        )
        .expect("the page is written");
        let done = write(
            &html,
            &dir.join("sections"),
            "preview",
            true,
            true,
            false,
            &dir,
        )
        .expect("the page without sections is shot");
        assert!(done.errors.is_empty(), "{:?}", done.errors);
        assert_eq!(done.files.len(), 1);
        assert!(done.files[0].ends_with("preview.png") || done.files[0].ends_with("preview.jpg"));
        let _ = fs::remove_dir_all(&dir);
    }

    /// A deterministic noise image, which compresses badly like a busy page.
    fn noise_image(w: u32, h: u32) -> RgbImage {
        let mut image = RgbImage::new(w, h);
        let mut state = 0x2545_F491_4F6C_DD1Du64;
        for pixel in image.pixels_mut() {
            state ^= state << 13;
            state ^= state >> 7;
            state ^= state << 17;
            *pixel = image::Rgb([state as u8, (state >> 8) as u8, (state >> 16) as u8]);
        }
        image
    }

    /// Reads a JPEG's frame dimensions out of its SOF marker, without decoding it.
    fn jpeg_size(path: &Path) -> (u32, u32) {
        let data = fs::read(path).expect("the JPEG reads");
        let mut at = 0;
        while at + 7 < data.len() {
            if data[at] == 0xFF
                && matches!(
                    data[at + 1],
                    0xC0..=0xC3 | 0xC5..=0xC7 | 0xC9..=0xCB | 0xCD..=0xCF
                )
            {
                let h = u32::from(u16::from_be_bytes([data[at + 5], data[at + 6]]));
                let w = u32::from(u16::from_be_bytes([data[at + 7], data[at + 8]]));
                return (w, h);
            }
            at += 1;
        }
        panic!("no JPEG frame header in {}", path.display());
    }

    /// A height over what a JPEG header holds is refused outright, never
    /// wrapped into a short strip that reports success.
    #[test]
    fn a_jpeg_over_its_header_limit_is_refused() {
        let image = RgbImage::from_pixel(200, JPEG_MAX_DIM + 10, image::Rgb([20, 40, 60]));
        assert!(encode_jpeg(&image, 90, SamplingFactor::R_4_4_4).is_err());
        let (w, h) = target_size(&image, image.width());
        assert!(h <= JPEG_MAX_DIM, "{h}");
        assert!(w < image.width());
        let dir = tmp("tall-jpeg");
        let out = dir.join("tall.jpg");
        write_under_cap(
            &image,
            &out,
            &[(image.width(), 92)],
            50_000_000,
            SamplingFactor::R_4_4_4,
        )
        .expect("the JPEG writes");
        let (enc_w, enc_h) = jpeg_size(&out);
        assert_eq!((enc_w, enc_h), (w, h));
        assert!(
            enc_h > JPEG_MAX_DIM - 1000,
            "the full height is kept: {enc_h}"
        );
        let _ = fs::remove_dir_all(&dir);
    }

    /// When the small copy cannot fit its cap, the big preview is still
    /// written, the failure is named, and no partial or oversized file stays.
    #[test]
    fn a_failed_small_preview_never_costs_the_preview() {
        let image = noise_image(900, 700);
        let dir = tmp("partial-overview");
        let (files, errors) = write_overview_products(&image, &dir, "stem", true, true, 1, 500_000);
        assert_eq!(files.len(), 1, "{files:?} {errors:?}");
        assert!(files[0].ends_with("stem.jpg"));
        assert_eq!(errors, vec!["全图小".to_owned()]);
        assert!(!dir.join("stem_小.jpg").exists());
        assert!(!dir.join("stem.png").exists());
        let _ = fs::remove_dir_all(&dir);
    }

    /// A ladder whose rungs are all over the cap shrinks further until one fits.
    #[test]
    fn the_small_ladder_shrinks_until_it_fits() {
        let image = noise_image(1400, 1400);
        let dir = tmp("shrinking-small");
        let cap = 300_000;
        let file = write_small_capped(&image, &dir, "stem", cap).expect("the small preview fits");
        assert!(file.exists());
        assert!(size_of(&file) <= cap, "{} bytes", size_of(&file));
        let (w, h) = jpeg_size(&file);
        assert!(w < image.width() && h < image.height(), "{w}x{h}");
        let _ = fs::remove_dir_all(&dir);
    }
}
