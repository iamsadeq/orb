import { useCallback, useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";

/** Reads a command's answer, and reads it again whenever any data changes. */
export function useBackend<T>(command: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let latest = 0;
    const read = () => {
      const request = ++latest;
      const current = () => active && request === latest;
      invoke<T>(command).then(
        (value) => {
          if (!current()) return;
          setData(value);
          setError(null);
        },
        (reason) => current() && setError(String(reason)),
      );
    };
    const unlisten = listen("data-changed", read);
    // The first read waits for the listener, so no change can slip between.
    unlisten.then(read, read);
    return () => {
      active = false;
      unlisten.then((stop) => stop());
    };
  }, [command]);

  return { data, error };
}

/** Runs commands and keeps the last failure for the screen to show. */
export function useAction() {
  const [error, setError] = useState<string | null>(null);
  const run = useCallback(async (command: string, args?: Record<string, unknown>) => {
    try {
      await invoke(command, args);
      setError(null);
      return true;
    } catch (reason) {
      setError(String(reason));
      return false;
    }
  }, []);
  return { run, error };
}

/** "2027-01-01" becomes "Friday, January 1". */
export function dayName(day: string) {
  return new Date(`${day}T00:00:00`).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}
