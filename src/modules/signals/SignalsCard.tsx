import { Check } from "../../core/Check";
import { IconButton } from "../../core/Icon";
import { Orb } from "../../core/Orb";
import type { DayState } from "./types";
import "./signals-card.css";

type SignalsCardProps = {
  state: DayState;
  run: (command: string, args?: Record<string, unknown>) => Promise<boolean>;
  onFocus: (signal: number) => void;
};

/** The three most important things of the day, each with its arc of the Orb. */
export function SignalsCard({ state, run, onFocus }: SignalsCardProps) {
  const { entered, signals } = state;
  return (
    <section className="signals-card" aria-label="Signals">
      <Orb done={entered ? signals.map((signal) => signal.done) : [false, false, false]} />
      {entered ? (
        <ul>
          {signals.map(({ id, text, done }) => (
            <li key={id}>
              <button
                className="signal"
                aria-pressed={done}
                onClick={() => void run("signals_set_done", { id, done: !done })}
              >
                <Check done={done} />
                <span>{text}</span>
              </button>
              {!done && (
                <span className="row-actions">
                  <IconButton icon="play" label={`Focus on ${text}`} onClick={() => onFocus(id)} />
                </span>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <div className="empty">
          <h2>What are today's 3 signals?</h2>
          <p className="hint">The three things you want to finish today. Each one lights an arc.</p>
          <button className="primary button" onClick={() => void run("signals_open")}>
            Set today's signals
          </button>
        </div>
      )}
      {entered && (
        <IconButton icon="edit" label="Edit signals" onClick={() => void run("signals_open")} />
      )}
    </section>
  );
}
