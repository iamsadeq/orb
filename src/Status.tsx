import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import logo from "./logo.svg";

type AppStatus = {
  version: string;
  isDev: boolean;
  dataDir: string;
  migrationCount: number;
  autostart: boolean;
};

export function Status() {
  const [status, setStatus] = useState<AppStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    invoke<AppStatus>("app_status").then(setStatus, (e) => setError(String(e)));
  }, []);

  return (
    <main className="status">
      <header>
        <img src={logo} alt="" width="56" height="56" />
        <h1>Orb</h1>
      </header>
      {error && <p role="alert">Could not read the status: {error}</p>}
      {status && (
        <>
          <p>Orb is running. Close this window and it stays in the tray.</p>
          <dl>
            <dt>Version</dt>
            <dd>
              {status.version}
              {status.isDev && " (development)"}
            </dd>
            <dt>Database</dt>
            <dd>Ready, {status.migrationCount} migration{status.migrationCount === 1 ? "" : "s"} applied</dd>
            <dt>Start with Windows</dt>
            <dd>{status.autostart ? "On" : "Off"}</dd>
            <dt>Data folder</dt>
            <dd className="path">{status.dataDir}</dd>
          </dl>
        </>
      )}
    </main>
  );
}
