import { useState, type DragEvent, type FormEvent } from "react";
import { EditText } from "../../core/EditText";
import { IconButton } from "../../core/Icon";
import { useUndo } from "../../core/Undo";
import { useAction, useBackend } from "../../core/backend";
import "./board.css";

type Task = { id: number; text: string; done: boolean };
type List = "today" | "week" | "later";

const COLUMNS = [
  { list: "today", title: "Today", empty: "Nothing else for today" },
  { list: "week", title: "This week", empty: "Nothing planned" },
  { list: "later", title: "Later", empty: "Nothing waiting" },
] as const;

/** Where a dragged card would land: in front of a card, or at the end. */
type Target = { list: List; before: number | null };

export function Board() {
  const { data: board, error: readError } = useBackend<Record<List, Task[]>>("tasks_board");
  const { run, error: actionError } = useAction();
  const { notice, offer } = useUndo();
  const [text, setText] = useState("");
  const [editing, setEditing] = useState<number | null>(null);
  const [dragged, setDragged] = useState<number | null>(null);
  const [target, setTarget] = useState<Target | null>(null);
  const error = actionError ?? readError;
  if (!board) return error ? <p role="alert">{error}</p> : null;

  const add = async (event: FormEvent) => {
    event.preventDefault();
    if (text.trim() && (await run("tasks_add", { text }))) setText("");
  };
  const move = (id: number, list: List, before: number | null = null) =>
    void run("tasks_move", { id, list, before });
  const remove = async (id: number) => {
    if (await run("tasks_set_deleted", { id, deleted: true }))
      offer("Task deleted", () => void run("tasks_set_deleted", { id, deleted: false }));
  };
  const over = (event: DragEvent, list: List, before: number | null) => {
    if (dragged === null) return;
    event.preventDefault();
    event.stopPropagation();
    setTarget({ list, before });
  };
  const drop = (event: DragEvent) => {
    event.preventDefault();
    if (dragged !== null && target && target.before !== dragged)
      move(dragged, target.list, target.before);
    setDragged(null);
    setTarget(null);
  };

  return (
    <div className="board">
      <h2>Tasks</h2>
      <form className="field-row" onSubmit={(event) => void add(event)}>
        <input
          value={text}
          maxLength={200}
          aria-label="New task"
          placeholder="Add a task for today"
          onChange={(event) => setText(event.target.value)}
        />
        <button className="primary">Add</button>
      </form>
      <div className="columns">
        {COLUMNS.map(({ list, title, empty }, index) => {
          const previous = COLUMNS[index - 1];
          const next = COLUMNS[index + 1];
          const atEnd = target?.list === list && target.before === null;
          return (
            <div
              key={list}
              className={atEnd ? "column target" : "column"}
              onDragOver={(event) => over(event, list, null)}
              onDrop={drop}
            >
              <h3>{title}</h3>
              {board[list].length === 0 && <p className="hint">{empty}</p>}
              {board[list].map(({ id, text, done }) => (
                <div
                  key={id}
                  className={["task", done && "done", target?.before === id && "target"]
                    .filter(Boolean)
                    .join(" ")}
                  draggable={!done && editing !== id}
                  onDragStart={(event) => {
                    event.dataTransfer.effectAllowed = "move";
                    event.dataTransfer.setData("text/plain", "");
                    setDragged(id);
                  }}
                  onDragEnd={() => {
                    setDragged(null);
                    setTarget(null);
                  }}
                  onDragOver={(event) => over(event, list, id)}
                >
                  {editing === id ? (
                    <EditText
                      text={text}
                      label="Task"
                      maxLength={200}
                      onDone={(changed) => {
                        setEditing(null);
                        if (changed !== null && changed !== text)
                          void run("tasks_edit", { id, text: changed });
                      }}
                    />
                  ) : (
                    <>
                      <span className="text">{text}</span>
                      <div className="actions">
                        {list === "today" && (
                          <button
                            className="text-button"
                            onClick={() => void run("tasks_set_done", { id, done: !done })}
                          >
                            {done ? "Not done" : "Done"}
                          </button>
                        )}
                        {!done && previous && (
                          <button className="text-button" onClick={() => move(id, previous.list)}>
                            Move to {previous.title.toLowerCase()}
                          </button>
                        )}
                        <span className="more">
                          {!done && next && (
                            <IconButton
                              icon="right"
                              label={`Move to ${next.title.toLowerCase()}`}
                              onClick={() => move(id, next.list)}
                            />
                          )}
                          {!done && (
                            <IconButton icon="edit" label="Edit" onClick={() => setEditing(id)} />
                          )}
                          <IconButton icon="remove" label="Delete" onClick={() => void remove(id)} />
                        </span>
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          );
        })}
      </div>
      {error && <p role="alert">{error}</p>}
      {notice}
    </div>
  );
}
