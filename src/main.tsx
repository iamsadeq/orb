import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { getCurrentWindow } from "@tauri-apps/api/window";
import "@fontsource-variable/rethink-sans";
import "@fontsource-variable/jetbrains-mono";
import "./styles.css";
import { invoke } from "@tauri-apps/api/core";
import { Dashboard } from "./modules/dashboard/Dashboard";
import { Evening } from "./modules/day-end/Evening";
import { Morning } from "./modules/signals/Morning";
import { Widget } from "./modules/widget/Widget";

/** Every window loads the same page; its label says what to show. */
const SCREENS: Record<string, () => React.ReactNode> = {
  main: Dashboard,
  morning: Morning,
  evening: Evening,
  widget: Widget,
};
const Screen = SCREENS[getCurrentWindow().label] ?? Dashboard;

const report = (message: unknown) => void invoke("log_page_error", { message: String(message) });
window.addEventListener("error", (event) => report(event.message));
window.addEventListener("unhandledrejection", (event) => report(event.reason));

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Screen />
  </StrictMode>,
);
