import { useEffect, useLayoutEffect, useRef, useState } from "react";
import "./tooltip.css";

/** Put this on an element; its first line becomes the title. */
export function tip(title: string, ...details: string[]) {
  return { "data-tip": [title, ...details].join("\n") };
}

type Shown = { lines: string[]; x: number; top: number; bottom: number };

/** One for the whole window. Shows the `tip` of what the mouse or focus is on. */
export function Tooltip() {
  const [shown, setShown] = useState<Shown | null>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const show = (event: Event) => {
      const target = event.target instanceof Element ? event.target.closest("[data-tip]") : null;
      if (!target) return setShown(null);
      const { left, width, top, bottom } = target.getBoundingClientRect();
      const lines = target.getAttribute("data-tip")!.split("\n");
      setShown({ lines, x: left + width / 2, top, bottom });
    };
    const hide = () => setShown(null);
    document.addEventListener("mouseover", show);
    document.addEventListener("focusin", show);
    document.addEventListener("mouseleave", hide);
    document.addEventListener("scroll", hide, true);
    return () => {
      document.removeEventListener("mouseover", show);
      document.removeEventListener("focusin", show);
      document.removeEventListener("mouseleave", hide);
      document.removeEventListener("scroll", hide, true);
    };
  }, []);

  useLayoutEffect(() => {
    const element = box.current;
    if (!element || !shown) return;
    const { offsetWidth: width, offsetHeight: height } = element;
    const left = Math.min(Math.max(shown.x - width / 2, 8), window.innerWidth - width - 8);
    const above = shown.top - height - 8;
    element.style.left = `${left}px`;
    element.style.top = `${above > 50 ? above : shown.bottom + 8}px`;
  }, [shown]);

  if (!shown) return null;
  const [title, ...details] = shown.lines;
  return (
    <div className="tooltip" role="tooltip" ref={box}>
      <strong>{title}</strong>
      {details.map((line) => (
        <span key={line}>{line}</span>
      ))}
    </div>
  );
}
