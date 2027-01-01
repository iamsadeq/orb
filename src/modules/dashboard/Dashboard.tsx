import { useCallback, useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { Icon } from "../../core/Icon";
import { TitleBar } from "../../core/TitleBar";
import { Tooltip } from "../../core/Tooltip";
import { useAction, useBackend } from "../../core/backend";
import { t } from "../../core/i18n";
// Before the pages, whose own styles come on top.
import "./dashboard.css";
import { CalendarPage } from "../calendar/CalendarPage";
import { Focus } from "../focus/Focus";
import { useFocus } from "../focus/useFocus";
import { Guide } from "../guide/Guide";
import { HabitsPage } from "../habits/HabitsPage";
import { History } from "../history/History";
import { Insights } from "../insights/Insights";
import { useIsDark } from "../profile/profile";
import { ThemeSwitch } from "../profile/ThemeSwitch";
import { Settings } from "../settings/Settings";
import type { DayState } from "../signals/types";
import { TasksPage } from "../tasks/TasksPage";
import { Today } from "../today/Today";
import { Palette, type Command } from "./Palette";

/** A new section of the app is added here, in the order of the menu. */
const PAGES = ["today", "tasks", "habits", "calendar", "history", "insights"] as const;
/** At the bottom of the menu. */
const MORE = ["guide", "settings"] as const;
export type Page = (typeof PAGES | typeof MORE)[number];

export function Dashboard() {
  const [page, setPage] = useState<Page>("today");
  /** The day the history or the calendar was opened for from another page. */
  const [day, setDay] = useState<string | null>(null);
  /** How many reminders were clicked. Each opens the calendar anew. */
  const [reminders, setReminders] = useState(0);
  const [adding, setAdding] = useState(false);
  const { data: state, error: readError } = useBackend<DayState>("signals_today");
  const { run, error: actionError } = useAction();
  const focus = useFocus();
  const error = actionError ?? readError;

  const go = (id: Page, day: string | null = null) => {
    setDay(day);
    setPage(id);
  };
  useEffect(() => {
    const show = async () => {
      const wanted = await invoke<string | null>("dashboard_wanted_day");
      if (!wanted) return;
      go("calendar", wanted);
      setReminders((count) => count + 1);
    };
    const unlisten = listen("day-wanted", () => void show());
    void unlisten.then(show);
    return () => void unlisten.then((stop) => stop());
  }, []);
  const isDark = useIsDark();
  const setTheme = (theme: "light" | "dark") => void run("profile_set_theme", { theme });
  const add = useCallback(() => setAdding(true), []);
  useEffect(() => {
    const open = (event: KeyboardEvent) => {
      if (!event.ctrlKey || event.altKey || event.key.toLowerCase() !== "k") return;
      event.preventDefault();
      add();
    };
    window.addEventListener("keydown", open);
    return () => window.removeEventListener("keydown", open);
  }, [add]);

  const signals = state?.signals ?? [];
  const session = focus.session?.full ? focus.session : null;
  const focused = signals.find((signal) => signal.id === session?.signal && !signal.done);
  const next = signals.find((signal) => !signal.done);

  const link = (id: Page) => (
    <button
      key={id}
      aria-current={id === page ? "page" : undefined}
      title={t.pages[id]}
      onClick={() => go(id)}
    >
      <Icon name={id} filled={id === page} />
      <span>{t.pages[id]}</span>
    </button>
  );

  const commands: Command[] = [
    ...[...PAGES, ...MORE].map((id) => ({
      icon: id,
      label: t.palette.goTo(t.pages[id]),
      run: () => go(id),
    })),
    ...(next
      ? [{ icon: "play" as const, label: t.todayPage.focus, run: () => focus.start(next.id) }]
      : []),
    { icon: "edit", label: t.signals.edit, run: () => void run("signals_open") },
    { icon: "night", label: t.todayPage.endDay, run: () => void run("day_end_open") },
    {
      icon: isDark ? "light" : "dark",
      label: isDark ? t.menu.toLight : t.menu.toDark,
      run: () => setTheme(isDark ? "light" : "dark"),
    },
  ];

  return (
    <div className="dashboard">
      <TitleBar>
        {!focused && (
          <button className="command" onClick={add}>
            <Icon name="search" />
            <span>{t.palette.open}</span>
            <kbd>Ctrl K</kbd>
          </button>
        )}
      </TitleBar>
      <div className="body" inert={focused !== undefined}>
        <nav aria-label={t.menu.label}>
          {PAGES.map(link)}
          <ThemeSwitch onChange={setTheme} />
          <p className="local">
            <i />
            <span>{t.menu.local}</span>
          </p>
          {MORE.map(link)}
        </nav>
        <main key={page}>
          {error && <p role="alert">{error}</p>}
          {state && page === "today" && (
            <Today
              state={state}
              run={run}
              onFocus={focus.start}
              onHabits={() => go("habits")}
              onDay={(day) => go("calendar", day)}
            />
          )}
          {state && page === "calendar" && (
            <CalendarPage key={reminders} today={state.day} start={day} />
          )}
          {state && page === "history" && <History today={state.day} start={day} />}
          {page === "tasks" && <TasksPage onAdd={add} />}
          {page === "habits" && <HabitsPage />}
          {page === "insights" && <Insights onDay={(day) => go("history", day)} />}
          {page === "guide" && <Guide onOpen={go} />}
          {page === "settings" && <Settings />}
        </main>
      </div>
      {session && focused && (
        <Focus
          session={session}
          onChange={focus.change}
          signal={focused}
          position={t.signals.position(signals.indexOf(focused) + 1, signals.length)}
          onDone={async () => {
            if (await run("signals_set_done", { id: focused.id, done: true })) {
              focus.change(null);
              go("today");
            }
          }}
        />
      )}
      {adding && <Palette commands={commands} onClose={() => setAdding(false)} />}
      <Tooltip />
    </div>
  );
}
