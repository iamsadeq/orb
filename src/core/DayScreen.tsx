import type { ReactNode } from "react";
import logo from "../logo.svg";
import { TitleBar } from "./TitleBar";
import { dayName } from "./dates";
import "./day-screen.css";

type DayScreenProps = {
  title: string;
  day: string;
  detail?: string;
  /** More about the day, under its date. */
  notes?: ReactNode;
  children: ReactNode;
};

/** The layout of the morning and evening windows. */
export function DayScreen({ title, day, detail, notes, children }: DayScreenProps) {
  return (
    <div className="day-screen">
      <TitleBar />
      <aside>
        <img src={logo} alt="" width="72" height="72" />
        <h1>{title}</h1>
        <p>{dayName(day)}</p>
        {detail && <p>{detail}</p>}
        {notes}
      </aside>
      <main>{children}</main>
    </div>
  );
}

type ChoicesProps<T extends string> = {
  name: string;
  options: readonly { value: T; label: string }[];
  value: T | undefined;
  onChange: (value: T) => void;
};

/** One question with a few answers next to each other. */
export function Choices<T extends string>({ name, options, value, onChange }: ChoicesProps<T>) {
  return (
    <div className="choices">
      {options.map((option) => (
        <label key={option.value}>
          <input
            type="radio"
            name={name}
            checked={option.value === value}
            onChange={() => onChange(option.value)}
          />
          <span>{option.label}</span>
        </label>
      ))}
    </div>
  );
}
