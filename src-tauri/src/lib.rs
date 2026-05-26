//! Apex Coach – Tauri backend entry point.
//!
//! Anti-cheat note: This binary never reads Apex Legends memory, never injects
//! into its process, and never hooks its graphics pipeline. It captures the
//! user's own monitor via OS-level APIs (same as OBS) and renders a normal
//! OS window over the game when Apex is in windowed/borderless mode.

mod capture;
mod overlay;

use tauri::Manager;
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

/// Capture the active monitor and return a JPEG payload (base64) along with
/// dimensions. The frontend feeds this directly into the Gemini Vision API.
#[tauri::command]
fn capture_screen(
    monitor_index: Option<usize>,
    quality: Option<u8>,
    max_width: Option<u32>,
) -> Result<capture::CaptureResult, String> {
    capture::capture_screen_jpeg(
        monitor_index,
        quality.unwrap_or(70),
        max_width.or(Some(1280)),
    )
    .map_err(|e| format!("{e:#}"))
}

#[tauri::command]
fn list_monitors() -> Result<Vec<capture::MonitorInfo>, String> {
    capture::list_monitors().map_err(|e| format!("{e:#}"))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    env_logger::Builder::from_env(env_logger::Env::default().default_filter_or("info")).init();

    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, shortcut, event| {
                    if event.state == ShortcutState::Pressed
                        && shortcut.matches(Modifiers::ALT, Code::F1)
                    {
                        if let Err(e) = overlay::toggle_overlay(app) {
                            log::error!("toggle_overlay error: {e:#}");
                        }
                    }
                })
                .build(),
        )
        .setup(|app| {
            // Create the overlay window up-front but keep it hidden until the
            // user starts a coaching session.
            if let Err(e) = overlay::create_overlay(app.handle()) {
                log::warn!("could not create overlay window at startup: {e:#}");
            }
            if let Some(win) = app.get_webview_window(overlay::OVERLAY_LABEL) {
                let _ = win.hide();
            }

            // Register the global hotkey to toggle the overlay (Alt+F1).
            let alt_f1 = Shortcut::new(Some(Modifiers::ALT), Code::F1);
            if let Err(e) = app.global_shortcut().register(alt_f1) {
                log::warn!("could not register Alt+F1 hotkey: {e:#}");
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            capture_screen,
            list_monitors,
            overlay::toggle_overlay_cmd,
            overlay::set_overlay_clickthrough,
            overlay::show_settings,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
