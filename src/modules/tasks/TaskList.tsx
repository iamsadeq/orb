import { useState, type DragEvent, type FormEvent } from "react";
import { Check } from "../../core/Check";
import { EditText } from "../../core/EditText";
import { Icon, IconButton } from "../../core/Icon";
import { useUndo } from "../../core/Undo";
import { useAction, useBackend } from "../../core/backend";
import { duration } from "../../core/dates";
import { t } from "../../core/i18n";
import { LIMITS, type DayState } from "../signals/types";
import { LISTS, type List, type Task } from "./types";
import "./task-list.css";

const MAX_LENGTH = 200;
const MINUTES = [5, 10, 15, 20, 30, 45, 60, 90, 120, 180, 240];

/** Everything that can be done to a task, and what to show about it. */
export function useTasks() {
  const { run, ask, error } = useAction();
  const { notice, offer } = useUndo();
  const { data: day } = useBackend<DayState>("signals_today");
  const remove = async (id: number) => {
    if (await run("tasks_set_deleted", { id, deleted: true }))
      offer(t.tasks.deleted, () => void run("tasks_set_deleted", { id, deleted: false }));
  };
  const move = (id: number, list: List, before: number | null = null) =>
    void run("tasks_move", { id, list, before });

  /** A full day is no dead end: one more signal is one click away. */
  const toSignal = async (id: number) => {
    const signal = await ask<number | null>("tasks_to_signal", { id });
    if (typeof signal === "number") {
      offer(t.signals.isSignal, () => void run("tasks_from_signal", { signal, task: id }));
    } else if (signal === null && day) {
      const limit = Math.max(day.limit, day.signals.length);
      const isMost = limit >= Math.max(...LIMITS);
      const allow = async () => {
        if (await run("signals_set_limit", { limit: limit + 1 })) void toSignal(id);
      };
      if (isMost) offer(t.signals.most(limit));
      else offer(t.signals.full(limit), () => void allow(), t.signals.allow(limit + 1));
    }
  };
  return { run, error, notice, move, remove, toSignal };
}
type Tasks = ReturnType<typeof useTasks>;

/** "1 h 20 min left", as far as the tasks have a time. */
export function timeLeft(tasks: Task[]) {
  const open = tasks.filter((task) => !task.done);
  if (open.length === 0) return tasks.length > 0 ? t.tasks.allDone : "";
  const minutes = open.reduce((sum, task) => sum + (task.minutes ?? 0), 0);
  return t.tasks.left(minutes > 0 ? duration(minutes) : String(open.length));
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
  const { run, move, remove, toSignal } = actions;
  const place = LISTS.indexOf(list);
  const [previous, next] = [LISTS[place - 1], LISTS[place + 1]];
  const isTarget = drag?.target?.before === id && drag.dragged !== id;

  if (editing)
    return (
      <li className="task">
        <EditText
          text={text}
          label={t.tasks.task}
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
        <span>
          <bdi>{text}</bdi>
        </span>
      </button>
      <span className="row-actions">
        {!done && (
          <IconButton
            icon="signal"
            label={t.signals.fromTask}
            onClick={() => void toSignal(id)}
          />
        )}
        {!done && previous && (
          <IconButton
            icon="left"
            label={t.tasks.lists[previous].move}
            onClick={() => move(id, previous)}
          />
        )}
        {!done && next && (
          <IconButton
            icon="right"
            label={t.tasks.lists[next].move}
            onClick={() => move(id, next)}
          />
        )}
        {!done && <IconButton icon="edit" label={t.edit} onClick={() => setEditing(true)} />}
        <IconButton icon="remove" label={t.delete} onClick={() => void remove(id)} />
      </span>
      <select
        className={minutes === null ? "minutes none" : "minutes"}
        aria-label={t.tasks.time(text)}
        title={t.tasks.howLong}
        value={minutes ?? ""}
        onChange={(event) =>
          void run("tasks_set_minutes", { id, minutes: Number(event.target.value) || null })
        }
      >
        <option value="">{t.tasks.noTime}</option>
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
        {t.tasks.add}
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
        aria-label={`${t.tasks.fresh}${t.comma}${t.tasks.lists[list].title}`}
        placeholder={t.tasks.example}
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
