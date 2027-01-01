import { useBackend } from "../../core/backend";
import { t } from "../../core/i18n";
import { TaskList, timeLeft, useTasks } from "./TaskList";
import type { Task } from "./types";

/** The tasks of today, next to the signals. */
export function TodayTasks() {
  const { data: tasks, error } = useBackend<Task[]>("tasks_today");
  const actions = useTasks();
  if (!tasks) return error ? <p role="alert">{error}</p> : null;
  const done = tasks.filter((task) => task.done).length;

  return (
    <section aria-label={t.tasks.today}>
      <div className="section-head">
        <h2>{t.tasks.today}</h2>
        <span className="aside">{timeLeft(tasks)}</span>
      </div>
      {tasks.length > 0 && (
        <div
          className="task-progress"
          role="img"
          aria-label={t.tasks.progress(done, tasks.length)}
        >
          <span style={{ width: `${(done / tasks.length) * 100}%` }} />
        </div>
      )}
      <TaskList list="today" tasks={tasks} actions={actions} />
      {actions.error && <p role="alert">{actions.error}</p>}
      {actions.notice}
    </section>
  );
}
