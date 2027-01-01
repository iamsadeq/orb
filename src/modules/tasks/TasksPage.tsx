import { useState } from "react";
import { Icon } from "../../core/Icon";
import { PageHead } from "../../core/PageHead";
import { useBackend } from "../../core/backend";
import { t } from "../../core/i18n";
import { TaskList, timeLeft, useTasks, type Drag, type Target } from "./TaskList";
import { LISTS, type List, type Task } from "./types";

export function TasksPage({ onAdd }: { onAdd: () => void }) {
  const { data: board, error } = useBackend<Record<List, Task[]>>("tasks_board");
  const actions = useTasks();
  const [dragged, setDragged] = useState<number | null>(null);
  const [target, setTarget] = useState<Target | null>(null);
  if (!board) return error ? <p role="alert">{error}</p> : null;

  const drag: Drag = {
    dragged,
    target,
    start: setDragged,
    over: (event, place) => {
      if (dragged === null) return;
      event.preventDefault();
      event.stopPropagation();
      setTarget(place);
    },
    end: () => {
      setDragged(null);
      setTarget(null);
    },
  };
  const open = board.today.filter((task) => !task.done).length;

  return (
    <div>
      <PageHead title={t.pages.tasks} detail={t.tasks.openToday(open)}>
        <button className="primary button" onClick={onAdd}>
          <Icon name="plus" />
          {t.tasks.fresh}
        </button>
      </PageHead>
      <div className="task-columns">
        {LISTS.map((list) => (
          <section
            key={list}
            aria-label={t.tasks.lists[list].title}
            className={
              target?.list === list && target.before === null ? "task-column target" : "task-column"
            }
            onDragOver={(event) => drag.over(event, { list, before: null })}
            onDrop={(event) => {
              event.preventDefault();
              if (dragged !== null && target && target.before !== dragged)
                actions.move(dragged, target.list, target.before);
              drag.end();
            }}
          >
            <div className="section-head">
              <h2>{t.tasks.lists[list].title}</h2>
              <span className="aside">{timeLeft(board[list])}</span>
            </div>
            {board[list].length === 0 && <p className="hint">{t.tasks.lists[list].empty}</p>}
            <TaskList list={list} tasks={board[list]} actions={actions} drag={drag} />
          </section>
        ))}
      </div>
      {actions.error && <p role="alert">{actions.error}</p>}
      {actions.notice}
    </div>
  );
}
