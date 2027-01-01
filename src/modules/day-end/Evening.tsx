import { useState } from "react";
import { useAction, useBackend } from "../../core/backend";
import { duration } from "../../core/dates";
import { Choices, DayScreen } from "../../core/DayScreen";
import { t } from "../../core/i18n";
import { Habits, type Habit } from "../habits/Habits";
import { useName, withName } from "../profile/profile";
import type { DayState } from "../signals/types";
import type { DayUsage } from "../usage/types";
import "./evening.css";

type Outcome = "done" | "tomorrow" | "delete";
const possible = (): { value: Outcome; label: string }[] => [
  { value: "done", label: t.done },
  { value: "tomorrow", label: t.tomorrow },
  { value: "delete", label: t.delete },
];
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
    signals.length > 0 && t.signals.progress(done, signals.length),
    usage && t.evening.atTheScreen(duration(usage.active)),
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
    <DayScreen
      title={t.evening.question(withName(t.evening.title, useName()))}
      day={day}
      detail={recap.join(t.comma)}
    >
      <div className="evening">
        <section>
          <h2>{t.signals.title}</h2>
          {signals.length === 0 && <p className="hint">{t.evening.noSignals}</p>}
          {signals.map(({ id, text }) => (
            <fieldset key={id}>
              <legend>
                <bdi>{text}</bdi>
              </legend>
              <Choices
                name={`signal-${id}`}
                options={possible()}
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
            {t.evening.shutDown}
          </button>
          <button className="secondary" disabled={saving} onClick={() => void save("sleep")}>
            {t.evening.sleep}
          </button>
          <button className="secondary" disabled={saving} onClick={() => void save("nothing")}>
            {t.evening.saveOnly}
          </button>
        </div>
      </div>
    </DayScreen>
  );
}
