//! What kind of work an app is for. The user decides; until then the name of
//! the program gives a first guess.

use std::str::FromStr;

use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize, Debug, Clone, Copy, PartialEq, Eq, Hash)]
#[serde(rename_all = "lowercase")]
pub enum Group {
    Create,
    Code,
    Browse,
    Chat,
    Other,
}

const CREATE: &[&str] = &[
    "ableton live",
    "adobe audition",
    "adobe premiere pro",
    "affinity",
    "afterfx",
    "audacity",
    "audition",
    "blender",
    "canva",
    "capcut",
    "excel",
    "figma",
    "fl64",
    "gimp",
    "illustrator",
    "indesign",
    "inkscape",
    "krita",
    "lightroom",
    "mspaint",
    "notion",
    "obs64",
    "obsidian",
    "onenote",
    "photoshop",
    "powerpnt",
    "resolve",
    "unity",
    "unrealeditor",
    "winword",
];
const CODE: &[&str] = &[
    "claude",
    "cmd",
    "code",
    "cursor",
    "devenv",
    "docker desktop",
    "githubdesktop",
    "goland64",
    "idea64",
    "notepad++",
    "postman",
    "powershell",
    "pwsh",
    "pycharm64",
    "rider64",
    "studio64",
    "sublime_text",
    "webstorm64",
    "windowsterminal",
    "windsurf",
    "zed",
];
const BROWSE: &[&str] = &[
    "arc", "brave", "chrome", "firefox", "msedge", "opera", "vivaldi", "zen",
];
const CHAT: &[&str] = &[
    "discord",
    "messenger",
    "ms-teams",
    "olk",
    "outlook",
    "signal",
    "skype",
    "slack",
    "teams",
    "telegram",
    "thunderbird",
    "whatsapp",
    "whatsapp.root",
    "zoom",
];

impl Group {
    pub fn key(self) -> &'static str {
        match self {
            Self::Create => "create",
            Self::Code => "code",
            Self::Browse => "browse",
            Self::Chat => "chat",
            Self::Other => "other",
        }
    }

    pub fn guess(path: &str) -> Self {
        let file = path.rsplit('\\').next().unwrap_or(path).to_lowercase();
        let program = file.strip_suffix(".exe").unwrap_or(&file);
        let is_in = |names: &[&str]| names.contains(&program);
        if is_in(CREATE) {
            Self::Create
        } else if is_in(CODE) {
            Self::Code
        } else if is_in(BROWSE) {
            Self::Browse
        } else if is_in(CHAT) {
            Self::Chat
        } else {
            Self::Other
        }
    }
}

impl FromStr for Group {
    type Err = ();

    fn from_str(key: &str) -> Result<Self, ()> {
        [
            Self::Create,
            Self::Code,
            Self::Browse,
            Self::Chat,
            Self::Other,
        ]
        .into_iter()
        .find(|group| group.key() == key)
        .ok_or(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn known_programs_get_a_first_group() {
        let guess = |path| Group::guess(path);
        assert_eq!(guess(r"C:\Program Files\Google\Chrome.exe"), Group::Browse);
        assert_eq!(guess(r"C:\x\Telegram.exe"), Group::Chat);
        assert_eq!(guess(r"C:\x\Resolve.exe"), Group::Create);
        assert_eq!(guess(r"C:\Windows\explorer.exe"), Group::Other);
        assert_eq!(guess(""), Group::Other);
    }
}
