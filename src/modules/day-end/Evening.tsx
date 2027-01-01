import { useState } from "react";
import { duration, useAction, useBackend } from "../../core/backend";
import { Choices, DayScreen } from "../../core/DayScreen";
import { Habits, type Habit } from "../habits/Habits";
import { useName, withName } from "../profile/profile";
import type { DayState } from "../signals/types";
import type { DayUsage } from "../usage/types";
import "./evening.css";

const OUTCOMES = [
  { value: "done", label: "Done" },
  { value: "tomorrow", label: "Tomorrow" },
  { value: "delete", label: "Delete" },
] as const;
type Outcome = (typeof OUTCOMES)[number]["value"];
type Then = "shutdown" | "sleep" | "nothing";

export function Evening() {
  const { data: state, error: dayError } = useBackend<DayState>("signals_today");
  const { data: habits, error: habitError } = useBackend<Habit[]>("habits_today");
  const error = dayError ?? habitError;
  if (!state || !habits) return error ? <p role="alert">{error}</p> : null;
  return <Form state={state} habits={habits} />;
}

function Form({ state, habits }: { state: DayState; habits: Habit[] }) {
  // The form belongs to the day it was opened on, even if that day ends.
  const [{ day, signals }] = useState(state);
  const [outcomes, setOutcomes] = useState<Record<number, Outcome>>(() =>
    Object.fromEntries(signals.map(({ id, done }) => [id, done ? "done" : "tomorrow"])),
  );
  const [marks, setMarks] = useState<Record<number, boolean>>(() =>
    Object.fromEntries(habits.map(({ id, done }) => [id, done])),
  );
  const [saving, setSaving] = useState(false);
  const { run, error } = useAction();
  const { data: usage } = useBackend<DayUsage>("usage_day", {
    args: { day },
    live: true,
  });

  const done = signals.filter(({ id }) => outcomes[id] === "done").length;
  const recap = [
    signals.length > 0 && `${done} of ${signals.length} signals done`,
    usage && `${duration(usage.active)} at the screen`,
  ].filter(Boolean);

  const save = async (then: Then) => {
    setSaving(true);
    await run("day_end_save", {
      day,
      signals: signals.map(({ id }) => ({ id, outcome: outcomes[id] })),
      habits: Object.entries(marks).map(([id, done]) => ({ id: Number(id), done })),
      then,
    });
    setSaving(false);
  };

  return (
    <DayScreen title={`${withName("How was today", useName())}?`} day={day} detail={recap.join(", ")}>
      <div className="evening">
        <section>
          <h2>Signals</h2>
          {signals.length === 0 && <p className="hint">You entered no signals today.</p>}
          {signals.map(({ id, text }) => (
            <fieldset key={id}>
              <legend>{text}</legend>
              <Choices
                name={`signal-${id}`}
                options={OUTCOMES}
                value={outcomes[id]}
                onChange={(value) => setOutcomes((all) => ({ ...all, [id]: value }))}
              />
            </fieldset>
          ))}
        </section>
        <Habits
          habits={habits}
          marks={marks}
          onToggle={(id) => setMarks((all) => ({ ...all, [id]: !all[id] }))}
        />
        {error && <p role="alert">{error}</p>}
        <div className="buttons">
          <button className="primary" disabled={saving} onClick={() => void save("shutdown")}>
            Save and shut down
          </button>
          <button className="secondary" disabled={saving} onClick={() => void save("sleep")}>
            Save and sleep
          </button>
          <button className="secondary" disabled={saving} onClick={() => void save("nothing")}>
            Save only
          </button>
        </div>
      </div>
    </DayScreen>
  );
}
