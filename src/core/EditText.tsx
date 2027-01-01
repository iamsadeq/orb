import { useRef, useState } from "react";

type EditTextProps = {
  text: string;
  label: string;
  maxLength: number;
  onDone: (text: string | null) => void;
};

/** Enter or leaving the field saves, Escape does not. */
export function EditText({ text, label, maxLength, onDone }: EditTextProps) {
  const [value, setValue] = useState(text);
  const finished = useRef(false);
  const finish = (result: string | null) => {
    if (finished.current) return;
    finished.current = true;
    onDone(result);
  };
  return (
    <input
      className="edit-text"
      autoFocus
      aria-label={label}
      value={value}
      maxLength={maxLength}
      onFocus={(event) => event.target.select()}
      onChange={(event) => setValue(event.target.value)}
      onBlur={() => finish(value)}
      onKeyDown={(event) => {
        if (event.key === "Enter") finish(value);
        if (event.key === "Escape") finish(null);
      }}
    />
  );
}
