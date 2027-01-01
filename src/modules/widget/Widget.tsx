import { useEffect, useRef, useState, type FormEvent, type PointerEvent, type ReactNode } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { useAction, useBackend } from "../../core/backend";
import { dayName, duration } from "../../core/dates";
import { Icon } from "../../core/Icon";
import { t } from "../../core/i18n";
import { DayNotes } from "../calendar/DayNotes";
import { useReminders } from "../calendar/useReminders";
import type { DayState } from "../signals/types";
import type { DayUsage } from "../usage/types";
import "./widget.css";

type Config = { mode: "desktop" | "top" | "strip"; collapsed: boolean; isTest: boolean };
type Task = { id: number; text: string; done: boolean };

/** Pointer travel, in pixels, that turns a click on the strip into a drag. */
const DRAG_DISTANCE = 4;

export function Widget() {
  const config = useConfig();
  const { data: day, error: dayError } = useBackend<DayState>("signals_today");
  const { data: tasks, error: taskError } = useBackend<Task[]>("tasks_today");
  const { data: usage } = useBackend<DayUsage>("usage_today", { live: true });
  const { run, error: actionError } = useAction();
  const [open, setOpen] = useState(false);
  const root = useWindowSize();
  useReminders(day?.day);

  const error = actionError ?? dayError ?? taskError;
  const ready = config && day && tasks;

  if (!ready) {
    return (
      <div className="widget" ref={root}>
        {error && (
          <section className="card">
            <p role="alert">{error}</p>
          </section>
        )}
      </div>
    );
  }

  const done = day.signals.filter((signal) => signal.done).length;
  const progress = t.digits(`${done}/${day.signals.length}`);
  const isTop = config.mode === "top";
  const collapsed = isTop && config.collapsed;
  const summary = day.entered
    ? t.widget.summary(done, day.signals.length)
    : t.widget.none;

  const card = (
    <section className="card" aria-label={t.today}>
      <header data-tauri-drag-region>
        <h1>
          <button title={t.widget.open} onClick={() => void run("dashboard_open")}>
            {t.today}
          </button>
        </h1>
        {config.isTest && <span className="test">TEST</span>}
        <span className="detail" data-tauri-drag-region>
          {isTop ? summary : dayName(day.day)}
        </span>
        {isTop && (
          <button
            className="text-button"
            aria-expanded={!collapsed}
            onClick={() => void run("widget_set_collapsed", { collapsed: !collapsed })}
          >
            {collapsed ? t.widget.expand : t.widget.collapse}
          </button>
        )}
      </header>
      {!collapsed && (
        <>
          <DayNotes day={day.day} />
          {day.entered ? (
            <div className="signals">
              <ul>
                {day.signals.map(({ id, text, done }) => (
                  <Item
                    key={id}
                    text={text}
                    done={done}
                    onToggle={() => void run("signals_set_done", { id, done: !done })}
                  />
                ))}
              </ul>
              <button
                className="icon-button"
                aria-label={t.signals.edit}
                title={t.signals.edit}
                onClick={() => void run("signals_open")}
              >
                <Icon name="edit" />
              </button>
            </div>
          ) : (
            <button className="set-signals" onClick={() => void run("signals_open")}>
              <span className="mark" />
              <span>{t.signals.set}</span>
            </button>
          )}
          {tasks.length > 0 && (
            <ul className="tasks">
              {tasks.map(({ id, text, done }) => (
                <Item
                  key={id}
                  text={text}
                  done={done}
                  onToggle={() => void run("tasks_set_done", { id, done: !done })}
                />
              ))}
            </ul>
          )}
          <AddTask onAdd={(text) => run("tasks_add", { text })} />
          <footer>
            {usage && <span>{t.usage.active(duration(usage.active))}</span>}
            <button className="text-button" onClick={() => void run("day_end_open")}>
              {day.closed ? t.widget.dayEnded : t.todayPage.endDay}
            </button>
          </footer>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );

  return (
    <div className="widget" data-mode={config.mode} ref={root}>
      {config.mode !== "strip" && card}
      {config.mode === "strip" && open && card}
      {config.mode === "strip" && (
        <Strip open={open} onToggle={() => setOpen(!open)} label={summary}>
          {day.entered ? (
            day.signals.map((signal) => <Mark key={signal.id} done={signal.done} />)
          ) : (
            <span className="mark" />
          )}
          <span className="count">{day.entered ? progress : t.widget.set}</span>
        </Strip>
      )}
    </div>
  );
}

function useConfig() {
  const [config, setConfig] = useState<Config | null>(null);
  useEffect(() => {
    let active = true;
    const unlisten = listen<Config>("widget-config", (event) => setConfig(event.payload));
    void unlisten.then(async () => {
      const first = await invoke<Config>("widget_config");
      if (active) setConfig(first);
    });
    return () => {
      active = false;
      void unlisten.then((stop) => stop());
    };
  }, []);
  return config;
}

/** The window is always exactly as large as its content. */
function useWindowSize() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const observer = new ResizeObserver(() => {
      const { width, height } = element.getBoundingClientRect();
      void invoke("widget_resize", { width, height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  });
  return root;
}

function Mark({ done }: { done: boolean }) {
  return (
    <span className={done ? "mark done" : "mark"}>
      {done && (
        <svg aria-hidden="true" viewBox="0 0 16 16" width="14" height="14">
          <path d="M3 8.5 6.6 12 13 4.5" />
        </svg>
      )}
    </span>
  );
}

type ItemProps = { text: string; done: boolean; onToggle: () => void };

function Item({ text, done, onToggle }: ItemProps) {
  return (
    <li>
      <button className="item" aria-pressed={done} onClick={onToggle}>
        <Mark done={done} />
        <bdi className="text">{text}</bdi>
      </button>
    </li>
  );
}

function AddTask({ onAdd }: { onAdd: (text: string) => Promise<boolean> }) {
  const [text, setText] = useState("");
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (text.trim() && (await onAdd(text))) setText("");
  };
  return (
    <form className="add" onSubmit={(event) => void submit(event)}>
      <input
        value={text}
        maxLength={200}
        aria-label={t.widget.newTask}
        placeholder={t.widget.addTask}
        onChange={(event) => setText(event.target.value)}
      />
      <button className="primary">{t.widget.add}</button>
    </form>
  );
}

type StripProps = { open: boolean; onToggle: () => void; label: string; children: ReactNode };

/** One button that is clicked to open the list and dragged to move. */
function Strip({ open, onToggle, label, children }: StripProps) {
  const start = useRef<{ x: number; y: number } | null>(null);
  const move = (event: PointerEvent) => {
    const from = start.current;
    if (!from || Math.hypot(event.screenX - from.x, event.screenY - from.y) < DRAG_DISTANCE) return;
    start.current = null;
    // Windows takes over the mouse from here, so no click follows.
    void getCurrentWindow().startDragging();
  };
  return (
    <button
      className="strip"
      aria-expanded={open}
      aria-label={t.widget.label(label)}
      onPointerDown={(event) => {
        if (event.button === 0) start.current = { x: event.screenX, y: event.screenY };
      }}
      onPointerMove={move}
      onPointerUp={() => (start.current = null)}
      onClick={onToggle}
    >
      {children}
    </button>
  );
}
