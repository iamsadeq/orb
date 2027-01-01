import { useAction, useBackend } from "../../core/backend";
import { calendar, type CalendarOptions, type DaySet } from "../../core/dates";
import { t } from "../../core/i18n";
import "./options.css";

const SETS: DaySet[] = ["world", "islamic", "turkey", "persian"];

/** What the user has chosen about the calendar, and a way to change one thing. */
export function useOptions() {
  const { data } = useBackend<CalendarOptions>("calendar_options");
  const { run, error } = useAction();
  const change = (part: Partial<CalendarOptions>) => {
    if (data) void run("calendar_set_options", { options: { ...data, ...part } });
  };
  return { options: data, change, error };
}

/** Every set of special days can be switched on and off. */
export function SetButtons({ onChange }: { onChange: (sets: DaySet[]) => void }) {
  return (
    <div className="set-buttons" role="group" aria-label={t.calendar.special}>
      {SETS.map((set) => {
        const isOn = calendar.sets.includes(set);
        const others = calendar.sets.filter((other) => other !== set);
        return (
          <button
            key={set}
            aria-pressed={isOn}
            onClick={() => onChange(isOn ? others : [...others, set])}
          >
            {t.calendar.sets[set]}
          </button>
        );
      })}
    </div>
  );
}
