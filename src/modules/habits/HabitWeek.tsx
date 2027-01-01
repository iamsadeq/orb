import { useState, type FormEvent } from "react";
import { EditText } from "../../core/EditText";
import { IconButton } from "../../core/Icon";
import { useUndo } from "../../core/Undo";
import { dayName, shortDay, useAction, useBackend } from "../../core/backend";
import "./habit-week.css";

type Week = {
  days: string[];
  habits: { id: number; name: string; done: boolean[] }[];
  archived: { id: number; name: string }[];
};

/** Counts days instead of streaks: one missed day takes nothing away. */
export function HabitWeek() {
  const { data: week, error: readError } = useBackend<Week>("habits_week");
  const { run, error: actionError } = useAction();
  const { notice, offer } = useUndo();
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<number | null>(null);
  const error = actionError ?? readError;
  if (!week) return error ? <p role="alert">{error}</p> : null;

  const today = week.days.at(-1);
  const add = async (event: FormEvent) => {
    event.preventDefault();
    if (name.trim() && (await run("habits_add", { name }))) setName("");
  };
  const archive = async (id: number, title: string) => {
    if (await run("habits_set_archived", { id, archived: true }))
      offer(`"${title}" archived`, () => void run("habits_set_archived", { id, archived: false }));
  };

  return (
    <div className="habit-week">
      <h2>Habits</h2>
      {week.habits.length === 0 ? (
        <p className="hint">Which habits do you want to keep up? Start with one or two small ones.</p>
      ) : (
        <div className="days head" aria-hidden="true">
          {week.days.map((day) => (
            <span key={day} className={day === today ? "now" : undefined}>
              {shortDay(day)}
            </span>
          ))}
        </div>
      )}
      {week.habits.map(({ id, name, done }) => (
        <div key={id} className="habit-row">
          <div className="name">
            {editing === id ? (
              <EditText
                text={name}
                label="Habit name"
                maxLength={40}
                onDone={(text) => {
                  setEditing(null);
                  if (text !== null && text !== name) void run("habits_rename", { id, name: text });
                }}
              />
            ) : (
              <>
                <span className="text">{name}</span>
                <span className="count">{done.filter(Boolean).length} of 7 days</span>
                <IconButton icon="edit" label={`Rename ${name}`} onClick={() => setEditing(id)} />
                <IconButton
                  icon="archive"
                  label={`Archive ${name}`}
                  onClick={() => void archive(id, name)}
                />
              </>
            )}
          </div>
          <div className="days">
            {week.days.map((day, index) => (
              <button
                key={day}
                aria-pressed={done[index]}
                aria-label={`${name}, ${dayName(day)}`}
                title={dayName(day)}
                onClick={() => void run("habits_set_done", { id, day, done: !done[index] })}
              />
            ))}
          </div>
        </div>
      ))}
      <form className="field-row" onSubmit={(event) => void add(event)}>
        <input
          value={name}
          maxLength={40}
          aria-label="New habit"
          placeholder="New habit"
          onChange={(event) => setName(event.target.value)}
        />
        <button className="secondary">Add habit</button>
      </form>
      {week.archived.length > 0 && (
        <details>
          <summary>Archived ({week.archived.length})</summary>
          <ul>
            {week.archived.map(({ id, name }) => (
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
