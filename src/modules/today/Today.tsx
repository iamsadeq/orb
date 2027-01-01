import { Icon } from "../../core/Icon";
import { PageHead } from "../../core/PageHead";
import { dayName } from "../../core/backend";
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
};

export function Today({ state, run, onFocus, onHabits }: TodayProps) {
  const { day, entered, closed, signals } = state;
  const done = signals.filter((signal) => signal.done).length;
  const next = signals.find((signal) => !signal.done);
  const name = useName();
  const all = ["the signal is done", "both signals are done", "all three signals are done"];
  const detail = !entered
    ? "with no signals yet"
    : next
      ? `with ${done} of ${signals.length} signals done`
      : `and ${all[signals.length - 1]}`;

  return (
    <div>
      <PageHead title={greeting(name)} detail={`${dayName(day)}, ${detail}`}>
        {next && (
          <button className="secondary button" onClick={() => onFocus(next.id)}>
            <Icon name="play" />
            Start focus
          </button>
        )}
        <button
          className={entered && !closed ? "primary button" : "secondary button"}
          onClick={() => void run("day_end_open")}
        >
          {closed ? "Day ended, change it" : "End day"}
        </button>
      </PageHead>
      <div className="pair">
        <SignalsCard state={state} run={run} onFocus={onFocus} />
        <TodayTasks />
      </div>
      <TodayHabits onAll={onHabits} />
      <ScreenTime day={day} />
    </div>
  );
}
