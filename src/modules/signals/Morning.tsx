import { useState, type FormEvent, type ReactNode } from "react";
import logo from "../../logo.svg";
import { dayName, useAction, useBackend } from "../../core/backend";
import type { DayState, Signal } from "./types";
import "./morning.css";

const MAX_LENGTH = 120;
const ORDER = ["First", "Second", "Third"];

const DECISIONS = [
  { value: "done", label: "Done" },
  { value: "today", label: "Move to today" },
  { value: "delete", label: "Delete" },
] as const;
type Decision = (typeof DECISIONS)[number]["value"];

export function Morning() {
  const { data: state, error } = useBackend<DayState>("signals_today");
  if (!state) return error ? <p role="alert">{error}</p> : null;
  return (
    <div className="morning">
      <aside>
        <img src={logo} alt="" width="72" height="72" />
        <h1>{state.entered ? "Today" : greeting()}</h1>
        <p>{dayName(state.day)}</p>
      </aside>
      <main>
        {state.review ? (
          <Review key={state.review.day} day={state.review.day} signals={state.review.signals} />
        ) : (
          <Entry state={state} />
        )}
      </main>
    </div>
  );
}

function greeting() {
  const hour = new Date().getHours();
  if (hour >= 4 && hour < 12) return "Good morning";
  return hour >= 12 && hour < 18 ? "Good afternoon" : "Good evening";
}

/** Signals of an earlier day that were never closed. */
function Review({ day, signals }: { day: string; signals: Signal[] }) {
  const { run, error } = useAction();
  const [decisions, setDecisions] = useState<Record<number, Decision>>({});
  const complete = signals.every((signal) => decisions[signal.id]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const reviewed = signals.map(({ id }) => ({ id, decision: decisions[id] }));
    void run("signals_review", { reviewed });
  };

  return (
    <form onSubmit={submit}>
      <h2>Still open from {dayName(day)}</h2>
      {signals.map((signal) => (
        <fieldset key={signal.id}>
          <legend>{signal.text}</legend>
          <div className="choices">
            {DECISIONS.map(({ value, label }) => (
              <label key={value}>
                <input
                  type="radio"
                  name={`signal-${signal.id}`}
                  checked={decisions[signal.id] === value}
                  onChange={() => setDecisions((all) => ({ ...all, [signal.id]: value }))}
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </fieldset>
      ))}
      <Buttons error={error} dismiss="Later">
        <button className="primary" disabled={!complete}>
          Continue
        </button>
      </Buttons>
    </form>
  );
}

type Row = { id: number | null; carriedFrom: number | null; text: string };

function initialRows(state: DayState): Row[] {
  const rows: Row[] = state.entered
    ? state.signals.map(({ id, text }) => ({ id, carriedFrom: null, text }))
    : state.carried.map(({ id, text }) => ({ id: null, carriedFrom: id, text }));
  while (rows.length < ORDER.length) rows.push({ id: null, carriedFrom: null, text: "" });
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
      <h2>{state.entered ? "Edit today's signals" : "What are today's 3 signals?"}</h2>
      {rows.map((row, index) => (
        <label className="field" key={index}>
          <span>
            {ORDER[index]} signal
            {row.carriedFrom !== null && <em>carried over</em>}
          </span>
          <input
            value={row.text}
            maxLength={MAX_LENGTH}
            placeholder="Something you want to finish"
            autoFocus={index === 0}
            onChange={(event) => {
              const text = event.target.value;
              setRows((all) => all.map((old, i) => (i === index ? { ...old, text } : old)));
            }}
          />
        </label>
      ))}
      <Buttons error={error} dismiss={state.entered ? "Cancel" : "Later"}>
        <button className="primary" disabled={empty}>
          {state.entered ? "Save" : "Start the day"}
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
