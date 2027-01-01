import { useBackend } from "../../core/backend";
import { addDays, daysBetween, monthYear, numbersOf, weekdayName, weekOf } from "../../core/dates";
import { t } from "../../core/i18n";
import { Notes } from "./DayNotes";
import { occasionsOn } from "./occasions";
import { comingUp, plansOn, type Plan } from "./plans";
import "./day-card.css";

/** What is further away than this, in days, is not news yet. */
const SOON = 14;

type DayCardProps = { today: string; onDay: (day: string) => void };

/** This week, what today is, and what comes next. */
export function DayCard({ today, onDay }: DayCardProps) {
  const { data } = useBackend<Plan[]>("calendar_plans");
  const plans = data ?? [];
  const first = weekOf(today);
  const occasions = occasionsOn(today);
  const planned = plansOn(plans, today);
  const [next] = comingUp(plans, today, 1, SOON);

  return (
    <section className="day-card" aria-label={t.pages.calendar}>
      <div className="section-head">
        <h2>{monthYear(today)}</h2>
        <button className="text-button aside" onClick={() => onDay(today)}>
          {t.calendar.open}
        </button>
      </div>
      <div className="week">
        {[0, 1, 2, 3, 4, 5, 6].map((index) => {
          const day = addDays(first, index);
          return (
            <button
              key={day}
              aria-current={day === today ? "date" : undefined}
              onClick={() => onDay(day)}
            >
              <span>{weekdayName(day, "short")}</span>
              <strong>{t.digits(String(numbersOf(day).day))}</strong>
              <span className="marks">
                {occasionsOn(day).length > 0 && <i className="special" />}
                {plansOn(plans, day).length > 0 && <i />}
              </span>
            </button>
          );
        })}
      </div>
      <ul className="day-notes">
        <Notes occasions={occasions} plans={planned} />
        {next && (
          <li className="next">
            <span className="when">{t.calendar.inDays(daysBetween(today, next.day))}</span>
            <button className="text-button" onClick={() => onDay(next.day)}>
              <bdi>{next.occasions[0]?.name ?? next.plans[0]!.text}</bdi>
            </button>
          </li>
        )}
      </ul>
    </section>
  );
}
