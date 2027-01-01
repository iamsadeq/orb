import type { ReactNode } from "react";
import { Icon, type IconName } from "../../core/Icon";
import { Orb } from "../../core/Orb";
import { PageHead } from "../../core/PageHead";
import { useName, withName } from "../profile/profile";
import "./guide.css";

/** The pages a topic can lead to. */
type Target = "today" | "tasks" | "habits" | "history" | "insights" | "settings";

const DAY = [
  {
    lit: 0,
    title: "Morning",
    text: "Orb asks for your 3 signals: the three things you want to finish today.",
  },
  {
    lit: 1,
    title: "During the day",
    text: "Tick a signal on the widget or on the Today page. Every finished signal lights an arc.",
  },
  {
    lit: 2,
    title: "When you need quiet",
    text: "Start focus. One signal, one timer, and a small timer in the corner of your screen.",
  },
  {
    lit: 3,
    title: "Evening",
    text: "End day: move what is open to tomorrow, tick your habits, then shut down or sleep.",
  },
];

type Topic = {
  icon: IconName;
  title: string;
  page?: { id: Target; label: string };
  text: ReactNode;
};

const TOPICS: Topic[] = [
  {
    icon: "tasks",
    title: "Write a task quickly",
    page: { id: "tasks", label: "Open tasks" },
    text: (
      <>
        <p>
          Press <kbd>Ctrl K</kbd> anywhere in Orb, write the task and press <kbd>Enter</kbd>. A time
          at the end is understood: <b>Edit photos 30m</b>, <b>Report 1h 30m</b>.
        </p>
        <p>
          On the Tasks page you drag tasks between Today, This week and Later. Click the time of a
          task to change it.
        </p>
      </>
    ),
  },
  {
    icon: "play",
    title: "Focus on one signal",
    page: { id: "today", label: "Open today" },
    text: (
      <>
        <p>
          Press Start focus on the Today page. The timer starts at 25 minutes; use −5 and +5 to
          change it, and Orb remembers your choice.
        </p>
        <p>
          The small timer stays in front of every window. Drag it where you like. Move the mouse
          over it to finish the signal, open Orb or leave.
        </p>
      </>
    ),
  },
  {
    icon: "flame",
    title: "Habits and streaks",
    page: { id: "habits", label: "Open habits" },
    text: (
      <>
        <p>
          A streak counts the days in a row. The flame is lit when today is done. Until the day
          ends, an open day breaks nothing.
        </p>
        <p>
          Did you forget to tick a day? Click its tile on the Habits page. Move the mouse over a
          habit to change its icon, rename it or archive it.
        </p>
      </>
    ),
  },
  {
    icon: "history",
    title: "Screen time",
    page: { id: "history", label: "Open history" },
    text: (
      <>
        <p>
          Orb counts the app in front of you. After 5 minutes without keyboard, mouse or sound it
          counts as idle. A locked or sleeping computer is not counted.
        </p>
        <p>
          Apps belong to five groups: Create, Code, Browse, Chat and Other. If a guess is wrong, use
          Change groups. History shows every past day.
        </p>
      </>
    ),
  },
  {
    icon: "insights",
    title: "Look back at your week",
    page: { id: "insights", label: "Open insights" },
    text: (
      <p>
        Insights compares your last seven days with the seven before. Click a day to open it. Save
        as image makes a card with your signals, without the names of your apps.
      </p>
    ),
  },
  {
    icon: "widget",
    title: "The widget",
    page: { id: "settings", label: "Open settings" },
    text: (
      <p>
        It can sit on the desktop behind your windows, stay on top of them, or hide in a narrow
        strip on the right edge. Choose in the settings, and drag it where you like.
      </p>
    ),
  },
  {
    icon: "night",
    title: "Shutting down",
    page: { id: "settings", label: "Open settings" },
    text: (
      <p>
        If your day is not ended yet, Windows asks before it shuts down. You can always shut down
        anyway. Orb never closes a program by force, so unsaved work is safe.
      </p>
    ),
  },
  {
    icon: "lock",
    title: "Your data",
    page: { id: "settings", label: "Open settings" },
    text: (
      <p>
        Everything stays on this computer. Orb never goes online and has no account. It saves which
        app was open and for how long, never window titles, websites or what you type. A backup is
        made every day, and you can go back to one in the settings.
      </p>
    ),
  },
];

const KEYS = [
  { keys: ["Ctrl", "K"], text: "Add a task or go to a page" },
  { keys: ["Enter"], text: "Add the task and write the next one" },
  { keys: ["Esc"], text: "Close without saving" },
  { keys: ["↑", "↓", "←", "→"], text: "Walk over the days of a habit" },
];

export function Guide({ onOpen }: { onOpen: (page: Target) => void }) {
  return (
    <div className="guide">
      <PageHead title="How to" detail={withName("A day with Orb in four steps", useName())} />
      <ol>
        {DAY.map(({ lit, title, text }) => (
          <li key={title}>
            <Orb done={[lit > 0, lit > 1, lit > 2]} />
            <h2>{title}</h2>
            <p>{text}</p>
          </li>
        ))}
      </ol>
      <div className="pair">
        <section aria-label="Topics">
          <h2>Good to know</h2>
          {TOPICS.map(({ icon, title, page, text }) => (
            <details key={title} name="guide">
              <summary>
                <Icon name={icon} />
                <span>{title}</span>
                <Icon name="right" />
              </summary>
              <div>
                {text}
                {page && (
                  <button className="text-button" onClick={() => onOpen(page.id)}>
                    {page.label}
                  </button>
                )}
              </div>
            </details>
          ))}
        </section>
        <section aria-label="Keys">
          <h2>Keys</h2>
          <ul>
            {KEYS.map(({ keys, text }) => (
              <li key={text}>
                <span>{text}</span>
                <span>
                  {keys.map((key) => (
                    <kbd key={key}>{key}</kbd>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
