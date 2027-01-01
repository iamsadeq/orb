import { useBackend } from "../../core/backend";
import { clock } from "../../core/dates";
import { Icon } from "../../core/Icon";
import { t } from "../../core/i18n";
import { occasionsOn, type Occasion } from "./occasions";
import { plansOn, type Plan } from "./plans";
import "./day-notes.css";

type NotesProps = { occasions: Occasion[]; plans: Plan[] };

/** What is special about a day and what is planned, one line each. */
export function Notes({ occasions, plans }: NotesProps) {
  return (
    <>
      {occasions.map(({ name, nth, length }) => (
        <li key={name} className="occasion">
          <Icon name="sparkle" />
          <span>
            {name}
            {length > 1 && <small>{t.calendar.dayOf(nth, length)}</small>}
          </span>
        </li>
      ))}
      {plans.map(({ id, text, time, repeat }) => (
        <li key={id}>
          <Icon name={repeat === "never" ? "calendar" : "repeat"} />
          <span>
            {time !== null && <b>{clock(time)}</b>}
            <bdi>{text}</bdi>
          </span>
        </li>
      ))}
    </>
  );
}

/** The same for a place that only has room if there is something to say. */
export function DayNotes({ day }: { day: string }) {
  const { data: plans } = useBackend<Plan[]>("calendar_plans");
  const occasions = occasionsOn(day);
  const planned = plansOn(plans ?? [], day);
  if (occasions.length + planned.length === 0) return null;
  return (
    <ul className="day-notes">
      <Notes occasions={occasions} plans={planned} />
    </ul>
  );
}
