import { useEffect } from "react";
import { useAction, useBackend } from "../../core/backend";
import { Icon, IconButton } from "../../core/Icon";
import { t } from "../../core/i18n";
import { play } from "../../core/sound";
import type { DayState, Signal } from "../signals/types";
import { Ring } from "./Ring";
import { clock, useFocus, useTimer, type Session } from "./useFocus";
import "./focus-widget.css";

/** The timer in the corner of the screen, in a small window of its own. */
export function FocusWidget() {
  const { session, change } = useFocus();
  const { data: day } = useBackend<DayState>("signals_today");
  const signal = day?.signals.find(({ id }) => id === session?.signal);

  // Done or removed somewhere else.
  const isGone = session !== null && day !== null && (!signal || signal.done);
  useEffect(() => {
    if (isGone) change(null);
  }, [isGone, change]);

  if (!session || !signal || isGone) return null;
  return <Timer session={session} signal={signal} onChange={change} />;
}

type TimerProps = {
  session: Session;
  signal: Signal;
  onChange: (session: Session | null) => void;
};

function Timer({ session, signal, onChange }: TimerProps) {
  const { left, share, isPaused, isOver, toggle, again } = useTimer(session);
  const { run } = useAction();
  useEffect(() => {
    if (isOver) play("over");
  }, [isOver]);

  const main = isOver ? t.focus.again : isPaused ? t.next : t.focus.pause;
  const open = async () => {
    onChange({ ...session, full: true });
    await run("dashboard_open");
  };

  return (
    <section
      className={isOver ? "focus-widget over" : "focus-widget"}
      aria-label={t.focus.title}
      data-tauri-drag-region="deep"
    >
      <button className="control" aria-label={main} title={main} onClick={isOver ? again : toggle}>
        <Ring share={share} width={9} />
        <Icon name={isOver ? "plus" : isPaused ? "play" : "pause"} />
      </button>
      <div className="about">
        <strong role="timer">{isOver ? t.focus.over : clock(left)}</strong>
        <span title={signal.text}>{isPaused ? t.focus.pausedOn(signal.text) : signal.text}</span>
      </div>
      <div className="more">
        <IconButton
          icon="check"
          label={t.signals.finish}
          onClick={() => void run("signals_set_done", { id: signal.id, done: true })}
        />
        <IconButton icon="expand" label={t.focus.openOrb} onClick={() => void open()} />
        <IconButton icon="remove" label={t.focus.leaveFocus} onClick={() => onChange(null)} />
      </div>
    </section>
  );
}
