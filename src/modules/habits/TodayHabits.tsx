import { Icon } from "../../core/Icon";
import { useAction, useBackend } from "../../core/backend";
import { addDays, dayName } from "../../core/dates";
import { t } from "../../core/i18n";
import { HabitIcon } from "./HabitIcon";
import { Streak } from "./Streak";
import type { AllHabits } from "./types";
import "./today-habits.css";

/** The habits of today, each with its streak and the last seven days. */
export function TodayHabits({ onAll }: { onAll: () => void }) {
  const { data, error: readError } = useBackend<AllHabits>("habits_all");
  const { run, error: actionError } = useAction();
  const error = actionError ?? readError;
  if (!data) return error ? <p role="alert">{error}</p> : null;

  const { today, habits } = data;
  const week = Array.from({ length: 7 }, (_, index) => addDays(today, index - 6));
  const done = habits.filter(({ days }) => days.includes(today)).length;

  return (
    <section className="today-habits" aria-label={t.habits.title}>
      <div className="section-head">
        <h2>{t.habits.title}</h2>
        {habits.length > 0 && (
          <span className="hint">
            {done === habits.length ? t.habits.allDone : t.habits.progress(done, habits.length)}
          </span>
        )}
        <button className="text-button aside" onClick={onAll}>
          {habits.length > 0 ? t.habits.all : t.habits.open}
        </button>
      </div>
      {habits.length === 0 ? (
        <button className="first-habit" onClick={onAll}>
          <Icon name="plus" />
          {t.habits.first}
        </button>
      ) : (
        <ul>
          {habits.map(({ id, name, icon, days }) => {
            const logged = new Set(days);
            const isDone = logged.has(today);
            return (
              <li key={id}>
                <button
                  aria-pressed={isDone}
                  aria-label={t.habits.today(name)}
                  onClick={() => void run("habits_set_done", { id, day: today, done: !isDone })}
                >
                  <span className="habit-mark">
                    <HabitIcon icon={icon} name={name} />
                  </span>
                  <span className="name" title={name}>
                    <bdi>{name}</bdi>
                  </span>
                  <span className="week" aria-hidden="true">
                    {week.map((day) => (
                      <i key={day} className={logged.has(day) ? "on" : ""} title={dayName(day)} />
                    ))}
                  </span>
                  <Streak days={logged} today={today} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
