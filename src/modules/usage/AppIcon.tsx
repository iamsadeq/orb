import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";

/** Pixels on each side of what the backend sends. */
const SOURCE = 64;
const SHOWN = 26;

const icons = new Map<number, Promise<ImageBitmap | null>>();

function load(app: number) {
  const known = icons.get(app);
  if (known) return known;
  const size = Math.round(SHOWN * window.devicePixelRatio);
  const icon = invoke<ArrayBuffer>("usage_icon", { id: app })
    .then((pixels) => {
      if (pixels.byteLength === 0) return null;
      const image = new ImageData(new Uint8ClampedArray(pixels), SOURCE);
      return createImageBitmap(image, {
        resizeWidth: size,
        resizeHeight: size,
        resizeQuality: "high",
      });
    })
    .catch(() => null);
  icons.set(app, icon);
  return icon;
}

/** The program's own icon, or its first letter if it has none any more. */
export function AppIcon({ id, name }: { id: number | null; name: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [icon, setIcon] = useState<ImageBitmap | null>(null);

  useEffect(() => {
    let active = true;
    setIcon(null);
    if (id !== null) void load(id).then((loaded) => active && setIcon(loaded));
    return () => {
      active = false;
    };
  }, [id]);
  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!icon || !context) return;
    context.canvas.width = icon.width;
    context.canvas.height = icon.height;
    context.drawImage(icon, 0, 0);
  }, [icon]);

  if (icon) return <canvas className="app-icon" aria-hidden="true" ref={canvas} />;
  return (
    <span className="app-icon letter" aria-hidden="true">
      {id === null ? "…" : name.slice(0, 1).toUpperCase()}
    </span>
  );
}
