import { Icon, type IconName } from "../../core/Icon";
import { Orb } from "../../core/Orb";
import { PageHead } from "../../core/PageHead";
import { t } from "../../core/i18n";
import { useName, withName } from "../profile/profile";
import "./guide.css";

const DAY = ["morning", "day", "focus", "evening"] as const;

/** The pages a topic can lead to. */
type Target = "today" | "tasks" | "habits" | "calendar" | "history" | "insights" | "settings";
type Topic = { topic: keyof typeof t.guide.topics; icon: IconName; page: Target };

const TOPICS: Topic[] = [
  { topic: "task", icon: "tasks", page: "tasks" },
  { topic: "signal", icon: "signal", page: "tasks" },
  { topic: "focus", icon: "play", page: "today" },
  { topic: "habits", icon: "flame", page: "habits" },
  { topic: "calendar", icon: "calendar", page: "calendar" },
  { topic: "time", icon: "history", page: "history" },
  { topic: "week", icon: "insights", page: "insights" },
  { topic: "widget", icon: "widget", page: "settings" },
  { topic: "shutdown", icon: "night", page: "settings" },
  { topic: "data", icon: "lock", page: "settings" },
];

const KEYS = [
  { keys: ["Ctrl", "K"], does: "add" },
  { keys: ["Enter"], does: "enter" },
  { keys: ["Esc"], does: "escape" },
  { keys: ["↑", "↓", "←", "→"], does: "arrows" },
] as const;

/** "[Enter]" is a key and "*Report 30m*" an example. */
function marked(text: string) {
  return text.split(/(\[[^\]]+\]|\*[^*]+\*)/).map((part, index) => {
    if (index % 2 === 0) return part;
    const inside = part.slice(1, -1);
    return part.startsWith("[") ? <kbd key={index}>{inside}</kbd> : <b key={index}>{inside}</b>;
  });
}

export function Guide({ onOpen }: { onOpen: (page: Target) => void }) {
  return (
    <div className="guide">
      <PageHead title={t.pages.guide} detail={withName(t.guide.detail, useName())} />
      <ol>
        {DAY.map((step, lit) => (
          <li key={step}>
            <Orb done={[lit > 0, lit > 1, lit > 2]} />
            <h2>{t.guide.steps[step].title}</h2>
            <p>{t.guide.steps[step].text}</p>
          </li>
        ))}
      </ol>
      <div className="pair">
        <section aria-label={t.guide.topicsTitle}>
          <h2>{t.guide.topicsTitle}</h2>
          {TOPICS.map(({ topic, icon, page }) => (
            <details key={topic} name="guide">
              <summary>
                <Icon name={icon} />
                <span>{t.guide.topics[topic].title}</span>
                <Icon name="right" />
              </summary>
              <div>
                {t.guide.topics[topic].text.map((paragraph) => (
                  <p key={paragraph}>{marked(paragraph)}</p>
                ))}
                <button className="text-button" onClick={() => onOpen(page)}>
                  {t.guide.open(t.pages[page])}
                </button>
              </div>
            </details>
          ))}
        </section>
        <section aria-label={t.guide.keysTitle}>
          <h2>{t.guide.keysTitle}</h2>
          <ul>
            {KEYS.map(({ keys, does }) => (
              <li key={does}>
                <span>{t.guide.keys[does]}</span>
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
