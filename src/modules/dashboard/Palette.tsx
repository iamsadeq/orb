import { useEffect, useId, useRef, useState } from "react";
import { Icon, type IconName } from "../../core/Icon";
import { useAction } from "../../core/backend";
import { language, t } from "../../core/i18n";
import "./palette.css";

export type Command = { icon: IconName; label: string; run: () => void };

type PaletteProps = { commands: Command[]; onClose: () => void };

/** Ctrl K: write a task or jump to a page without leaving the keyboard. */
export function Palette({ commands, onClose }: PaletteProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useId();
  const [text, setText] = useState("");
  const [chosen, setChosen] = useState(0);
  const { run, error } = useAction();
  useEffect(() => dialog.current?.showModal(), []);

  const typed = text.trim();
  const add = async () => {
    if (await run("tasks_add", { text: typed })) onClose();
  };
  const lower = (words: string) => words.toLocaleLowerCase(language);
  const items = [
    ...(typed ? [{ icon: "plus" as const, label: t.palette.add(typed), run: add }] : []),
    ...commands
      .filter(({ label }) => lower(label).includes(lower(typed)))
      .map((command) => ({
        ...command,
        run: () => {
          onClose();
          command.run();
        },
      })),
  ];
  const active = Math.min(chosen, items.length - 1);

  return (
    <dialog
      className="palette"
      aria-label={t.palette.title}
      ref={dialog}
      onClose={onClose}
      onClick={(event) => event.target === dialog.current && onClose()}
    >
      <div>
        <input
          autoFocus
          role="combobox"
          aria-expanded="true"
          aria-controls={list}
          aria-activedescendant={`${list}${active}`}
          aria-label={t.palette.label}
          placeholder={t.palette.placeholder}
          maxLength={200}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setChosen(0);
          }}
          onKeyDown={(event) => {
            const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
            if (step) {
              event.preventDefault();
              setChosen((active + step + items.length) % items.length);
            }
            if (event.key === "Enter") void items[active]?.run();
          }}
        />
        <ul id={list} role="listbox" aria-label={t.palette.list}>
          {items.map(({ icon, label, run }, index) => (
            <li
              key={label}
              id={`${list}${index}`}
              role="option"
              aria-selected={index === active}
              onMouseMove={() => setChosen(index)}
              onClick={() => void run()}
            >
              <Icon name={icon} />
              <span>{label}</span>
              {index === active && <kbd>Enter</kbd>}
            </li>
          ))}
        </ul>
        {error && <p role="alert">{error}</p>}
      </div>
    </dialog>
  );
}
