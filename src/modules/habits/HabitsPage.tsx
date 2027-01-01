import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Empty } from "../../core/Empty";
import { EditText } from "../../core/EditText";
import { Icon, IconButton } from "../../core/Icon";
import { PageHead } from "../../core/PageHead";
import { tip } from "../../core/Tooltip";
import { useUndo } from "../../core/Undo";
import { addDays, dayName, useAction, useBackend } from "../../core/backend";
import { HabitIcon, IconPicker } from "./HabitIcon";
import { Streak } from "./Streak";
import type { AllHabits, Habit } from "./types";
import "./today-habits.css";
import "./habits-page.css";

const NAME_LENGTH = 40;
/** A tile and the gap after it, in pixels. */
const TILE = 17;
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
  // Weeks start on Monday, and the last one is the current one.
  const weekday = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7;
  const first = addDays(today, -weekday - (weeks - 1) * 7);
  const days = Array.from({ length: weeks * 7 }, (_, index) => addDays(first, index));

  const archive = async (id: number, name: string) => {
    if (await run("habits_set_archived", { id, archived: true }))
      offer(`"${name}" archived`, () => void run("habits_set_archived", { id, archived: false }));
  };

  return (
    <div className="habits-page">
      <PageHead
        title="Habits"
        detail={habits.length > 0 && `${done} of ${habits.length} done today`}
      >
        <button className="secondary button" onClick={() => setAdding(true)}>
          <Icon name="plus" />
          New habit
        </button>
      </PageHead>
      {habits.length === 0 && !adding && (
        <Empty picture="habits" title="Which habits do you want to keep up?">
          Start with one or two small ones. Every day you do them gets a tile and adds to your
          streak.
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
            label="New habit"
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
          <summary>Archived ({archived.length})</summary>
          <ul>
            {archived.map(({ id, name }) => (
              <li key={id}>
                <span>{name}</span>
                <button
                  className="text-button"
                  onClick={() => void run("habits_set_archived", { id, archived: false })}
                >
                  Bring back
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
  const mondays = days.filter((_, index) => index % 7 === 0);
  const starts = mondays
    .map((day, week) => ({ day, week }))
    .filter(({ day, week }) => day.slice(0, 7) !== mondays[week - 1]?.slice(0, 7));
  return starts.map(({ day, week }, index) => {
    // No room next to the following name, or before the end.
    const room = (starts[index + 1]?.week ?? mondays.length + 1) - week;
    if (room < 2) return null;
    const name = new Date(`${day}T00:00:00`).toLocaleDateString("en-US", { month: "short" });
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
    const step = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 }[event.key];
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
        aria-label={`${name}, today`}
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
            label="Habit name"
            maxLength={NAME_LENGTH}
            onDone={(text) => {
              setEditing(false);
              if (text !== null && text !== name) void run("habits_rename", { id, name: text });
            }}
          />
        ) : (
          <>
            <strong title={name}>{name}</strong>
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
              <IconButton icon="edit" label={`Rename ${name}`} onClick={() => setEditing(true)} />
              <IconButton icon="archive" label={`Archive ${name}`} onClick={onArchive} />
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
              aria-label={`${name}, ${dayName(day)}`}
              onClick={() => set(day)}
              {...tip(dayName(day), done.has(day) ? "Done" : "Not done")}
            />
          ))}
      </div>
    </div>
  );
}

/** "204 days since April" */
function count(logged: string[], today: string) {
  const first = logged[0];
  if (!first) return "Not done yet";
  const isLongAgo = first < addDays(today, -330);
  const since = new Date(`${first}T00:00:00`).toLocaleDateString("en-US", {
    month: "long",
    ...(isLongAgo && { year: "numeric" }),
  });
  return `${logged.length} ${logged.length === 1 ? "day" : "days"} since ${since}`;
}
