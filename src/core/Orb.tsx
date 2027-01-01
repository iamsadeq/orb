import { useId } from "react";
import { t } from "./i18n";
import "./orb.css";

/** One for each signal, clockwise from the top right. Three make the logo. */
export function arcs(count: number) {
  const gap = Math.min(28, 200 / count);
  const size = 360 / count - gap;
  const point = (degrees: number) => {
    const angle = (degrees * Math.PI) / 180;
    return [Math.cos(angle), Math.sin(angle)].map((side) => (256 + 160 * side).toFixed(1)).join(" ");
  };
  return Array.from({ length: count }, (_, index) => {
    const start = (360 / count) * index + gap / 2 - 90;
    return `M${point(start)} A160 160 0 ${size > 180 ? 1 : 0} 1 ${point(start + size)}`;
  });
}

/** The logo, whose arcs light up as the signals are done. */
export function Orb({ done }: { done: boolean[] }) {
  const id = useId();
  const count = done.filter(Boolean).length;
  const all = done.length > 0 && count === done.length;
  return (
    <svg
      className={all ? "orb all" : "orb"}
      viewBox="62 62 388 388"
      role="img"
      aria-label={t.signals.progress(count, done.length)}
    >
      <defs>
        <linearGradient id={`${id}lit`} gradientUnits="userSpaceOnUse" x1="0" y1="90" x2="0" y2="420">
          <stop offset="0" className="from" />
          <stop offset="1" className="to" />
        </linearGradient>
        <linearGradient id={`${id}glass`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#55555d" />
          <stop offset="1" stopColor="#101012" />
        </linearGradient>
        <radialGradient id={`${id}shine`} cx=".34" cy=".22" r=".5">
          <stop offset="0" stopColor="#fff" stopOpacity=".6" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}edge`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".56" />
          <stop offset=".4" stopColor="#fff" stopOpacity=".1" />
          <stop offset="1" stopColor="#fff" stopOpacity=".28" />
        </linearGradient>
        <radialGradient id={`${id}glow`}>
          <stop offset=".3" className="halo" stopOpacity=".42" />
          <stop offset="1" className="halo" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle className="glow" cx="256" cy="256" r="194" fill={`url(#${id}glow)`} />
      <g className="arcs">
        {arcs(done.length).map((path, index) => (
          <g key={index}>
            <path className="arc" d={path} />
            <path
              className={done[index] ? "arc lit on" : "arc lit"}
              pathLength="1"
              stroke={`url(#${id}lit)`}
              d={path}
            />
          </g>
        ))}
      </g>
      <circle cx="256" cy="256" r="96" fill={`url(#${id}glass)`} />
      <circle cx="256" cy="256" r="96" fill={`url(#${id}shine)`} />
      <circle cx="256" cy="256" r="95" fill="none" stroke={`url(#${id}edge)`} strokeWidth="2" />
      <circle cx="256" cy="256" r="32" fill="#fff" />
    </svg>
  );
}
