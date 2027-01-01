import { useEffect, useState, type ReactNode } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import logo from "../logo.svg";
import { t } from "./i18n";
import "./title-bar.css";

const PATHS = {
  minimize: "M0 5.5h10",
  maximize: "M.5.5h9v9h-9Z",
  restore: "M.5 2.5h7v7h-7ZM2.5 2.5v-2h7v7h-2",
  close: "M.5.5l9 9M9.5.5l-9 9",
};

/** Takes the place of the grey bar of Windows. It can be dragged like one. */
export function TitleBar({ children }: { children?: ReactNode }) {
  const [name, setName] = useState("Orb");
  const [maximized, setMaximized] = useState(false);

  useEffect(() => {
    const window = getCurrentWindow();
    const check = () => void window.isMaximized().then(setMaximized);
    void window.title().then(setName);
    check();
    const unlisten = window.onResized(check);
    return () => void unlisten.then((stop) => stop());
  }, []);

  const button = (icon: keyof typeof PATHS, label: string, onClick: () => void) => (
    <button type="button" tabIndex={-1} className={icon} aria-label={label} onClick={onClick}>
      <svg aria-hidden="true" viewBox="0 0 10 10" width="10" height="10">
        <path d={PATHS[icon]} />
      </svg>
    </button>
  );

  return (
    <header className="title-bar" data-tauri-drag-region="deep">
      <div className="brand">
        <img src={logo} alt="" width="22" height="22" />
        <span>{name}</span>
      </div>
      {children}
      <div className="window-buttons">
        {button("minimize", t.window.minimize, () => void getCurrentWindow().minimize())}
        {button(
          maximized ? "restore" : "maximize",
          maximized ? t.window.restore : t.window.maximize,
          () => void getCurrentWindow().toggleMaximize(),
        )}
        {button("close", t.window.close, () => void getCurrentWindow().close())}
      </div>
    </header>
  );
}
