import { useState } from "react";
import { Empty } from "../../core/Empty";
import { Check } from "../../core/Check";
import { IconButton } from "../../core/Icon";
import { PageHead } from "../../core/PageHead";
import { useBackend } from "../../core/backend";
import { addDays, dayName, duration, timeOfDay } from "../../core/dates";
import { t } from "../../core/i18n";
import type { Signal } from "../signals/types";
import { Apps, Legend } from "../usage/Apps";
import { Ribbon } from "../usage/Ribbon";
import { byGroup, type DayUsage, type Timeline } from "../usage/types";
import "./history.css";

type HistoryProps = { today: string; start: string | null };

/** Any past day: when, what, and which signals. Opens with yesterday. */
export function History({ today, start }: HistoryProps) {
  const [chosen, setDay] = useState(start ?? addDays(today, -1));
  const { data: first } = useBackend<string | null>("usage_first_day");
  const day = chosen > today ? today : chosen;
  const options = { args: { day }, live: day === today };
  const { data: usage, error } = useBackend<DayUsage>("usage_day", options);
  const { data: timeline } = useBackend<Timeline>("usage_timeline", options);
  const { data: signals } = useBackend<Signal[]>("signals_day", { args: { day } });
  if (!usage || !timeline || !signals) return error ? <p role="alert">{error}</p> : null;

  const { first: from, last: to } = timeline;
  const wasUsed = from !== null && to !== null;
  return (
    <div>
      <PageHead
        title={dayName(day)}
        detail={
          wasUsed
            ? t.history.detail(
                duration(usage.active),
                timeOfDay(from),
                timeOfDay(to),
                duration(usage.idle),
              )
            : t.history.noTime
        }
      >
        <div className="day-buttons">
          <IconButton
            icon="left"
            label={t.history.before}
            disabled={day <= (first ?? today)}
            onClick={() => setDay(addDays(day, -1))}
          />
          <IconButton
            icon="right"
            label={t.history.after}
            disabled={day >= today}
            onClick={() => setDay(addDays(day, 1))}
          />
        </div>
      </PageHead>
      {wasUsed && (
        <section className="history-day" aria-label={t.history.theDay}>
          <div className="section-head">
            <h2>{t.history.theDay}</h2>
            <Legend groups={byGroup(usage.apps).map(({ group }) => group)} />
          </div>
          <Ribbon day={day} timeline={timeline} now={day === today ? Date.now() : undefined} />
        </section>
      )}
      {usage.apps.length > 0 ? (
        <Apps usage={usage}>
          <Signals signals={signals} />
        </Apps>
      ) : signals.length > 0 ? (
        <Signals signals={signals} />
      ) : (
        <Empty picture="history" title={t.history.emptyTitle}>
          {t.history.emptyText}
        </Empty>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

function Signals({ signals }: { signals: Signal[] }) {
  return (
    <section className="history-signals" aria-label={t.signals.title}>
      <h2>{t.signals.title}</h2>
      {signals.length === 0 && <p className="hint">{t.history.noSignals}</p>}
      <ul>
        {signals.map(({ id, text, done }) => (
          <li key={id}>
            <Check done={done} />
            <bdi>{text}</bdi>
            {!done && <span className="open">{t.notDone}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}
