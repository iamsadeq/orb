import { useState, type FormEvent, type ReactNode } from "react";
import { useAction, useBackend } from "../../core/backend";
import { dayName } from "../../core/dates";
import { Choices, DayScreen } from "../../core/DayScreen";
import { Icon } from "../../core/Icon";
import { t } from "../../core/i18n";
import { DayNotes } from "../calendar/DayNotes";
import { greeting, useName } from "../profile/profile";
import type { DayState, Signal } from "./types";
import "./morning.css";

const MAX_LENGTH = 120;
/** The form starts with this many lines. */
const USUAL = 3;

type Decision = "done" | "today" | "delete";
const decisions = (): { value: Decision; label: string }[] => [
  { value: "done", label: t.done },
  { value: "today", label: t.signals.moveToToday },
  { value: "delete", label: t.delete },
];

export function Morning() {
  const { data: state, error } = useBackend<DayState>("signals_today");
  const name = useName();
  if (!state) return error ? <p role="alert">{error}</p> : null;
  return (
    <DayScreen
      title={state.entered ? t.today : greeting(name)}
      day={state.day}
      notes={<DayNotes day={state.day} />}
    >
      {state.review ? (
        <Review key={state.review.day} day={state.review.day} signals={state.review.signals} />
      ) : (
        <Entry state={state} />
      )}
    </DayScreen>
  );
}

/** Signals of an earlier day that were never closed. */
function Review({ day, signals }: { day: string; signals: Signal[] }) {
  const { run, error } = useAction();
  const [decided, setDecided] = useState<Record<number, Decision>>({});
  const complete = signals.every((signal) => decided[signal.id]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const reviewed = signals.map(({ id }) => ({ id, decision: decided[id] }));
    void run("signals_review", { reviewed });
  };

  return (
    <form onSubmit={submit}>
      <h2>{t.signals.stillOpen(dayName(day))}</h2>
      {signals.map((signal) => (
        <fieldset key={signal.id}>
          <legend>
            <bdi>{signal.text}</bdi>
          </legend>
          <Choices
            name={`signal-${signal.id}`}
            options={decisions()}
            value={decided[signal.id]}
            onChange={(value) => setDecided((all) => ({ ...all, [signal.id]: value }))}
          />
        </fieldset>
      ))}
      <Buttons error={error} dismiss={t.signals.later}>
        <button className="primary" disabled={!complete}>
          {t.next}
        </button>
      </Buttons>
    </form>
  );
}

type Row = { id: number | null; carriedFrom: number | null; text: string };

const EMPTY: Row = { id: null, carriedFrom: null, text: "" };

function initialRows(state: DayState): Row[] {
  const rows: Row[] = state.entered
    ? state.signals.map(({ id, text }) => ({ id, carriedFrom: null, text }))
    : state.carried.map(({ id, text }) => ({ id: null, carriedFrom: id, text }));
  while (rows.length < USUAL) rows.push(EMPTY);
  return rows;
}

function Entry({ state }: { state: DayState }) {
  const { run, error } = useAction();
  const [rows, setRows] = useState(() => initialRows(state));
  const empty = rows.every((row) => !row.text.trim());

  const submit = (event: FormEvent) => {
    event.preventDefault();
    // If a new day began while the window was open, only the text still counts.
    const entries = rows.map((row) => ({
      id: state.signals.some(({ id }) => id === row.id) ? row.id : null,
      carriedFrom: state.carried.some(({ id }) => id === row.carriedFrom) ? row.carriedFrom : null,
      text: row.text,
    }));
    void run("signals_save", { day: state.day, entries });
  };

  return (
    <form onSubmit={submit}>
      <h2>{state.entered ? t.signals.editTitle : t.signals.ask(state.limit)}</h2>
      {rows.map((row, index) => (
        <label className="field" key={index}>
          <span>
            {t.signals.one(index + 1)}
            {row.carriedFrom !== null && <em>{t.signals.carried}</em>}
          </span>
          <input
            value={row.text}
            maxLength={MAX_LENGTH}
            placeholder={t.signals.placeholder}
            autoFocus={index === 0 || index >= USUAL}
            onChange={(event) => {
              const text = event.target.value;
              setRows((all) => all.map((old, i) => (i === index ? { ...old, text } : old)));
            }}
          />
        </label>
      ))}
      {rows.length < state.limit && (
        <button
          type="button"
          className="add-signal"
          onClick={() => setRows((all) => [...all, EMPTY])}
        >
          <Icon name="plus" />
          {t.signals.add}
        </button>
      )}
      <Buttons error={error} dismiss={state.entered ? t.cancel : t.signals.later}>
        <button className="primary" disabled={empty}>
          {state.entered ? t.save : t.signals.start}
        </button>
      </Buttons>
    </form>
  );
}

type ButtonsProps = { error: string | null; dismiss: string; children: ReactNode };

function Buttons({ error, dismiss, children }: ButtonsProps) {
  const { run } = useAction();
  return (
    <>
      {error && <p role="alert">{error}</p>}
      <div className="buttons">
        {children}
        <button type="button" className="secondary" onClick={() => void run("signals_later")}>
          {dismiss}
        </button>
      </div>
    </>
  );
}
