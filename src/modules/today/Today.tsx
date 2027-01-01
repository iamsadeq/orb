import { Icon } from "../../core/Icon";
import { PageHead } from "../../core/PageHead";
import { dayName } from "../../core/dates";
import { t } from "../../core/i18n";
import { DayCard } from "../calendar/DayCard";
import { TodayHabits } from "../habits/TodayHabits";
import { greeting, useName } from "../profile/profile";
import { SignalsCard } from "../signals/SignalsCard";
import type { DayState } from "../signals/types";
import { TodayTasks } from "../tasks/TodayTasks";
import { ScreenTime } from "../usage/ScreenTime";

type TodayProps = {
  state: DayState;
  run: (command: string, args?: Record<string, unknown>) => Promise<boolean>;
  onFocus: (signal: number) => void;
  onHabits: () => void;
  onDay: (day: string) => void;
};

export function Today({ state, run, onFocus, onHabits, onDay }: TodayProps) {
  const { day, entered, closed, signals } = state;
  const done = signals.filter((signal) => signal.done).length;
  const next = signals.find((signal) => !signal.done);
  const name = useName();
  const detail = !entered
    ? t.todayPage.none
    : next
      ? t.signals.progress(done, signals.length)
      : t.todayPage.allDone(signals.length);

  return (
    <div>
      <PageHead title={greeting(name)} detail={`${dayName(day)}${t.comma}${detail}`}>
        {next && (
          <button className="secondary button" onClick={() => onFocus(next.id)}>
            <Icon name="play" />
            {t.todayPage.focus}
          </button>
        )}
        <button
          className={entered && !closed ? "primary button" : "secondary button"}
          onClick={() => void run("day_end_open")}
        >
          {closed ? t.todayPage.changeDay : t.todayPage.endDay}
        </button>
      </PageHead>
      <div className="pair">
        <SignalsCard state={state} run={run} onFocus={onFocus} />
        <div className="beside">
          <TodayTasks />
          <DayCard today={day} onDay={onDay} />
        </div>
      </div>
      <TodayHabits onAll={onHabits} />
      <ScreenTime day={day} />
    </div>
  );
}
