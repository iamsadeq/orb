import { Empty } from "../../core/Empty";
import { tip } from "../../core/Tooltip";
import { duration, useBackend } from "../../core/backend";
import { Apps, Legend } from "./Apps";
import { Ribbon } from "./Ribbon";
import { byGroup, type DayUsage, type Timeline } from "./types";
import "./screen-time.css";

/** Today's screen time so far. */
export function ScreenTime({ day }: { day: string }) {
  const options = { args: { day }, live: true };
  const { data: usage, error } = useBackend<DayUsage>("usage_day", options);
  const { data: timeline } = useBackend<Timeline>("usage_timeline", options);
  const { data: weekAgo } = useBackend<number | null>("usage_week_ago", { live: true });
  if (!usage || !timeline) return error ? <p role="alert">{error}</p> : null;

  return (
    <section className="screen-time" aria-label="Screen time">
      <div className="section-head">
        <h2>Screen time</h2>
        <span
          tabIndex={0}
          {...tip(
            `${duration(usage.active)} active, ${duration(usage.idle)} idle`,
            "Active: an app is in front and you use the keyboard or mouse, or it plays sound.",
            "Idle: nothing happened for 5 minutes or more.",
            "Locked and asleep are not counted.",
          )}
        >
          <strong>{duration(usage.active)}</strong> so far
          {weekAgo !== null && `, ${compare(usage.active - weekAgo, day)}`}
        </span>
        <Legend groups={byGroup(usage.apps).map(({ group }) => group)} />
      </div>
      <Ribbon day={day} timeline={timeline} now={Date.now()} />
      {usage.apps.length === 0 ? (
        <Empty picture="apps" title="Counting has started">
          Your apps show up here after the first full minute.
        </Empty>
      ) : (
        <Apps usage={usage} />
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}

/** At the same time of day, one week ago. */
function compare(difference: number, day: string) {
  const weekday = new Date(`${day}T00:00:00`).toLocaleDateString("en-US", { weekday: "long" });
  if (Math.abs(difference) < 5) return `about the same as last ${weekday}`;
  const word = difference > 0 ? "more" : "less";
  return `${duration(Math.abs(difference))} ${word} than last ${weekday}`;
}
