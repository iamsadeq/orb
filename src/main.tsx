import { StrictMode, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { getCurrentWindow } from "@tauri-apps/api/window";
import "@fontsource-variable/rethink-sans";
import "@fontsource-variable/jetbrains-mono";
import "./styles.css";
import { invoke } from "@tauri-apps/api/core";
import { useBackend } from "./core/backend";
import { setCalendar, type CalendarOptions } from "./core/dates";
import { speak } from "./core/i18n";
import { setSounds } from "./core/sound";
import { Dashboard } from "./modules/dashboard/Dashboard";
import { Evening } from "./modules/day-end/Evening";
import { FocusWidget } from "./modules/focus/FocusWidget";
import { Welcome } from "./modules/profile/Welcome";
import { ProfileContext, type Profile } from "./modules/profile/profile";
import { Morning } from "./modules/signals/Morning";
import { Widget } from "./modules/widget/Widget";

/** Every window loads the same page; its label says what to show. */
const SCREENS: Record<string, () => React.ReactNode> = {
  main: Dashboard,
  morning: Morning,
  evening: Evening,
  widget: Widget,
  focus: FocusWidget,
};
const label = getCurrentWindow().label;
const Screen = SCREENS[label] ?? Dashboard;
/** These ask for the name first, if nobody has yet. */
const WELCOMES = ["main", "morning"].includes(label);

function Root() {
  const { data: profile, error } = useBackend<Profile>("profile");
  const { data: options, error: optionsError } = useBackend<CalendarOptions>("calendar_options");
  const sounds = profile?.sounds ?? false;
  useEffect(() => setSounds(sounds), [sounds]);
  if (!profile || !options) {
    const problem = error ?? optionsError;
    return problem ? <p role="alert">{problem}</p> : null;
  }

  // Everything below is drawn again with them, as nothing in between is kept.
  speak(profile.language);
  setCalendar(options);
  return (
    <ProfileContext value={profile}>
      {WELCOMES && profile.name === null ? <Welcome /> : <Screen />}
    </ProfileContext>
  );
}

const report = (message: unknown) => void invoke("log_page_error", { message: String(message) });
window.addEventListener("error", (event) => report(event.message));
window.addEventListener("unhandledrejection", (event) => report(event.reason));

// "Reload" and "Save as" make no sense here. Text fields keep their menu.
window.addEventListener("contextmenu", (event) => {
  if (!(event.target instanceof HTMLInputElement)) event.preventDefault();
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
);
