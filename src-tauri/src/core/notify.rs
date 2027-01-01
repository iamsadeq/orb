//! Messages of Windows, with Orb's name and icon. Each one stays on the screen
//! until the user answers it.

use std::fs;

use tauri::{AppHandle, Manager};
use windows::{
    Data::Xml::Dom::XmlDocument,
    Foundation::TypedEventHandler,
    UI::Notifications::{
        NotificationSetting, ToastActivatedEventArgs, ToastNotification, ToastNotificationManager,
        ToastNotifier,
    },
    core::{HSTRING, IInspectable, Interface, Ref, w},
};

use super::registry;

const ICON: &[u8] = include_bytes!("../../icons/128x128.png");

/// What Windows answers when the message itself is clicked. It also reports the
/// button, although that one only closes the message.
const CLICKED: &str = "clicked";

pub struct Message<'a> {
    pub title: &'a str,
    pub text: &'a str,
    /// On the button that closes it.
    pub answer: &'a str,
    pub silent: bool,
}

pub fn show(
    app: &AppHandle,
    message: &Message<'_>,
    on_click: impl Fn() + Send + 'static,
) -> Result<(), String> {
    introduce(app)?;
    send(app, message, on_click).map_err(|e| e.message())
}

/// Windows shows nothing from a program that it has no name for. The installer
/// uses the same identifier for the entry in the Start menu.
fn introduce(app: &AppHandle) -> Result<(), String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    let icon = dir.join("icon.png");
    fs::write(&icon, ICON).map_err(|e| e.to_string())?;
    let key = HSTRING::from(format!(
        r"Software\Classes\AppUserModelId\{}",
        app.config().identifier
    ));
    registry::write_text(&key, w!("DisplayName"), &app.package_info().name)
        .and_then(|()| registry::write_text(&key, w!("IconUri"), &icon.to_string_lossy()))
        .map_err(|e| e.message())
}

fn send(
    app: &AppHandle,
    message: &Message<'_>,
    on_click: impl Fn() + Send + 'static,
) -> windows::core::Result<()> {
    let document = XmlDocument::new()?;
    document.LoadXml(&HSTRING::from(xml(message)))?;
    let toast = ToastNotification::CreateToastNotification(&document)?;
    toast.Activated(&TypedEventHandler::new(
        move |_, details: Ref<'_, IInspectable>| {
            let details: ToastActivatedEventArgs = details.ok()?.cast()?;
            if details.Arguments()? == CLICKED {
                on_click();
            }
            Ok(())
        },
    ))?;
    notifier(app)?.Show(&toast)
}

fn notifier(app: &AppHandle) -> windows::core::Result<ToastNotifier> {
    let id = HSTRING::from(app.config().identifier.as_str());
    ToastNotificationManager::CreateToastNotifierWithId(&id)
}

/// Whether the user, or whoever manages the computer, has turned them off in
/// Windows. Before the first one it may not know Orb yet.
pub fn is_blocked(app: &AppHandle) -> bool {
    let setting = notifier(app).and_then(|notifier| notifier.Setting());
    setting.is_ok_and(|setting| setting != NotificationSetting::Enabled)
}

/// Only a "reminder" stays, and only if it has a button.
fn xml(message: &Message<'_>) -> String {
    let [title, text, answer] = [message.title, message.text, message.answer].map(escape);
    let silent = message.silent;
    format!(
        r#"<toast scenario="reminder" launch="{CLICKED}">
             <visual><binding template="ToastGeneric">
               <text>{title}</text><text>{text}</text>
             </binding></visual>
             <actions>
               <action activationType="system" arguments="dismiss" content="{answer}"/>
             </actions>
             <audio silent="{silent}"/>
           </toast>"#
    )
}

fn escape(text: &str) -> String {
    let mut escaped = String::with_capacity(text.len());
    for letter in text.chars().filter(|letter| !letter.is_control()) {
        match letter {
            '&' => escaped.push_str("&amp;"),
            '<' => escaped.push_str("&lt;"),
            '>' => escaped.push_str("&gt;"),
            '"' => escaped.push_str("&quot;"),
            _ => escaped.push(letter),
        }
    }
    escaped
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn any_text_makes_a_message_that_windows_can_read() {
        let message = Message {
            title: "Tom & \"Jerry\" </text> <3\u{b}",
            text: "۱۴:۰۰",
            answer: "باشه",
            silent: true,
        };
        let document = XmlDocument::new().unwrap();
        document.LoadXml(&HSTRING::from(xml(&message))).unwrap();
        let texts = document
            .GetElementsByTagName(&HSTRING::from("text"))
            .unwrap();
        let inner = |index| texts.Item(index).unwrap().InnerText().unwrap();
        assert_eq!(inner(0), "Tom & \"Jerry\" </text> <3");
        assert_eq!(inner(1), "۱۴:۰۰");
    }
}
