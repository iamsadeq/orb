import { useCallback, useEffect, useState } from "react";
import { Icon } from "../../core/Icon";
import { TitleBar } from "../../core/TitleBar";
import { Tooltip } from "../../core/Tooltip";
import { useAction, useBackend } from "../../core/backend";
// Before the pages, whose own styles come on top.
import "./dashboard.css";
import { Focus } from "../focus/Focus";
import { useFocus } from "../focus/useFocus";
import { Guide } from "../guide/Guide";
import { HabitsPage } from "../habits/HabitsPage";
import { History } from "../history/History";
import { Insights } from "../insights/Insights";
import { Settings } from "../settings/Settings";
import type { DayState } from "../signals/types";
import { TasksPage } from "../tasks/TasksPage";
import { Today } from "../today/Today";
import { Palette, type Command } from "./Palette";

/** A new section of the app is added here, in the order of the menu. */
const PAGES = [
  { id: "today", title: "Today" },
  { id: "tasks", title: "Tasks" },
  { id: "habits", title: "Habits" },
  { id: "history", title: "History" },
  { id: "insights", title: "Insights" },
] as const;
const GUIDE = { id: "guide", title: "How to" } as const;
const SETTINGS = { id: "settings", title: "Settings" } as const;
type Page = (typeof PAGES)[number] | typeof GUIDE | typeof SETTINGS;

export function Dashboard() {
  const [page, setPage] = useState<Page["id"]>("today");
  /** The day the history was opened for from another page. */
  const [day, setDay] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const { data: state, error: readError } = useBackend<DayState>("signals_today");
  const { run, error: actionError } = useAction();
  const focus = useFocus();
  const error = actionError ?? readError;

  const go = (id: Page["id"]) => {
    setDay(null);
    setPage(id);
  };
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

  const link = ({ id, title }: Page) => (
    <button
      key={id}
      aria-current={id === page ? "page" : undefined}
      title={title}
      onClick={() => go(id)}
    >
      <Icon name={id} filled={id === page} />
      <span>{title}</span>
    </button>
  );

  const commands: Command[] = [
    ...[...PAGES, GUIDE, SETTINGS].map(({ id, title }) => ({
      icon: id,
      label: `Go to ${title}`,
      run: () => go(id),
    })),
    ...(next
      ? [{ icon: "play" as const, label: "Start focus", run: () => focus.start(next.id) }]
      : []),
    { icon: "edit", label: "Edit signals", run: () => void run("signals_open") },
    { icon: "night", label: "End day", run: () => void run("day_end_open") },
  ];

  return (
    <div className="dashboard">
      <TitleBar>
        {!focused && (
          <button className="command" onClick={add}>
            <Icon name="search" />
            <span>Add a task or go to a page</span>
            <kbd>Ctrl K</kbd>
          </button>
        )}
      </TitleBar>
      <div className="body" inert={focused !== undefined}>
        <nav aria-label="Pages">
          {PAGES.map(link)}
          <p className="local">
            <i />
            <span>Only on this computer</span>
          </p>
          {link(GUIDE)}
          {link(SETTINGS)}
        </nav>
        <main key={page}>
          {error && <p role="alert">{error}</p>}
          {state && page === "today" && (
            <Today
              state={state}
              run={run}
              onFocus={focus.start}
              onHabits={() => go("habits")}
            />
          )}
          {state && page === "history" && <History today={state.day} start={day} />}
          {page === "tasks" && <TasksPage onAdd={add} />}
          {page === "habits" && <HabitsPage />}
          {page === "insights" && (
            <Insights
              onDay={(day) => {
                setDay(day);
                setPage("history");
              }}
            />
          )}
          {page === "guide" && <Guide onOpen={go} />}
          {page === "settings" && <Settings />}
        </main>
      </div>
      {session && focused && (
        <Focus
          session={session}
          onChange={focus.change}
          signal={focused}
          position={`Signal ${signals.indexOf(focused) + 1} of ${signals.length}`}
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
