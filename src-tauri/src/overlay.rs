//! Overlay window helpers.
//!
//! The overlay is a normal OS window that floats above the game in
//! windowed/borderless mode. It uses standard window flags (always-on-top,
//! transparent, skip-taskbar) and never touches the Apex process. Same
//! mechanism Discord overlay uses outside of its DirectX hook path — fully
//! anti-cheat-safe.

use anyhow::{Context, Result};
use tauri::{AppHandle, Manager, WebviewUrl, WebviewWindowBuilder};

pub const OVERLAY_LABEL: &str = "overlay";
pub const SETTINGS_LABEL: &str = "main";

/// Toggle visibility of the overlay window. Creates it lazily if missing.
pub fn toggle_overlay(app: &AppHandle) -> Result<bool> {
    if let Some(win) = app.get_webview_window(OVERLAY_LABEL) {
        let visible = win.is_visible().unwrap_or(false);
        if visible {
            win.hide().context("hide overlay")?;
            Ok(false)
        } else {
            win.show().context("show overlay")?;
            win.set_always_on_top(true).ok();
            Ok(true)
        }
    } else {
        create_overlay(app)?;
        Ok(true)
    }
}

/// Create the transparent always-on-top overlay window.
pub fn create_overlay(app: &AppHandle) -> Result<()> {
    if app.get_webview_window(OVERLAY_LABEL).is_some() {
        return Ok(());
    }
    let win = WebviewWindowBuilder::new(app, OVERLAY_LABEL, WebviewUrl::App("index.html".into()))
        .title("Apex Coach Overlay")
        .inner_size(420.0, 240.0)
        .position(40.0, 40.0)
        .resizable(true)
        .decorations(false)
        .transparent(true)
        .always_on_top(true)
        .skip_taskbar(true)
        .focused(false)
        .shadow(false)
        .build()
        .context("failed to build overlay window")?;

    // Make the overlay click-through on platforms that support it.
    // (Users can disable this from Settings to interact with it.)
    let _ = win.set_ignore_cursor_events(true);
    Ok(())
}

/// Toggle whether the overlay receives mouse events.
#[tauri::command]
pub fn set_overlay_clickthrough(app: AppHandle, ignore: bool) -> Result<(), String> {
    let win = app
        .get_webview_window(OVERLAY_LABEL)
        .ok_or_else(|| "overlay window not found".to_string())?;
    win.set_ignore_cursor_events(ignore)
        .map_err(|e| e.to_string())
}

/// Show the main settings window (created in tauri.conf.json).
#[tauri::command]
pub fn show_settings(app: AppHandle) -> Result<(), String> {
    if let Some(win) = app.get_webview_window(SETTINGS_LABEL) {
        win.show().map_err(|e| e.to_string())?;
        win.set_focus().map_err(|e| e.to_string())?;
    }
    Ok(())
}

/// Programmatic toggle for the overlay (exposed as a tauri command).
#[tauri::command]
pub fn toggle_overlay_cmd(app: AppHandle) -> Result<bool, String> {
    toggle_overlay(&app).map_err(|e| e.to_string())
}
