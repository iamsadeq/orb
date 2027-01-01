import { useState } from "react";
import { dayName, duration, shortDay, useBackend } from "../../core/backend";
import type { DayUsage } from "./types";
import "./screen-time.css";

const SHORT_LIST = 6;
const MEANING =
  "Active: an app is in front and you use the keyboard or mouse, or it plays sound. " +
  "Idle: nothing happened for 5 minutes or more. Locked and asleep are not counted.";

export function ScreenTime() {
  const { data: week, error } = useBackend<{ day: string; active: number }[]>("usage_week", {
    live: true,
  });
  const [chosen, setChosen] = useState<string | null>(null);
  if (!week) return error ? <p role="alert">{error}</p> : null;

  const today = week.at(-1)!.day;
  const day = week.some((total) => total.day === chosen) ? chosen! : today;
  const longest = Math.max(...week.map((total) => total.active), 1);
  const used = week.filter((total) => total.active > 0);
  const average = used.reduce((sum, total) => sum + total.active, 0) / (used.length || 1);

  return (
    <div className="screen-time">
      <Day key={day} day={day} isToday={day === today} />
      <div className="week">
        <div className="bars">
          {week.map((total) => (
            <button
              key={total.day}
              aria-pressed={total.day === day}
              aria-label={`${dayName(total.day)}: ${duration(total.active)}`}
              onClick={() => setChosen(total.day)}
            >
              <span className="value">{total.active > 0 && clock(total.active)}</span>
              <span className="bar" style={{ height: `${(total.active / longest) * 100}%` }} />
            </button>
          ))}
        </div>
        <div className="labels" aria-hidden="true">
          {week.map((total) => (
            <span key={total.day} className={total.day === day ? "now" : undefined}>
              {total.day === today ? "Today" : shortDay(total.day)}
            </span>
          ))}
        </div>
        {used.length > 1 && (
          <p className="hint">
            Average of the {used.length} days with use: {duration(Math.round(average))}
          </p>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

function Day({ day, isToday }: { day: string; isToday: boolean }) {
  const { data: usage, error } = useBackend<DayUsage>("usage_day", {
    args: { day },
    live: true,
  });
  const [all, setAll] = useState(false);
  const apps = usage?.apps ?? [];
  const longest = Math.max(...apps.map((app) => app.minutes), 1);

  return (
    <div className="day">
      <div className="section-head">
        <h2>{isToday ? "Screen time" : dayName(day)}</h2>
        {usage && (
          <span title={MEANING} className="totals">
            <strong>{duration(usage.active)}</strong> active, {duration(usage.idle)} idle
          </span>
        )}
      </div>
      {usage && apps.length === 0 && (
        <p className="hint">{isToday ? "Counting starts with the first full minute." : "Nothing was recorded on this day."}</p>
      )}
      <ul>
        {(all ? apps : apps.slice(0, SHORT_LIST)).map(({ name, minutes }) => (
          <li key={name}>
            <span className="name">{name}</span>
            <span>{duration(minutes)}</span>
            <span className="track">
              <span style={{ width: `${(minutes / longest) * 100}%` }} />
            </span>
          </li>
        ))}
      </ul>
      {apps.length > SHORT_LIST && (
        <button className="text-button" onClick={() => setAll(!all)}>
          {all ? "Show fewer" : `Show all ${apps.length}`}
        </button>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

/** 335 becomes "5:35". */
function clock(minutes: number) {
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;
}
