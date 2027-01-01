import { Icon } from "../../core/Icon";
import { tip } from "../../core/Tooltip";
import { t } from "../../core/i18n";
import { bestStreak, streak } from "./days";
import "./streak.css";

type StreakProps = { days: Set<string>; today: string };

/** The flame burns once today is done, and waits until then. */
export function Streak({ days, today }: StreakProps) {
  const now = streak(days, today);
  const best = bestStreak(days);
  return (
    <span
      className={now > 0 && days.has(today) ? "streak lit" : "streak"}
      {...tip(
        now > 0 ? t.habits.inARow(now) : t.habits.noStreak,
        ...(now > 0 && !days.has(today) ? [t.habits.stillOpen] : []),
        ...(best > 0 ? [t.habits.best(best)] : []),
      )}
    >
      <Icon name="flame" />
      {t.digits(String(now))}
    </span>
  );
}
