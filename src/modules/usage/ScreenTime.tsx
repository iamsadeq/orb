import { Empty } from "../../core/Empty";
import { tip } from "../../core/Tooltip";
import { useBackend } from "../../core/backend";
import { duration, weekdayName } from "../../core/dates";
import { t } from "../../core/i18n";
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
    <section className="screen-time" aria-label={t.usage.title}>
      <div className="section-head">
        <h2>{t.usage.title}</h2>
        <span
          tabIndex={0}
          {...tip(
            t.usage.sum(duration(usage.active), duration(usage.idle)),
            t.usage.activeMeans,
            t.usage.idleMeans,
            t.usage.notCounted,
          )}
        >
          <strong>{duration(usage.active)}</strong> {t.usage.soFar}
          {weekAgo !== null && `${t.comma}${compare(usage.active - weekAgo, day)}`}
        </span>
        <Legend groups={byGroup(usage.apps).map(({ group }) => group)} />
      </div>
      <Ribbon day={day} timeline={timeline} now={Date.now()} />
      {usage.apps.length === 0 ? (
        <Empty picture="apps" title={t.usage.startedTitle}>
          {t.usage.startedText}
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
  const weekday = weekdayName(day);
  if (Math.abs(difference) < 5) return t.usage.same(weekday);
  const amount = duration(Math.abs(difference));
  return difference > 0 ? t.usage.more(amount, weekday) : t.usage.less(amount, weekday);
}
