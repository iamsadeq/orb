import { Check } from "../../core/Check";
import { Icon, IconButton } from "../../core/Icon";
import { Orb } from "../../core/Orb";
import { t } from "../../core/i18n";
import type { DayState } from "./types";
import "./signals-card.css";

type SignalsCardProps = {
  state: DayState;
  run: (command: string, args?: Record<string, unknown>) => Promise<boolean>;
  onFocus: (signal: number) => void;
};

/** The most important things of the day, each with its arc of the Orb. */
export function SignalsCard({ state, run, onFocus }: SignalsCardProps) {
  const { entered, signals, limit } = state;
  return (
    <section className="signals-card" aria-label={t.signals.title}>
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
                <bdi>{text}</bdi>
              </button>
              {!done && (
                <span className="row-actions">
                  <IconButton
                    icon="signal"
                    label={t.signals.toTask}
                    onClick={() => void run("tasks_from_signal", { signal: id, task: null })}
                  />
                  <IconButton
                    icon="play"
                    label={t.signals.focusOn(text)}
                    onClick={() => onFocus(id)}
                  />
                </span>
              )}
            </li>
          ))}
          {signals.length < limit && (
            <li>
              <button className="add-signal" onClick={() => void run("signals_open")}>
                <Icon name="plus" />
                {t.signals.add}
              </button>
            </li>
          )}
        </ul>
      ) : (
        <div className="empty">
          <h2>{t.signals.ask(limit)}</h2>
          <p className="hint">{t.signals.askHint}</p>
          <button className="primary button" onClick={() => void run("signals_open")}>
            {t.signals.set}
          </button>
        </div>
      )}
      {entered && (
        <IconButton icon="edit" label={t.signals.edit} onClick={() => void run("signals_open")} />
      )}
    </section>
  );
}
