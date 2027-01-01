//! Light or dark. Windows passes the choice on to the pages, which only ask
//! for the colours that are wanted ("prefers-color-scheme").

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager, window::Color};

use super::{db::Db, settings};

const KEY: &str = "theme";

#[derive(Serialize, Deserialize, Clone, Copy, Debug, Default, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum Theme {
    #[default]
    Dark,
    Light,
    /// Whatever Windows uses for its apps.
    System,
}

impl Theme {
    const ALL: [Self; 3] = [Self::Dark, Self::Light, Self::System];

    fn key(self) -> &'static str {
        match self {
            Self::Dark => "dark",
            Self::Light => "light",
            Self::System => "system",
        }
    }

    fn from_key(key: &str) -> Option<Self> {
        Self::ALL.into_iter().find(|theme| theme.key() == key)
    }

    /// Nothing means that a window follows Windows.
    pub fn of_window(self) -> Option<tauri::Theme> {
        match self {
            Self::Dark => Some(tauri::Theme::Dark),
            Self::Light => Some(tauri::Theme::Light),
            Self::System => None,
        }
    }
}

pub fn current(app: &AppHandle) -> Theme {
    app.state::<Db>()
        .with(|conn| settings::get(conn, KEY))
        .ok()
        .flatten()
        .and_then(|key| Theme::from_key(&key))
        .unwrap_or_default()
}

pub fn set(app: &AppHandle, theme: Theme) -> Result<(), String> {
    app.state::<Db>()
        .with(|conn| settings::set(conn, KEY, theme.key()))?;
    apply(app);
    Ok(())
}

/// Gives all open windows the saved theme.
pub fn apply(app: &AppHandle) {
    let theme = current(app).of_window();
    for window in app.webview_windows().values() {
        let _ = window.set_theme(theme);
    }
}

/// What is seen of a window before its page is drawn.
pub fn background(theme: tauri::Theme) -> Color {
    match theme {
        tauri::Theme::Light => Color(228, 228, 231, 255),
        _ => Color(0, 0, 0, 255),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_theme_is_read_back() {
        for theme in Theme::ALL {
            assert_eq!(Theme::from_key(theme.key()), Some(theme));
        }
        assert_eq!(Theme::from_key("blue"), None);
    }
}
