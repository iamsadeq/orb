import { IconButton } from "../../core/Icon";
import type { Signal } from "../signals/types";
import { Ring } from "./Ring";
import { clock, LONGEST, STEP, useTimer, type Session } from "./useFocus";
import "./focus.css";

type FocusProps = {
  session: Session;
  onChange: (session: Session | null) => void;
  signal: Signal;
  position: string;
  onDone: () => void;
};

/** One signal and its time, and nothing else. */
export function Focus({ session, onChange, signal, position, onDone }: FocusProps) {
  const { left, share, isPaused, isOver, toggle, again, adjust } = useTimer(session);
  return (
    <div className="focus" role="region" aria-label="Focus">
      <div className="shrink">
        <IconButton
          icon="shrink"
          label="Keep only the small timer"
          onClick={() => onChange({ ...session, full: false })}
        />
      </div>
      <div className="clock">
        <Ring share={share} width={3} />
        <div role="timer">{clock(left)}</div>
        {!isOver && (
          <div className="steps">
            <button
              aria-label="5 minutes less"
              disabled={left <= STEP || session.length <= STEP}
              onClick={() => adjust(-STEP)}
            >
              −5
            </button>
            <button
              aria-label="5 minutes more"
              disabled={session.length >= LONGEST}
              onClick={() => adjust(STEP)}
            >
              +5
            </button>
          </div>
        )}
      </div>
      <h1>{signal.text}</h1>
      <p role="status">{isOver ? "Time is up" : isPaused ? "Paused" : position}</p>
      <div className="focus-buttons">
        <button className="secondary button" autoFocus onClick={isOver ? again : toggle}>
          {isOver ? "5 more minutes" : isPaused ? "Continue" : "Pause"}
        </button>
        <button className="primary button" onClick={onDone}>
          Signal done
        </button>
        <button className="plain button" onClick={() => onChange(null)}>
          Leave
        </button>
      </div>
    </div>
  );
}
