use serde::Serialize;
use tauri::{
    AppHandle, Emitter, Manager, PhysicalPosition, WebviewUrl, WebviewWindow, WebviewWindowBuilder,
};

pub const LABEL: &str = "obelisk-launcher";
const WIDTH: f64 = 202.0;
const HEIGHT: f64 = 173.0;
static LAUNCHER_LOCK: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());

fn launcher(app: &AppHandle) -> Result<WebviewWindow, String> {
    app.get_webview_window(LABEL)
        .ok_or_else(|| "The Obelisk launcher is not open.".into())
}

fn main_window(app: &AppHandle) -> Result<WebviewWindow, String> {
    app.get_webview_window("main")
        .ok_or_else(|| "The Athena workspace is not open.".into())
}

fn require_window(window: &WebviewWindow, label: &str) -> Result<(), String> {
    if window.label() == label {
        Ok(())
    } else {
        Err("This action is available only in its Obelisk window.".into())
    }
}

#[tauri::command]
pub async fn show_obelisk_launcher(app: AppHandle, window: WebviewWindow) -> Result<(), String> {
    require_window(&window, "main")?;
    // On Windows the secondary WebView must be constructed off the UI thread.
    let _guard = LAUNCHER_LOCK.lock().await;
    let miniature = match app.get_webview_window(LABEL) {
        Some(miniature) => miniature,
        None => {
            let miniature = WebviewWindowBuilder::new(
                &app,
                LABEL,
                WebviewUrl::App("obelisk-launcher.html".into()),
            )
            .title("Athena Obelisk")
            .inner_size(WIDTH, HEIGHT)
            .decorations(false)
            .transparent(true)
            .resizable(false)
            .always_on_top(true)
            .skip_taskbar(true)
            .visible(false)
            .build()
            .map_err(|error| error.to_string())?;
            let monitor = window
                .current_monitor()
                .ok()
                .flatten()
                .or_else(|| window.primary_monitor().ok().flatten());
            if let Some(monitor) = monitor {
                let area = monitor.work_area();
                let scale = monitor.scale_factor();
                let inset = (16.0 * scale).round();
                let x = area.position.x as f64
                    + (area.size.width as f64 - WIDTH * scale - inset).max(0.0);
                let y = area.position.y as f64
                    + (area.size.height as f64 - HEIGHT * scale - inset).max(0.0);
                miniature
                    .set_position(PhysicalPosition::new(x.round() as i32, y.round() as i32))
                    .map_err(|error| error.to_string())?;
            }
            miniature
        }
    };
    miniature.show().map_err(|error| error.to_string())?;
    if let Err(error) = window.minimize() {
        let _ = miniature.hide();
        return Err(error.to_string());
    }
    miniature.set_focus().map_err(|error| error.to_string())
}

#[tauri::command]
pub fn hide_obelisk_launcher(app: AppHandle, window: WebviewWindow) -> Result<(), String> {
    if window.label() != "main" && window.label() != LABEL {
        return Err("This action is available only in Athena.".into());
    }
    if let Some(miniature) = app.get_webview_window(LABEL) {
        miniature.hide().map_err(|error| error.to_string())?;
    }
    if window.label() == LABEL {
        let main = main_window(&app)?;
        main.unminimize().map_err(|error| error.to_string())?;
        main.set_focus().map_err(|error| error.to_string())?;
    }
    Ok(())
}

#[tauri::command]
pub fn open_obelisk_workspace(app: AppHandle, window: WebviewWindow) -> Result<(), String> {
    require_window(&window, LABEL)?;
    let main = main_window(&app)?;
    main.unminimize().map_err(|error| error.to_string())?;
    main.show().map_err(|error| error.to_string())?;
    window.hide().map_err(|error| error.to_string())?;
    main.set_focus().map_err(|error| error.to_string())?;
    main.emit("obelisk-launcher-open", ())
        .map_err(|error| error.to_string())
}

#[derive(Serialize)]
pub struct LauncherGeometry {
    position: Point,
    cursor: Point,
    size: Size,
    #[serde(rename = "workArea")]
    work_area: Area,
    scale: f64,
}

#[derive(Serialize)]
struct Point {
    x: f64,
    y: f64,
}

#[derive(Serialize)]
struct Size {
    width: u32,
    height: u32,
}

#[derive(Serialize)]
struct Area {
    x: i32,
    y: i32,
    width: u32,
    height: u32,
}

#[tauri::command]
pub fn obelisk_launcher_geometry(
    app: AppHandle,
    window: WebviewWindow,
    follow_cursor: bool,
) -> Result<LauncherGeometry, String> {
    require_window(&window, LABEL)?;
    let cursor = app.cursor_position().map_err(|error| error.to_string())?;
    let position = window.outer_position().map_err(|error| error.to_string())?;
    let monitor = if follow_cursor {
        app.monitor_from_point(cursor.x, cursor.y).ok().flatten()
    } else {
        None
    }
    .or_else(|| window.current_monitor().ok().flatten())
    .or_else(|| window.primary_monitor().ok().flatten())
    .ok_or("No monitor is available.")?;
    let area = monitor.work_area();
    let scale = monitor.scale_factor();
    let window_scale = window.scale_factor().map_err(|error| error.to_string())?;
    let size = window.outer_size().map_err(|error| error.to_string())?;
    let ratio = scale / window_scale;
    Ok(LauncherGeometry {
        position: Point {
            x: position.x.into(),
            y: position.y.into(),
        },
        cursor: Point {
            x: cursor.x,
            y: cursor.y,
        },
        size: Size {
            width: (size.width as f64 * ratio).round() as u32,
            height: (size.height as f64 * ratio).round() as u32,
        },
        work_area: Area {
            x: area.position.x,
            y: area.position.y,
            width: area.size.width,
            height: area.size.height,
        },
        scale,
    })
}

#[tauri::command]
pub fn position_obelisk_launcher(
    app: AppHandle,
    window: WebviewWindow,
    x: i32,
    y: i32,
    follow_cursor: bool,
) -> Result<(), String> {
    require_window(&window, LABEL)?;
    let geometry = obelisk_launcher_geometry(app, launcher(window.app_handle())?, follow_cursor)?;
    let area = geometry.work_area;
    let max_x = area
        .x
        .saturating_add(area.width.saturating_sub(geometry.size.width) as i32);
    let max_y = area
        .y
        .saturating_add(area.height.saturating_sub(geometry.size.height) as i32);
    window
        .set_position(PhysicalPosition::new(
            x.clamp(area.x, max_x),
            y.clamp(area.y, max_y),
        ))
        .map_err(|error| error.to_string())
}
