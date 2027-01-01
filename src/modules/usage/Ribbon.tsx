import { tip } from "../../core/Tooltip";
import { clock, timeOfDay } from "../../core/dates";
import { t } from "../../core/i18n";
import { groupColor, type Timeline } from "./types";
import "./ribbon.css";

const HOUR = 60 * 60 * 1000;

type RibbonProps = { day: string; timeline: Timeline; now?: number };

/** The day from morning to midnight, and longer if it was longer. */
export function Ribbon({ day, timeline, now }: RibbonProps) {
  const midnight = new Date(`${day}T00:00:00`).getTime();
  const hour = (time: number) => (time - midnight) / HOUR;
  const { first, last, stretches } = timeline;
  const even = (value: number, round: (value: number) => number) => round(value / 2) * 2;
  const from = Math.min(8, first === null ? 8 : even(hour(first), Math.floor));
  const to = Math.max(24, last === null ? 24 : even(hour(last), Math.ceil));
  const place = (time: number) => ((hour(time) - from) / (to - from)) * 100;
  const ticks = Array.from({ length: (to - from) / 2 + 1 }, (_, index) => from + index * 2);

  return (
    <div className="ribbon">
      <div
        className="band"
        role="img"
        aria-label={
          first === null || last === null
            ? t.usage.nothing
            : t.usage.used(timeOfDay(first), timeOfDay(last))
        }
      >
        {stretches.map(({ name, group, start, end }) => (
          <span
            key={start}
            style={{
              left: `${place(start)}%`,
              width: `calc(${place(end) - place(start)}% - 1px)`,
              background: groupColor(group),
              animationDelay: `${place(start) * 5}ms`,
            }}
            {...tip(name, t.usage.span(timeOfDay(start), timeOfDay(end)))}
          />
        ))}
        {now !== undefined && place(now) >= 0 && place(now) <= 100 && (
          <i className="now" style={{ left: `${place(now)}%` }} />
        )}
      </div>
      <div className="axis" aria-hidden="true">
        {ticks.map((tick) => (
          <span key={tick} style={{ left: `${((tick - from) / (to - from)) * 100}%` }}>
            {clock((tick > 24 ? tick - 24 : tick) * 60)}
          </span>
        ))}
      </div>
    </div>
  );
}
