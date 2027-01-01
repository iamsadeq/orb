import { useState, type FormEvent } from "react";
import { useAction } from "../../core/backend";
import { t } from "../../core/i18n";
import { HabitIcon } from "./HabitIcon";
import "./habits.css";

export type Habit = { id: number; name: string; icon: string | null; done: boolean };

type HabitsProps = {
  habits: Habit[];
  marks: Record<number, boolean>;
  onToggle: (id: number) => void;
};

/** Marks are kept by the screen around it; new habits are saved at once. */
export function Habits({ habits, marks, onToggle }: HabitsProps) {
  const [name, setName] = useState("");
  const { run, error } = useAction();

  const add = async (event: FormEvent) => {
    event.preventDefault();
    if (name.trim() && (await run("habits_add", { name }))) setName("");
  };

  return (
    <section>
      <h2>{t.habits.title}</h2>
      {habits.length === 0 && <p className="hint">{t.habits.hint}</p>}
      <div className="habits">
        {habits.map(({ id, name, icon }) => (
          <button
            key={id}
            type="button"
            className="habit"
            aria-pressed={marks[id] ?? false}
            onClick={() => onToggle(id)}
          >
            <HabitIcon icon={icon} name={name} />
            <bdi>{name}</bdi>
          </button>
        ))}
        <form onSubmit={(event) => void add(event)}>
          <input
            value={name}
            maxLength={40}
            aria-label={t.habits.fresh}
            placeholder={t.habits.fresh}
            onChange={(event) => setName(event.target.value)}
          />
          <button className="secondary">{t.habits.add}</button>
        </form>
      </div>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
