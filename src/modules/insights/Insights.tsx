import { Empty } from "../../core/Empty";
import type { CSSProperties } from "react";
import { PageHead } from "../../core/PageHead";
import { tip } from "../../core/Tooltip";
import {
  dayName,
  duration,
  monthDay,
  shortDay,
  shortDuration,
  useBackend,
} from "../../core/backend";
import type { Signal } from "../signals/types";
import { Legend } from "../usage/Apps";
import { GROUPS, groupColor, groupTitle, type Group } from "../usage/types";
import { ShareCard } from "./ShareCard";
import "./insights.css";

type Day = { day: string; active: number; groups: Partial<Record<Group, number>> };
type SignalDay = { day: string; signals: Signal[] };

/** From the top of a column down. */
const STACK = GROUPS.map(({ group }) => group).reverse();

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
  const groups = GROUPS.map(({ group }) => group)
    .filter((group) => inGroup(group) > 0)
    .sort((a, b) => inGroup(b) - inGroup(a));
  const total = week.reduce((sum, day) => sum + day.active, 0);
  const used = week.filter((day) => day.active > 0).length;
  const longest = Math.max(...week.map((day) => day.active), 1);
  const today = week.at(-1)!.day;

  const head = (
    <PageHead title="Your week" detail={`${monthDay(week[0]!.day)} to ${monthDay(today)}`} />
  );

  if (entered.length === 0 && total === 0)
    return (
      <div>
        {head}
        <Empty picture="insights" title="Your week starts here">
          Once you use Orb for a day, you see here where your time went and what you finished.
        </Empty>
      </div>
    );

  return (
    <div>
      {head}
      <div className="insights">
        <section aria-label="Your week">
          <p className="summary">
            {entered.length === 0
              ? "You entered no signals this week."
              : `You finished ${done} of ${entered.length} signals${
                  before.length > 0 ? `, ${compare(done - count(before))}` : ""
                }.`}{" "}
            {groups[0] && (
              <span>
                Most of your time went to{" "}
                {groups[0] === "other" ? "other apps" : groupTitle(groups[0])}.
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
                          {...tip(groupTitle(group), `${dayName(day)}, ${duration(minutes)}`)}
                        />
                      )
                    );
                  })}
                </span>
                <span className={day === today ? "weekday now" : "weekday"}>
                  {day === today ? "Today" : shortDay(day)}
                </span>
                <span className="dots">
                  {signals[index + 7]!.signals.map(({ id, text, done }) => (
                    <i
                      key={id}
                      className={done ? "on" : undefined}
                      {...tip(text, done ? "Done" : "Not done")}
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
                ? "Nothing was recorded this week."
                : `${duration(total)} in total, ${duration(Math.round(total / used))} a day${
                    used < 7 ? ` on ${used} ${used === 1 ? "day" : "days"} with use` : ""
                  }`}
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
  if (difference === 0) return "as many as the week before";
  return `${Math.abs(difference)} ${difference > 0 ? "more" : "fewer"} than the week before`;
}
