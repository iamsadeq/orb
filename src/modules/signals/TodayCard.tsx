import { IconButton } from "../../core/Icon";
import { dayName, useAction, useBackend } from "../../core/backend";
import type { DayState } from "./types";
import "./today-card.css";

export function TodayCard() {
  const { data: state, error: readError } = useBackend<DayState>("signals_today");
  const { run, error: actionError } = useAction();
  const error = actionError ?? readError;
  if (!state) return error ? <p role="alert">{error}</p> : null;

  const { day, entered, closed, signals } = state;
  const done = signals.filter((signal) => signal.done).length;
  const edit = () => void run("signals_open");

  return (
    <div className="today-card">
      <header>
        <h1>{dayName(day)}</h1>
        {entered && <IconButton icon="edit" label="Edit signals" onClick={edit} />}
      </header>
      <p className="hint">
        {entered ? `${done} of ${signals.length} signals done` : "No signals yet"}
      </p>
      {signals.map(({ id, text, done }) => (
        <button
          key={id}
          className="signal"
          aria-pressed={done}
          onClick={() => void run("signals_set_done", { id, done: !done })}
        >
          <span className="ring">
            {done && (
              <svg aria-hidden="true" viewBox="0 0 16 16" width="18" height="18">
                <path d="M3 8.5 6.6 12 13 4.5" />
              </svg>
            )}
          </span>
          <span>{text}</span>
        </button>
      ))}
      {!entered && (
        <button className="primary" onClick={edit}>
          Set today's signals
        </button>
      )}
      {entered && (
        <button className="secondary" onClick={() => void run("day_end_open")}>
          {closed ? "Day ended, change it" : "End day"}
        </button>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
