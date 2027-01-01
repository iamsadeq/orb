import { Empty } from "../../core/Empty";
import type { CSSProperties } from "react";
import { PageHead } from "../../core/PageHead";
import { tip } from "../../core/Tooltip";
import { useBackend } from "../../core/backend";
import { dayName, duration, monthDay, shortDay, shortDuration } from "../../core/dates";
import { t } from "../../core/i18n";
import type { Signal } from "../signals/types";
import { Legend } from "../usage/Apps";
import { GROUPS, groupColor, groupTitle, type Group } from "../usage/types";
import { ShareCard } from "./ShareCard";
import "./insights.css";

type Day = { day: string; active: number; groups: Partial<Record<Group, number>> };
type SignalDay = { day: string; signals: Signal[] };

/** From the top of a column down. */
const STACK = [...GROUPS].reverse();

/** The last seven days next to the seven before. */
export function Insights({ onDay }: { onDay: (day: string) => void }) {
  const { data: week, error } = useBackend<Day[]>("usage_week", { live: true });
  const { data: signals } = useBackend<SignalDay[]>("signals_two_weeks");
  if (!week || !signals) return error ? <p role="alert">{error}</p> : null;

  const before = signals.slice(0, 7).flatMap((day) => day.signals);
  const entered = signals.slice(7).flatMap((day) => day.signals);
  const count = (list: Signal[]) => list.filter((signal) => signal.done).length;
  const done = count(entered);
  const inGroup = (group: Group) => week.reduce((sum, day) => sum + (day.groups[group] ?? 0), 0);
  const groups = GROUPS.filter((group) => inGroup(group) > 0).sort(
    (a, b) => inGroup(b) - inGroup(a),
  );
  const total = week.reduce((sum, day) => sum + day.active, 0);
  const used = week.filter((day) => day.active > 0).length;
  const longest = Math.max(...week.map((day) => day.active), 1);
  const today = week.at(-1)!.day;

  const head = (
    <PageHead
      title={t.insights.title}
      detail={t.insights.span(monthDay(week[0]!.day), monthDay(today))}
    />
  );

  if (entered.length === 0 && total === 0)
    return (
      <div>
        {head}
        <Empty picture="insights" title={t.insights.emptyTitle}>
          {t.insights.emptyText}
        </Empty>
      </div>
    );

  return (
    <div>
      {head}
      <div className="insights">
        <section aria-label={t.insights.title}>
          <p className="summary">
            {entered.length === 0
              ? t.insights.noSignals
              : `${t.insights.finished(done, entered.length)}${
                  before.length > 0 ? `${t.comma}${compare(done - count(before))}` : ""
                }.`}{" "}
            {groups[0] && (
              <span>
                {t.insights.most(
                  groups[0] === "other" ? t.insights.otherApps : groupTitle(groups[0]),
                )}
              </span>
            )}
          </p>
          <div className="week-chart">
            {week.map(({ day, active, groups }, index) => (
              <button
                key={day}
                aria-label={`${dayName(day)}: ${duration(active)}`}
                onClick={() => onDay(day)}
              >
                <span className="column" style={{ "--index": index } as CSSProperties}>
                  {active > 0 && <span className="value">{shortDuration(active)}</span>}
                  {STACK.map((group) => {
                    const minutes = groups[group];
                    return (
                      minutes && (
                        <i
                          key={group}
                          style={{
                            height: `${(minutes / longest) * 100}%`,
                            background: groupColor(group),
                          }}
                          {...tip(groupTitle(group), `${dayName(day)}${t.comma}${duration(minutes)}`)}
                        />
                      )
                    );
                  })}
                </span>
                <span className={day === today ? "weekday now" : "weekday"}>
                  {day === today ? t.today : shortDay(day)}
                </span>
                <span className="dots">
                  {signals[index + 7]!.signals.map(({ id, text, done }) => (
                    <i
                      key={id}
                      className={done ? "on" : undefined}
                      {...tip(text, done ? t.done : t.notDone)}
                    />
                  ))}
                </span>
              </button>
            ))}
          </div>
          <div className="totals">
            <Legend groups={groups} />
            <p className="hint">
              {used === 0
                ? t.insights.nothing
                : t.insights.total(duration(total), duration(Math.round(total / used)), used)}
            </p>
          </div>
          {error && <p role="alert">{error}</p>}
        </section>
        <ShareCard done={done} all={entered.length} />
      </div>
    </div>
  );
}

function compare(difference: number) {
  if (difference === 0) return t.insights.same;
  return difference > 0 ? t.insights.more(difference) : t.insights.fewer(-difference);
}
