import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useAction, useBackend } from "../../core/backend";
import {
  addDays,
  addMonths,
  calendar,
  clock,
  dayName,
  daysBetween,
  fullDate,
  monthOf,
  monthYear,
  numbersOf,
  weekdayName,
  weekOf,
  type Calendar,
} from "../../core/dates";
import { IconButton } from "../../core/Icon";
import { isRightToLeft, t } from "../../core/i18n";
import { PageHead } from "../../core/PageHead";
import { useUndo } from "../../core/Undo";
import { Notes } from "./DayNotes";
import { occasionsOn } from "./occasions";
import { SetButtons, useOptions } from "./options";
import { PlanForm } from "./PlanForm";
import { comingUp, plansOn, type Plan } from "./plans";
import "./calendar-page.css";

const CALENDARS: Calendar[] = ["gregory", "persian", "islamic-umalqura"];
/** As many lines as fit into a day of the month. */
const LINES = 3;

/** The small second number of a day: the calendar that is nearest to the user. */
function secondCalendar(): Calendar | null {
  if (calendar.main !== "gregory") return "gregory";
  if (calendar.sets.includes("islamic")) return "islamic-umalqura";
  return calendar.sets.includes("persian") ? "persian" : null;
}

type CalendarPageProps = { today: string; start: string | null };

export function CalendarPage({ today, start }: CalendarPageProps) {
  const [day, setDay] = useState(start ?? today);
  const [editing, setEditing] = useState<Plan | null>(null);
  const { data, error: readError } = useBackend<Plan[]>("calendar_plans");
  const { run, error: actionError } = useAction();
  const { change, error: optionError } = useOptions();
  const { notice, offer } = useUndo();
  const plans = data ?? [];
  const error = actionError ?? optionError ?? readError;

  const show = (next: string) => {
    setDay(next);
    setEditing(null);
  };
  const remove = async (id: number) => {
    if (await run("calendar_set_deleted", { id, deleted: true }))
      offer(t.calendar.deleted, () => void run("calendar_set_deleted", { id, deleted: false }));
  };

  const month = monthOf(day);
  const others = CALENDARS.filter((kind) => kind !== calendar.main);
  const occasions = occasionsOn(day);
  const planned = plansOn(plans, day);

  return (
    <div className="calendar-page">
      <PageHead
        title={monthYear(day)}
        detail={others.map((kind) => monthYear(day, kind)).join(t.comma)}
      >
        <div className="day-buttons">
          <IconButton
            icon="left"
            label={t.calendar.previous}
            onClick={() => show(addMonths(day, -1))}
          />
          <button className="secondary button" onClick={() => show(today)}>
            {t.today}
          </button>
          <IconButton
            icon="right"
            label={t.calendar.following}
            onClick={() => show(addMonths(day, 1))}
          />
        </div>
      </PageHead>
      {error && <p role="alert">{error}</p>}
      <div className="calendar-columns">
        <div>
          <Month month={month} day={day} today={today} plans={plans} onDay={show} />
          <div className="sets">
            <SetButtons onChange={(sets) => change({ sets })} />
            {calendar.sets.includes("islamic") && <p className="hint">{t.calendar.moon}</p>}
          </div>
        </div>
        <aside>
          <section className="chosen-day" aria-label={dayName(day)}>
            <h2>{dayName(day)}</h2>
            <p className="hint">{others.map((kind) => fullDate(day, kind)).join(t.comma)}</p>
            <ul className="day-notes">
              <Notes occasions={occasions} plans={[]} />
            </ul>
            <ul className="plans" aria-label={t.calendar.plans}>
              {planned.map((plan) => (
                <li key={plan.id} className={plan.id === editing?.id ? "editing" : undefined}>
                  <span className="when">{plan.time === null ? "" : clock(plan.time)}</span>
                  <span>
                    <bdi>{plan.text}</bdi>
                    {plan.repeat !== "never" && <small>{t.calendar.repeat[plan.repeat]}</small>}
                  </span>
                  <span className="row-actions">
                    <IconButton icon="edit" label={t.edit} onClick={() => setEditing(plan)} />
                    <IconButton
                      icon="remove"
                      label={t.delete}
                      onClick={() => void remove(plan.id)}
                    />
                  </span>
                </li>
              ))}
            </ul>
            <PlanForm
              key={editing ? editing.id : day}
              day={day}
              plan={editing}
              run={run}
              onDone={() => setEditing(null)}
            />
          </section>
          <section aria-label={t.calendar.coming}>
            <h2>{t.calendar.coming}</h2>
            <ul className="coming">
              {comingUp(plans, today, 5).map((coming) => (
                <li key={coming.day}>
                  <button onClick={() => show(coming.day)}>
                    <span className="when">
                      {t.calendar.inDays(daysBetween(today, coming.day))}
                    </span>
                    <span>
                      {coming.occasions.map(({ name }) => (
                        <strong key={name}>{name}</strong>
                      ))}
                      {coming.plans.map(({ id, text, time }) => (
                        <span key={id}>
                          <bdi>{text}</bdi>
                          {time !== null && <small>{clock(time)}</small>}
                        </span>
                      ))}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
      {notice}
    </div>
  );
}

type MonthProps = {
  month: string;
  day: string;
  today: string;
  plans: Plan[];
  onDay: (day: string) => void;
};

function Month({ month, day: chosen, today, plans, onDay }: MonthProps) {
  const grid = useRef<HTMLDivElement>(null);
  /** Only the keyboard moves the focus along. */
  const follow = useRef(false);
  useEffect(() => {
    if (follow.current)
      grid.current?.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus();
    follow.current = false;
  }, [chosen]);

  const first = weekOf(month);
  const next = addMonths(month, 1);
  const weeks = Math.ceil(daysBetween(first, next) / 7);
  const days = Array.from({ length: weeks * 7 }, (_, index) => addDays(first, index));
  const second = secondCalendar();

  const walk = (event: KeyboardEvent) => {
    const side = isRightToLeft() ? -1 : 1;
    const step = { ArrowLeft: -side, ArrowRight: side, ArrowUp: -7, ArrowDown: 7 }[event.key];
    if (!step) return;
    event.preventDefault();
    follow.current = true;
    onDay(addDays(chosen, step));
  };

  return (
    <div className="month" ref={grid} onKeyDown={walk}>
      <div className="weekdays" aria-hidden="true">
        {days.slice(0, 7).map((day) => (
          <span key={day}>{weekdayName(day, "short")}</span>
        ))}
      </div>
      <div className="days">
        {days.map((day) => {
          const lines = [
            ...occasionsOn(day).map(({ name }) => ({ key: name, name, time: null, isPlan: false })),
            ...plansOn(plans, day).map(({ id, text, time }) => ({
              key: String(id),
              name: text,
              time,
              isPlan: true,
            })),
          ];
          const shown = lines.length > LINES ? lines.slice(0, LINES - 1) : lines;
          return (
            <button
              key={day}
              className={day < month || day >= next ? "outside" : undefined}
              aria-pressed={day === chosen}
              aria-current={day === today ? "date" : undefined}
              aria-label={[dayName(day), ...lines.map(({ name }) => name)].join(t.comma)}
              tabIndex={day === chosen ? 0 : -1}
              onClick={() => onDay(day)}
            >
              <span className="numbers">
                <strong>{t.digits(String(numbersOf(day).day))}</strong>
                {second && <small>{t.digits(String(numbersOf(day, second).day))}</small>}
              </span>
              {shown.map(({ key, name, time, isPlan }) => (
                <span key={key} className={isPlan ? "line plan" : "line"} title={name}>
                  {time !== null && <b>{clock(time)}</b>}
                  <bdi>{name}</bdi>
                </span>
              ))}
              {shown.length < lines.length && (
                <span className="line rest">{t.calendar.more(lines.length - shown.length)}</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
