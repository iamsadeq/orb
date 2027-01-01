/** One window of Orb in a frame of the web page. What Windows and the database
    do in the real app is done by the desk of the page around it. */
import { emit } from "@tauri-apps/api/event";
import { mockIPC, mockWindows } from "@tauri-apps/api/mocks";
import type { Desk, Label } from "./desk";
import "./narrow.css";

declare global {
  interface Window {
    orb?: Desk;
  }
}

const label = (new URLSearchParams(location.search).get("window") ?? "main") as Label;
const found = window.parent.orb;
if (!found) throw new Error("This page is only a part of iamsadeq.dev/orb.");
const desk: Desk = found;

// The day on the screen has its own time: it is evening when the day ends.
const RealDate = Date;
window.Date = class extends RealDate {
  constructor(...parts: []) {
    if (parts.length > 0) super(...parts);
    else super(desk.now());
  }
  static override now() {
    return desk.now();
  }
} as DateConstructor;

// The app asks Windows whether it is dark. Here the desk knows.
const darkness = new EventTarget() as EventTarget & { matches: boolean };
const askBrowser = window.matchMedia.bind(window);
window.matchMedia = (query) =>
  query === "(prefers-color-scheme: dark)"
    ? (darkness as unknown as MediaQueryList)
    : askBrowser(query);
const setTheme = () => {
  darkness.matches = desk.isDark();
  // An attribute and not a style: the build turns light-dark() into rules that
  // only see a color-scheme written in the style sheet (narrow.css).
  document.documentElement.dataset.theme = darkness.matches ? "dark" : "light";
  darkness.dispatchEvent(new Event("change"));
};
setTheme();

// A window that has just opened must not take the visitor away from the page.
const focus = HTMLElement.prototype.focus;
HTMLElement.prototype.focus = function (options) {
  if (document.hasFocus()) focus.call(this, { ...options, preventScroll: true });
};

mockWindows(label);
mockIPC((command, args) => desk.call(label, command, (args ?? {}) as never), {
  shouldMockEvents: true,
});
const leave = desk.join(label, (event, payload) => {
  if (event === "theme") setTheme();
  else void emit(event, payload);
});
window.addEventListener("pagehide", leave);

await import("../src/main");
