import { Icon } from "../../core/Icon";
import { tip } from "../../core/Tooltip";
import { bestStreak, streak } from "./days";
import "./streak.css";

type StreakProps = { days: Set<string>; today: string };

/** The flame burns once today is done, and waits until then. */
export function Streak({ days, today }: StreakProps) {
  const now = streak(days, today);
  const best = bestStreak(days);
  const inDays = (count: number) => `${count} ${count === 1 ? "day" : "days"}`;
  return (
    <span
      className={now > 0 && days.has(today) ? "streak lit" : "streak"}
      {...tip(
        now > 0 ? `${inDays(now)} in a row` : "No streak yet",
        ...(now > 0 && !days.has(today) ? ["Still open today"] : []),
        ...(best > 0 ? [`Best: ${inDays(best)}`] : []),
      )}
    >
      <Icon name="flame" />
      {now}
    </span>
  );
}
