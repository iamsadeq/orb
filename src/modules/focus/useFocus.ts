import { useCallback, useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useBackend } from "../../core/backend";
import { t } from "../../core/i18n";
import { play } from "../../core/sound";

/** All in seconds, except `endsAt`: a moment, and empty while paused. */
export type Session = {
  signal: number;
  length: number;
  left: number;
  endsAt: number | null;
  /** Whether it fills the main window, or only stays in the corner. */
  full: boolean;
};

const LENGTH = "orb.focus.length";
const USUAL = 25 * 60;
export const STEP = 5 * 60;
export const LONGEST = 180 * 60;

function secondsLeft(session: Session) {
  if (session.endsAt === null) return session.left;
  return Math.max(0, (session.endsAt - Date.now()) / 1000);
}

const change = (session: Session | null) => void invoke("focus_set", { session });

/** The running session, which the main window and the timer share. */
export function useFocus() {
  const { data: session } = useBackend<Session | null>("focus_session");
  const start = useCallback((signal: number) => {
    const length = Number(localStorage.getItem(LENGTH)) || USUAL;
    play("start");
    change({ signal, length, left: length, endsAt: Date.now() + length * 1000, full: true });
  }, []);
  return { session, change, start };
}

/** The time that is left, and everything that can be done with it. */
export function useTimer(session: Session) {
  const [left, setLeft] = useState(() => secondsLeft(session));
  useEffect(() => {
    const read = () => setLeft(secondsLeft(session));
    read();
    if (session.endsAt === null) return;
    const timer = setInterval(read, 250);
    return () => clearInterval(timer);
  }, [session]);

  const isPaused = session.endsAt === null;
  const go = (seconds: number, length = session.length) =>
    change({ ...session, length, left: seconds, endsAt: Date.now() + seconds * 1000 });

  return {
    left,
    isPaused,
    isOver: left <= 0,
    share: Math.min(left / session.length, 1),
    toggle: () =>
      isPaused ? go(session.left) : change({ ...session, left: secondsLeft(session), endsAt: null }),
    again: () => go(STEP, STEP),
    adjust: (step: number) => {
      const length = session.length + step;
      // The next session is as long as the user made this one.
      localStorage.setItem(LENGTH, String(length));
      if (isPaused) change({ ...session, length, left: session.left + step });
      else go(secondsLeft(session) + step, length);
    },
  };
}

export function clock(seconds: number) {
  const whole = Math.ceil(seconds);
  return t.digits(`${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`);
}
