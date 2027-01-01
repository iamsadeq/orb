import { useRef, useState } from "react";
import logo from "../../logo.svg";
// Before the sections, whose own styles come on top.
import "./dashboard.css";
import { HabitWeek } from "../habits/HabitWeek";
import { Settings } from "../settings/Settings";
import { TodayCard } from "../signals/TodayCard";
import { Board } from "../tasks/Board";
import { ScreenTime } from "../usage/ScreenTime";

/** A new section of the app is added here, in the order of the page. */
const SECTIONS = [
  { id: "today", title: "Today", Section: TodayCard },
  { id: "habits", title: "Habits", Section: HabitWeek },
  { id: "screen-time", title: "Screen time", Section: ScreenTime },
  { id: "tasks", title: "Tasks", Section: Board },
] as const;
type Place = (typeof SECTIONS)[number]["id"] | "settings";

export function Dashboard() {
  const [place, setPlace] = useState<Place>("today");
  const inSettings = place === "settings";
  const page = useRef<HTMLElement>(null);
  // The page is moving because of the menu, not because of the user.
  const jumping = useRef(false);

  const go = (id: Place) => {
    setPlace(id);
    if (id === "settings") return;
    jumping.current = true;
    requestAnimationFrame(() =>
      document.getElementById(id)?.scrollIntoView({ behavior: inSettings ? "auto" : "smooth" }),
    );
  };

  /** Marks the section the user scrolled to in the menu. */
  const follow = () => {
    const main = page.current;
    if (!main || inSettings) return;
    if (jumping.current) {
      jumping.current = false;
      return;
    }
    const atEnd = main.scrollTop + main.clientHeight >= main.scrollHeight - 2;
    const line = main.getBoundingClientRect().top + (atEnd ? main.clientHeight : 160);
    const tops = SECTIONS.map(({ id }) => ({
      id,
      top: document.getElementById(id)?.getBoundingClientRect().top ?? Infinity,
    })).filter(({ top }) => top <= line);
    const last = Math.max(...tops.map(({ top }) => top));
    const beside = tops.filter(({ top }) => top === last);
    if (beside[0] && !beside.some(({ id }) => id === place)) setPlace(beside[0].id);
  };
  const byUser = () => {
    jumping.current = false;
  };

  const link = (id: Place, title: string) => (
    <button key={id} aria-current={id === place ? "true" : undefined} onClick={() => go(id)}>
      {title}
    </button>
  );

  return (
    <div className="dashboard">
      <nav aria-label="Sections">
        <div className="brand">
          <img src={logo} alt="" width="32" height="32" />
          <span>Orb</span>
        </div>
        {SECTIONS.map(({ id, title }) => link(id, title))}
        <div className="last">{link("settings", "Settings")}</div>
      </nav>
      <main
        ref={page}
        onScrollEnd={follow}
        onWheel={byUser}
        onPointerDown={byUser}
        onKeyDown={byUser}
      >
        {inSettings && <Settings />}
        {SECTIONS.map(({ id, title, Section }) => (
          <section key={id} id={id} aria-label={title} hidden={inSettings}>
            <Section />
          </section>
        ))}
      </main>
    </div>
  );
}
