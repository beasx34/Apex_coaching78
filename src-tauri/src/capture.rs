//! Screen capture for the Apex Coach.
//!
//! IMPORTANT: This module captures pixels from the user's own monitor using
//! standard OS-level APIs (via the `xcap` crate). It does NOT read game
//! memory, hook into the Apex Legends process, nor interact with the game
//! window in any way. This is the same mechanism used by OBS, Discord screen
//! share, etc., and is fully compatible with Easy Anti-Cheat.

use anyhow::{anyhow, Context, Result};
use base64::{engine::general_purpose::STANDARD as B64, Engine as _};
use image::{codecs::jpeg::JpegEncoder, ColorType, ImageEncoder};
use serde::Serialize;
use xcap::Monitor;

#[derive(Debug, Serialize)]
pub struct CaptureResult {
    /// Base64-encoded JPEG bytes (no data URI prefix).
    pub jpeg_b64: String,
    pub width: u32,
    pub height: u32,
    /// Index of the monitor that was captured.
    pub monitor_index: usize,
}

/// Pick the primary monitor or the monitor at `monitor_index` if specified.
fn pick_monitor(monitor_index: Option<usize>) -> Result<(usize, Monitor)> {
    let monitors = Monitor::all().context("failed to enumerate monitors")?;
    if monitors.is_empty() {
        return Err(anyhow!("no monitors detected"));
    }
    if let Some(idx) = monitor_index {
        let mon = monitors
            .into_iter()
            .nth(idx)
            .ok_or_else(|| anyhow!("monitor index {idx} out of range"))?;
        return Ok((idx, mon));
    }
    // Default: primary monitor (or first if no primary flag matches).
    for (i, m) in monitors.iter().enumerate() {
        if m.is_primary() {
            return Ok((i, m.clone()));
        }
    }
    Ok((0, monitors.into_iter().next().unwrap()))
}

/// Capture the chosen monitor and return a JPEG (base64) suitable for sending
/// to a vision model. JPEG keeps the payload small (Gemini accepts ~20 MB
/// inline images but we target <300 KB to keep latency low).
///
/// `quality` is the JPEG quality (1-100). `max_width` will downscale if the
/// captured frame is wider, preserving aspect ratio.
pub fn capture_screen_jpeg(
    monitor_index: Option<usize>,
    quality: u8,
    max_width: Option<u32>,
) -> Result<CaptureResult> {
    let (idx, monitor) = pick_monitor(monitor_index)?;
    let raw = monitor.capture_image().context("monitor capture failed")?;

    let mut img = image::DynamicImage::ImageRgba8(
        image::RgbaImage::from_raw(raw.width(), raw.height(), raw.into_raw())
            .ok_or_else(|| anyhow!("could not build RgbaImage from raw buffer"))?,
    );

    if let Some(max_w) = max_width {
        if img.width() > max_w {
            let scale = max_w as f32 / img.width() as f32;
            let new_h = (img.height() as f32 * scale).round() as u32;
            img = img.resize(max_w, new_h, image::imageops::FilterType::Triangle);
        }
    }

    // Drop alpha for JPEG.
    let rgb = img.to_rgb8();
    let (w, h) = (rgb.width(), rgb.height());
    let mut buf = Vec::with_capacity(64 * 1024);
    let encoder = JpegEncoder::new_with_quality(&mut buf, quality.clamp(40, 95));
    encoder
        .write_image(rgb.as_raw(), w, h, ColorType::Rgb8.into())
        .context("jpeg encode failed")?;

    Ok(CaptureResult {
        jpeg_b64: B64.encode(&buf),
        width: w,
        height: h,
        monitor_index: idx,
    })
}

#[derive(Debug, Serialize)]
pub struct MonitorInfo {
    pub index: usize,
    pub name: String,
    pub width: u32,
    pub height: u32,
    pub is_primary: bool,
}

pub fn list_monitors() -> Result<Vec<MonitorInfo>> {
    let monitors = Monitor::all().context("failed to enumerate monitors")?;
    Ok(monitors
        .into_iter()
        .enumerate()
        .map(|(i, m)| MonitorInfo {
            index: i,
            name: m.name().to_string(),
            width: m.width(),
            height: m.height(),
            is_primary: m.is_primary(),
        })
        .collect())
}
