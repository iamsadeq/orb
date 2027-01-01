import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Icon } from "../../core/Icon";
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
  }, [done, all]);

  const save = async () => {
    try {
      const picture = await new Promise<Blob | null>((ready) => canvas.current!.toBlob(ready));
      if (!picture) throw new Error("The picture could not be made.");
      const bytes = new Uint8Array(await picture.arrayBuffer());
      setSaved(await invoke<string>("insights_save_image", bytes));
      setError(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  };

  return (
    <aside className="share-card" aria-label="Share your week">
      <canvas
        ref={canvas}
        width={WIDTH}
        height={HEIGHT}
        role="img"
        aria-label={`${done} of ${all} signals done this week. Made with Orb.`}
      />
      <button className="secondary button" onClick={() => void save()}>
        <Icon name="save" />
        Save as image
      </button>
      {saved && (
        <p role="status">
          Saved in your Pictures folder.{" "}
          <button className="text-button" onClick={() => void invoke("insights_show_image")}>
            Show
          </button>
        </p>
      )}
      {error && <p role="alert">{error}</p>}
    </aside>
  );
}
