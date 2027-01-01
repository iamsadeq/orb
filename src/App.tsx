import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";

type AppStatus = {
  version: string;
  isDev: boolean;
  dataDir: string;
  migrationCount: number;
  autostart: boolean;
};

export function App() {
  const [status, setStatus] = useState<AppStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    invoke<AppStatus>("app_status").then(setStatus, (e) => setError(String(e)));
  }, []);

  return (
    <main className="status">
      <h1>Sinyal</h1>
      {error && <p role="alert">Durum okunamadı: {error}</p>}
      {status && (
        <>
          <p>Uygulama çalışıyor. Pencereyi kapatınca tepside çalışmaya devam eder.</p>
          <dl>
            <dt>Sürüm</dt>
            <dd>
              {status.version}
              {status.isDev && " (geliştirme)"}
            </dd>
            <dt>Veritabanı</dt>
            <dd>Hazır, {status.migrationCount} migration uygulandı</dd>
            <dt>Windows ile başlama</dt>
            <dd>{status.autostart ? "Açık" : "Kapalı"}</dd>
            <dt>Veri klasörü</dt>
            <dd className="path">{status.dataDir}</dd>
          </dl>
        </>
      )}
    </main>
  );
}
