import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Empty } from "../../core/Empty";
import { EditText } from "../../core/EditText";
import { Icon, IconButton } from "../../core/Icon";
import { PageHead } from "../../core/PageHead";
import { tip } from "../../core/Tooltip";
import { useUndo } from "../../core/Undo";
import { useAction, useBackend } from "../../core/backend";
import {
  addDays,
  dayName,
  monthName,
  monthYear,
  numbersOf,
  weekOf,
} from "../../core/dates";
import { isRightToLeft, t } from "../../core/i18n";
import { HabitIcon, IconPicker } from "./HabitIcon";
import { Streak } from "./Streak";
import type { AllHabits, Habit } from "./types";
import "./today-habits.css";
import "./habits-page.css";

const NAME_LENGTH = 40;
/** A tile and the gap after it, in pixels. */
const TILE = 17;
const LETTER = 7;
const MOST_WEEKS = 53;

/** Every habit with its streak and a map of the past months. */
export function HabitsPage() {
  const { data, error: readError } = useBackend<AllHabits>("habits_all");
  const { run, error: actionError } = useAction();
  const { notice, offer } = useUndo();
  const [adding, setAdding] = useState(false);
  const [weeks, months] = useWeeks();
  const error = actionError ?? readError;
  if (!data) return error ? <p role="alert">{error}</p> : null;

  const { today, habits, archived } = data;
  const done = habits.filter(({ days }) => days.includes(today)).length;
  // The last week is the current one.
  const first = addDays(weekOf(today), -(weeks - 1) * 7);
  const days = Array.from({ length: weeks * 7 }, (_, index) => addDays(first, index));

  const archive = async (id: number, name: string) => {
    if (await run("habits_set_archived", { id, archived: true }))
      offer(t.habits.archived(name), () => void run("habits_set_archived", { id, archived: false }));
  };

  return (
    <div className="habits-page">
      <PageHead
        title={t.habits.title}
        detail={habits.length > 0 && t.habits.progress(done, habits.length)}
      >
        <button className="secondary button" onClick={() => setAdding(true)}>
          <Icon name="plus" />
          {t.habits.fresh}
        </button>
      </PageHead>
      {habits.length === 0 && !adding && (
        <Empty picture="habits" title={t.habits.emptyTitle}>
          {t.habits.emptyText}
        </Empty>
      )}
      <div
        className="habit-months"
        ref={months}
        aria-hidden="true"
        style={{ gridTemplateColumns: `repeat(${weeks}, 13px)` }}
      >
        {habits.length > 0 && <Months days={days} />}
      </div>
      {habits.map((habit) => (
        <Row
          key={habit.id}
          habit={habit}
          days={days}
          today={today}
          run={run}
          onArchive={() => void archive(habit.id, habit.name)}
        />
      ))}
      {adding && (
        <div className="new-habit">
          <EditText
            text=""
            label={t.habits.fresh}
            maxLength={NAME_LENGTH}
            onDone={(name) => {
              setAdding(false);
              if (name?.trim()) void run("habits_add", { name });
            }}
          />
        </div>
      )}
      {archived.length > 0 && (
        <details>
          <summary>{t.habits.archive(archived.length)}</summary>
          <ul>
            {archived.map(({ id, name }) => (
              <li key={id}>
                <bdi>{name}</bdi>
                <button
                  className="text-button"
                  onClick={() => void run("habits_set_archived", { id, archived: false })}
                >
                  {t.habits.bringBack}
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
      {error && <p role="alert">{error}</p>}
      {notice}
    </div>
  );
}

/** As many weeks as fit, measured where the names of the months are. */
function useWeeks() {
  const [weeks, setWeeks] = useState(0);
  const [element, setElement] = useState<HTMLElement | null>(null);
  useEffect(() => {
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      const width = entry!.contentBoxSize[0]!.inlineSize;
      setWeeks(Math.min(Math.max(Math.floor((width + 4) / TILE), 1), MOST_WEEKS));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);
  return [weeks, setElement] as const;
}

/** The name of a month stands over the first week that begins in it. */
function Months({ days }: { days: string[] }) {
  const firsts = days.filter((_, index) => index % 7 === 0);
  const months = firsts.map((day) => numbersOf(day).month);
  const starts = firsts
    .map((day, week) => ({ day, week }))
    .filter(({ week }) => months[week] !== months[week - 1]);
  return starts.map(({ day, week }, index) => {
    // No room next to the following name, or before the end.
    const room = (starts[index + 1]?.week ?? firsts.length + 1) - week;
    const name = monthName(day, "short");
    if (room * TILE < (name.length + 1) * LETTER) return null;
    return (
      <span key={day} style={{ gridColumn: week + 1 }}>
        {name}
      </span>
    );
  });
}

type RowProps = {
  habit: Habit;
  days: string[];
  today: string;
  run: (command: string, args?: Record<string, unknown>) => Promise<boolean>;
  onArchive: () => void;
};

function Row({ habit: { id, name, icon, days: logged }, days, today, run, onArchive }: RowProps) {
  const [editing, setEditing] = useState(false);
  const tiles = useRef<HTMLDivElement>(null);
  const done = new Set(logged);
  const set = (day: string) => void run("habits_set_done", { id, day, done: !done.has(day) });

  const walk = (event: KeyboardEvent) => {
    const week = isRightToLeft() ? -7 : 7;
    const step = { ArrowLeft: -week, ArrowRight: week, ArrowUp: -1, ArrowDown: 1 }[event.key];
    const from = event.target instanceof HTMLElement && event.target.dataset.day;
    if (!step || !from) return;
    event.preventDefault();
    tiles.current?.querySelector<HTMLElement>(`[data-day="${addDays(from, step)}"]`)?.focus();
  };

  return (
    <div className="habit-row">
      <button
        className="today"
        aria-pressed={done.has(today)}
        aria-label={t.habits.today(name)}
        onClick={() => set(today)}
      >
        <span className="habit-mark">
          <HabitIcon icon={icon} name={name} />
        </span>
      </button>
      <div className="about">
        {editing ? (
          <EditText
            text={name}
            label={t.habits.name}
            maxLength={NAME_LENGTH}
            onDone={(text) => {
              setEditing(false);
              if (text !== null && text !== name) void run("habits_rename", { id, name: text });
            }}
          />
        ) : (
          <>
            <strong title={name}>
              <bdi>{name}</bdi>
            </strong>
            <span className="numbers">
              <Streak days={done} today={today} />
              {count(logged, today)}
            </span>
            <span className="row-actions">
              <IconPicker
                icon={icon}
                name={name}
                onChange={(icon) => void run("habits_set_icon", { id, icon })}
              />
              <IconButton icon="edit" label={t.habits.rename(name)} onClick={() => setEditing(true)} />
              <IconButton icon="archive" label={t.habits.toArchive(name)} onClick={onArchive} />
            </span>
          </>
        )}
      </div>
      <div className="tiles" role="group" aria-label={name} ref={tiles} onKeyDown={walk}>
        {days
          .filter((day) => day <= today)
          .map((day) => (
            <button
              key={day}
              data-day={day}
              tabIndex={day === today ? 0 : -1}
              className={day === today ? "now" : undefined}
              aria-pressed={done.has(day)}
              aria-label={`${name}${t.comma}${dayName(day)}`}
              onClick={() => set(day)}
              {...tip(dayName(day), done.has(day) ? t.done : t.notDone)}
            />
          ))}
      </div>
    </div>
  );
}

/** "204 days since April" */
function count(logged: string[], today: string) {
  const first = logged[0];
  if (!first) return t.habits.never;
  const isLongAgo = first < addDays(today, -330);
  return t.habits.since(logged.length, isLongAgo ? monthYear(first) : monthName(first));
}
