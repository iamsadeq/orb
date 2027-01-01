import { useState, type FormEvent } from "react";
import { calendar, clock, minutesOf } from "../../core/dates";
import { Icon } from "../../core/Icon";
import { t } from "../../core/i18n";
import { REPEATS, type Plan, type Repeat } from "./plans";

type PlanFormProps = {
  day: string;
  /** The one to change, or nothing for a new one. */
  plan: Plan | null;
  run: (command: string, args?: Record<string, unknown>) => Promise<boolean>;
  onDone: () => void;
};

export function PlanForm({ day, plan, run, onDone }: PlanFormProps) {
  const [text, setText] = useState(plan?.text ?? "");
  const [time, setTime] = useState(plan?.time != null ? clock(plan.time) : "");
  const [repeat, setRepeat] = useState<Repeat>(plan?.repeat ?? "never");
  const minutes = time.trim() ? minutesOf(time) : null;
  const isWrong = time.trim() !== "" && minutes === null;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!text.trim() || isWrong) return;
    // A repeated plan keeps the day and the calendar it began with.
    const start = plan ? { day: plan.day, calendar: plan.calendar } : { day, calendar: calendar.main };
    const saved = await run("calendar_save", {
      id: plan?.id ?? null,
      plan: { ...start, time: minutes, text, repeat },
    });
    if (!saved) return;
    setText("");
    setTime("");
    setRepeat("never");
    onDone();
  };

  return (
    <form
      className="plan-form"
      onSubmit={(event) => void submit(event)}
      onKeyDown={(event) => event.key === "Escape" && onDone()}
    >
      <input
        aria-label={t.calendar.what}
        placeholder={t.calendar.what}
        autoFocus={plan !== null}
        maxLength={200}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <div>
        <input
          className="time"
          aria-label={t.calendar.time}
          aria-invalid={isWrong}
          placeholder={t.calendar.time}
          title={t.calendar.time}
          maxLength={5}
          value={time}
          onChange={(event) => setTime(event.target.value)}
          onBlur={() => minutes !== null && setTime(clock(minutes))}
        />
        <select
          aria-label={t.calendar.repeat[repeat]}
          value={repeat}
          onChange={(event) => setRepeat(event.target.value as Repeat)}
        >
          <button type="button">
            <Icon name="repeat" />
            {t.calendar.repeat[repeat]}
          </button>
          {REPEATS.map((choice) => (
            <option key={choice} value={choice}>
              {t.calendar.repeat[choice]}
            </option>
          ))}
        </select>
        {plan && (
          <button type="button" className="secondary" onClick={onDone}>
            {t.cancel}
          </button>
        )}
        <button className="primary" disabled={!text.trim() || isWrong}>
          {plan ? t.save : t.calendar.add}
        </button>
      </div>
    </form>
  );
}
