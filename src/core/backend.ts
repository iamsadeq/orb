import { useCallback, useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { problem } from "./i18n";
import { playAfter } from "./sound";

type Options = {
  args?: Record<string, unknown>;
  /** Also read again when screen time was saved, about twice a minute. */
  live?: boolean;
};

/** Reads a command's answer, and reads it again whenever any data changes. */
export function useBackend<T>(command: string, { args, live = false }: Options = {}) {
  const key = JSON.stringify(args);
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let latest = 0;
    const read = () => {
      const request = ++latest;
      const current = () => active && request === latest;
      invoke<T>(command, key ? JSON.parse(key) : undefined).then(
        (value) => {
          if (!current()) return;
          setData(value);
          setError(null);
        },
        (reason) => current() && setError(problem(reason)),
      );
    };
    const events = live ? ["data-changed", "usage-changed"] : ["data-changed"];
    const unlisten = Promise.all(events.map((event) => listen(event, read)));
    // The first read waits for the listener, so no change can slip between.
    unlisten.then(read, read);
    return () => {
      active = false;
      unlisten.then((stops) => stops.forEach((stop) => stop()));
    };
  }, [command, key, live]);

  return { data, error };
}

/** Runs commands and keeps the last failure for the screen to show. */
export function useAction() {
  const [error, setError] = useState<string | null>(null);
  /** The answer, or nothing if it failed. */
  const ask = useCallback(async <T>(command: string, args?: Record<string, unknown>) => {
    try {
      const answer = await invoke<T>(command, args);
      playAfter(command, args);
      setError(null);
      return answer;
    } catch (reason) {
      setError(problem(reason));
    }
  }, []);
  const run = useCallback(
    async (command: string, args?: Record<string, unknown>) =>
      (await ask(command, args)) !== undefined,
    [ask],
  );
  return { run, ask, error };
}
