import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { getCurrentWindow } from "@tauri-apps/api/window";
import "@fontsource-variable/rethink-sans";
import "@fontsource-variable/jetbrains-mono";
import "./styles.css";
import { Status } from "./Status";
import { Evening } from "./modules/day-end/Evening";
import { Morning } from "./modules/signals/Morning";
import { Widget } from "./modules/widget/Widget";

/** Every window loads the same page; its label says what to show. */
const SCREENS: Record<string, () => React.ReactNode> = {
  main: Status,
  morning: Morning,
  evening: Evening,
  widget: Widget,
};
const Screen = SCREENS[getCurrentWindow().label] ?? Status;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Screen />
  </StrictMode>,
);
