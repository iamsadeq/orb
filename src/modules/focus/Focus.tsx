import { IconButton } from "../../core/Icon";
import { t } from "../../core/i18n";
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
    <div className="focus" role="region" aria-label={t.focus.title}>
      <div className="shrink">
        <IconButton
          icon="shrink"
          label={t.focus.shrink}
          onClick={() => onChange({ ...session, full: false })}
        />
      </div>
      <div className="clock">
        <Ring share={share} width={3} />
        <div role="timer">{clock(left)}</div>
        {!isOver && (
          <div className="steps">
            <button
              aria-label={t.focus.less}
              disabled={left <= STEP || session.length <= STEP}
              onClick={() => adjust(-STEP)}
            >
              <span dir="ltr">{t.digits("−5")}</span>
            </button>
            <button
              aria-label={t.focus.more}
              disabled={session.length >= LONGEST}
              onClick={() => adjust(STEP)}
            >
              <span dir="ltr">{t.digits("+5")}</span>
            </button>
          </div>
        )}
      </div>
      <h1 dir="auto">{signal.text}</h1>
      <p role="status">{isOver ? t.focus.over : isPaused ? t.focus.paused : position}</p>
      <div className="focus-buttons">
        <button className="secondary button" autoFocus onClick={isOver ? again : toggle}>
          {isOver ? t.focus.again : isPaused ? t.next : t.focus.pause}
        </button>
        <button className="primary button" onClick={onDone}>
          {t.signals.finish}
        </button>
        <button className="plain button" onClick={() => onChange(null)}>
          {t.focus.leave}
        </button>
      </div>
    </div>
  );
}
