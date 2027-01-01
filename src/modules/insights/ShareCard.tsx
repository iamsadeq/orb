import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Icon } from "../../core/Icon";
import { language, problem, t } from "../../core/i18n";
import { drawCard, HEIGHT, WIDTH } from "./draw";

type ShareCardProps = { done: number; all: number };

/** The week as a picture. It never names an app, and it is only saved here. */
export function ShareCard({ done, all }: ShareCardProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSaved(null);
    void drawCard(canvas.current!, done, all);
  }, [done, all, language]);

  const save = async () => {
    try {
      const picture = await new Promise<Blob | null>((ready) => canvas.current!.toBlob(ready));
      if (!picture) throw "picture_failed";
      const bytes = new Uint8Array(await picture.arrayBuffer());
      setSaved(await invoke<string>("insights_save_image", bytes));
      setError(null);
    } catch (reason) {
      setError(problem(reason));
    }
  };

  return (
    <aside className="share-card" aria-label={t.insights.share}>
      <canvas
        ref={canvas}
        width={WIDTH}
        height={HEIGHT}
        role="img"
        aria-label={t.insights.shareLabel(done, all)}
      />
      <button className="secondary button" onClick={() => void save()}>
        <Icon name="save" />
        {t.insights.saveImage}
      </button>
      {saved && (
        <p role="status">
          {t.insights.saved}{" "}
          <button className="text-button" onClick={() => void invoke("insights_show_image")}>
            {t.insights.show}
          </button>
        </p>
      )}
      {error && <p role="alert">{error}</p>}
    </aside>
  );
}
