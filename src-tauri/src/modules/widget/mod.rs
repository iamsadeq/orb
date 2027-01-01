//! The widget window: one window, three ways to sit on the screen.

mod host;
mod place;

use std::sync::{Mutex, MutexGuard, PoisonError};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager, State};

pub use host::{create, tick};

use crate::core::{db::Db, settings};

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum Mode {
    /// On the desktop, behind every window.
    Desktop,
    /// In front of every window.
    Top,
    /// A narrow strip on the right edge, in front of every window.
    Strip,
}

impl Mode {
    const ALL: [Self; 3] = [Self::Desktop, Self::Top, Self::Strip];

    fn key(self) -> &'static str {
        match self {
            Self::Desktop => "desktop",
            Self::Top => "top",
            Self::Strip => "strip",
        }
    }

    fn from_key(key: &str) -> Option<Self> {
        Self::ALL.into_iter().find(|mode| mode.key() == key)
    }

    fn position_key(self) -> String {
        format!("widget.position.{}", self.key())
    }
}

const MODE: &str = "widget.mode";
const COLLAPSED: &str = "widget.collapsed";

#[derive(Clone, Copy)]
struct Layout {
    mode: Mode,
    /// "On top" reduced to one line.
    collapsed: bool,
    /// Physical pixels: top-left of a card, a point on the strip's right edge.
    position: Option<(i32, i32)>,
    /// Size of the page's content in logical pixels, once it is known.
    size: Option<(f64, f64)>,
}

pub struct Widget(Mutex<Layout>);

impl Widget {
    pub fn load(db: &Db) -> Result<Self, String> {
        Ok(Self(Mutex::new(Layout::load(db)?)))
    }

    fn lock(&self) -> MutexGuard<'_, Layout> {
        self.0.lock().unwrap_or_else(PoisonError::into_inner)
    }

    fn layout(&self) -> Layout {
        *self.lock()
    }
}

impl Layout {
    fn load(db: &Db) -> Result<Self, String> {
        db.with(|conn| {
            let mode = settings::get(conn, MODE)?
                .and_then(|key| Mode::from_key(&key))
                .unwrap_or(Mode::Desktop);
            let position = settings::get(conn, &mode.position_key())?;
            Ok(Self {
                mode,
                collapsed: settings::get(conn, COLLAPSED)?.as_deref() == Some("on"),
                position: position.as_deref().and_then(parse_position),
                size: None,
            })
        })
    }
}

fn parse_position(text: &str) -> Option<(i32, i32)> {
    let (x, y) = text.split_once(',')?;
    Some((x.parse().ok()?, y.parse().ok()?))
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Config {
    mode: Mode,
    collapsed: bool,
    is_test: bool,
}

fn config(layout: Layout) -> Config {
    Config {
        mode: layout.mode,
        collapsed: layout.collapsed,
        is_test: cfg!(debug_assertions),
    }
}

pub fn mode(app: &AppHandle) -> Mode {
    app.state::<Widget>().layout().mode
}

pub fn set_mode(app: &AppHandle, mode: Mode) {
    let position = app
        .state::<Db>()
        .with(|conn| {
            settings::set(conn, MODE, mode.key())?;
            settings::get(conn, &mode.position_key())
        })
        .ok()
        .flatten();
    let widget = app.state::<Widget>();
    {
        let mut layout = widget.lock();
        layout.mode = mode;
        layout.position = position.as_deref().and_then(parse_position);
    }
    // The page redraws and reports its new size, which places the window.
    let _ = app.emit("widget-config", config(widget.layout()));
    host::apply(app);
}

/// Reads the settings again after they were replaced.
pub fn reload(app: &AppHandle) -> Result<(), String> {
    let fresh = Layout::load(&app.state::<Db>())?;
    let widget = app.state::<Widget>();
    {
        let mut layout = widget.lock();
        let size = layout.size;
        *layout = Layout { size, ..fresh };
    }
    let _ = app.emit("widget-config", config(widget.layout()));
    host::apply(app);
    Ok(())
}

/// Called after the user has dragged the widget.
fn save_position(app: &AppHandle, position: (i32, i32)) {
    let widget = app.state::<Widget>();
    widget.lock().position = Some(position);
    let key = widget.layout().mode.position_key();
    let _ = app
        .state::<Db>()
        .with(|conn| settings::set(conn, &key, &format!("{},{}", position.0, position.1)));
}

#[tauri::command]
pub fn widget_config(widget: State<'_, Widget>) -> Config {
    config(widget.layout())
}

#[tauri::command]
pub fn widget_set_collapsed(
    app: AppHandle,
    db: State<'_, Db>,
    widget: State<'_, Widget>,
    collapsed: bool,
) -> Result<(), String> {
    db.with(|conn| settings::set(conn, COLLAPSED, if collapsed { "on" } else { "off" }))?;
    widget.lock().collapsed = collapsed;
    app.emit("widget-config", config(widget.layout()))
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn widget_resize(app: AppHandle, widget: State<'_, Widget>, width: f64, height: f64) {
    if width > 0.0 && height > 0.0 {
        widget.lock().size = Some((width, height));
        host::apply(&app);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn saved_positions_are_read_back() {
        assert_eq!(parse_position("1520,-40"), Some((1520, -40)));
        assert_eq!(parse_position("1520"), None);
        assert_eq!(parse_position("a,b"), None);
    }
}
