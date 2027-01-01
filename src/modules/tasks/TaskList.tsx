import { useState, type DragEvent, type FormEvent } from "react";
import { Check } from "../../core/Check";
import { EditText } from "../../core/EditText";
import { Icon, IconButton } from "../../core/Icon";
import { useUndo } from "../../core/Undo";
import { duration, useAction } from "../../core/backend";
import { LISTS, type List, type Task } from "./types";
import "./task-list.css";

const MAX_LENGTH = 200;
const MINUTES = [5, 10, 15, 20, 30, 45, 60, 90, 120, 180, 240];

/** Everything that can be done to a task, and what to show about it. */
export function useTasks() {
  const { run, error } = useAction();
  const { notice, offer } = useUndo();
  const remove = async (id: number) => {
    if (await run("tasks_set_deleted", { id, deleted: true }))
      offer("Task deleted", () => void run("tasks_set_deleted", { id, deleted: false }));
  };
  const move = (id: number, list: List, before: number | null = null) =>
    void run("tasks_move", { id, list, before });
  return { run, error, notice, move, remove };
}
type Tasks = ReturnType<typeof useTasks>;

/** "1 h 20 min left", as far as the tasks have a time. */
export function timeLeft(tasks: Task[]) {
  const open = tasks.filter((task) => !task.done);
  if (open.length === 0) return tasks.length > 0 ? "All done" : "";
  const minutes = open.reduce((sum, task) => sum + (task.minutes ?? 0), 0);
  return minutes > 0 ? `${duration(minutes)} left` : `${open.length} left`;
}

/** Where a dragged task would land: in front of another one, or at the end. */
export type Target = { list: List; before: number | null };
export type Drag = {
  dragged: number | null;
  target: Target | null;
  start: (id: number) => void;
  over: (event: DragEvent, target: Target) => void;
  end: () => void;
};

type TaskListProps = { list: List; tasks: Task[]; actions: Tasks; drag?: Drag };

export function TaskList({ list, tasks, actions, drag }: TaskListProps) {
  return (
    <div className="task-list">
      <ul>
        {tasks.map((task) => (
          <TaskRow key={task.id} list={list} task={task} actions={actions} drag={drag} />
        ))}
      </ul>
      <AddTask list={list} onAdd={(text) => actions.run("tasks_add", { text, list })} />
    </div>
  );
}

type TaskRowProps = Omit<TaskListProps, "tasks"> & { task: Task };

function TaskRow({ list, task, actions, drag }: TaskRowProps) {
  const [editing, setEditing] = useState(false);
  const { id, text, done, minutes } = task;
  const { run, move, remove } = actions;
  const place = LISTS.findIndex((other) => other.list === list);
  const [previous, next] = [LISTS[place - 1], LISTS[place + 1]];
  const isTarget = drag?.target?.before === id && drag.dragged !== id;

  if (editing)
    return (
      <li className="task">
        <EditText
          text={text}
          label="Task"
          maxLength={MAX_LENGTH}
          onDone={(changed) => {
            setEditing(false);
            if (changed !== null && changed !== text) void run("tasks_edit", { id, text: changed });
          }}
        />
      </li>
    );

  return (
    <li
      className={["task", isTarget && "target", drag?.dragged === id && "dragged"]
        .filter(Boolean)
        .join(" ")}
      draggable={drag !== undefined && !done}
      onDragStart={(event) => {
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", "");
        drag?.start(id);
      }}
      onDragEnd={drag?.end}
      onDragOver={(event) => drag?.over(event, { list, before: id })}
    >
      <button
        className="toggle"
        aria-pressed={done}
        onClick={() => void run("tasks_set_done", { id, done: !done })}
      >
        <Check done={done} />
        <span>{text}</span>
      </button>
      <span className="row-actions">
        {!done && previous && (
          <IconButton
            icon="left"
            label={`Move to ${previous.title.toLowerCase()}`}
            onClick={() => move(id, previous.list)}
          />
        )}
        {!done && next && (
          <IconButton
            icon="right"
            label={`Move to ${next.title.toLowerCase()}`}
            onClick={() => move(id, next.list)}
          />
        )}
        {!done && <IconButton icon="edit" label="Edit" onClick={() => setEditing(true)} />}
        <IconButton icon="remove" label="Delete" onClick={() => void remove(id)} />
      </span>
      <select
        className={minutes === null ? "minutes none" : "minutes"}
        aria-label={`Time for ${text}`}
        title="How long will it take?"
        value={minutes ?? ""}
        onChange={(event) =>
          void run("tasks_set_minutes", { id, minutes: Number(event.target.value) || null })
        }
      >
        <option value="">No time</option>
        {[...new Set([...MINUTES, ...(minutes ? [minutes] : [])])]
          .sort((a, b) => a - b)
          .map((value) => (
            <option key={value} value={value}>
              {duration(value)}
            </option>
          ))}
      </select>
    </li>
  );
}

type AddTaskProps = { list: List; onAdd: (text: string) => Promise<boolean> };

/** Stays open after Enter, so that several tasks can be written in a row. */
function AddTask({ list, onAdd }: AddTaskProps) {
  const [text, setText] = useState<string | null>(null);

  if (text === null)
    return (
      <button className="add-task" onClick={() => setText("")}>
        <Icon name="plus" />
        Add a task
      </button>
    );

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (text.trim() && (await onAdd(text))) setText("");
  };
  return (
    <form className="task" onSubmit={(event) => void submit(event)}>
      <input
        className="edit-text"
        autoFocus
        aria-label={`New task, ${list}`}
        placeholder="Like: Edit photos 30m"
        maxLength={MAX_LENGTH}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => event.key === "Escape" && setText(null)}
        onBlur={() => {
          if (text.trim()) void onAdd(text);
          setText(null);
        }}
      />
    </form>
  );
}
