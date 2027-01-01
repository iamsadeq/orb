import { language, t, type Language } from "./i18n";

/** A day is always the text "2027-01-01", whichever calendar shows it. */

/** The names the browser knows them by. */
export type Calendar = "gregory" | "persian" | "islamic-umalqura";
export type DaySet = "world" | "islamic" | "turkey" | "persian";

/** As far as the user has chosen. */
export type CalendarOptions = {
  main: Calendar | null;
  /** Sunday is 0. */
  weekStart: number | null;
  sets: DaySet[] | null;
  /** In some countries the new moon is seen a day earlier or later. */
  hijriShift: number;
  /** Whether Windows says when the time of a plan has come. */
  remind: boolean;
};
type Chosen = { main: Calendar; weekStart: number; sets: DaySet[]; hijriShift: number };

const USUAL: Record<Language, Omit<Chosen, "hijriShift">> = {
  en: { main: "gregory", weekStart: 1, sets: ["world"] },
  tr: { main: "gregory", weekStart: 1, sets: ["world", "turkey", "islamic"] },
  ar: { main: "gregory", weekStart: 6, sets: ["world", "islamic"] },
  fa: { main: "persian", weekStart: 6, sets: ["world", "persian", "islamic"] },
};
const LOCALES: Record<Language, string> = {
  en: "en-US",
  tr: "tr-TR",
  ar: "ar-EG-u-nu-latn",
  fa: "fa-IR-u-nu-arabext",
};

/** What is in use now. Set before anything is drawn, after the language. */
export let calendar: Chosen = { ...USUAL.en, hijriShift: 0 };

export function setCalendar(options: CalendarOptions) {
  const usual = USUAL[language];
  calendar = {
    main: options.main ?? usual.main,
    weekStart: options.weekStart ?? usual.weekStart,
    sets: options.sets ?? usual.sets,
    hijriShift: options.hijriShift,
  };
}

const formats = new Map<string, Intl.DateTimeFormat>();

function format(locale: string, kind: Calendar, options: Intl.DateTimeFormatOptions) {
  const key = `${locale} ${kind} ${JSON.stringify(options)}`;
  let found = formats.get(key);
  if (!found) {
    found = new Intl.DateTimeFormat(locale, { ...options, calendar: kind, timeZone: "UTC" });
    formats.set(key, found);
  }
  return found;
}

const date = (day: string) => new Date(`${day}T00:00:00Z`);

/** The day to ask the browser about, as its Hijri calendar knows no countries. */
const shifted = (day: string, kind: Calendar) =>
  kind === "islamic-umalqura" && calendar.hijriShift !== 0
    ? addDays(day, calendar.hijriShift)
    : day;

/** The day `count` days after another one, or before it. */
export function addDays(day: string, count: number) {
  const moved = date(day);
  moved.setUTCDate(moved.getUTCDate() + count);
  return moved.toISOString().slice(0, 10);
}

/** How many days `to` comes after `from`. */
export function daysBetween(from: string, to: string) {
  return Math.round((date(to).getTime() - date(from).getTime()) / 86_400_000);
}

/** Sunday is 0. */
export const weekdayOf = (day: string) => date(day).getUTCDay();

/** The first day of the week that `day` is in. */
export const weekOf = (day: string) =>
  addDays(day, -((weekdayOf(day) - calendar.weekStart + 7) % 7));

type Numbers = { year: number; month: number; day: number };
/** The special days ask for the same ones again and again. */
const numbers = new Map<string, Numbers>();

/** Year, month and day as numbers. */
export function numbersOf(day: string, kind: Calendar = calendar.main): Numbers {
  const asked = shifted(day, kind);
  const key = `${kind} ${asked}`;
  const known = numbers.get(key);
  if (known) return known;
  const numeric = { year: "numeric", month: "numeric", day: "numeric" } as const;
  const parts = format("en-US", kind, numeric).formatToParts(date(asked));
  const number = (type: string) => Number(parts.find((part) => part.type === type)!.value);
  const found = { year: number("year"), month: number("month"), day: number("day") };
  numbers.set(key, found);
  return found;
}

/** The first day of the month that `day` is in. */
export const monthOf = (day: string, kind?: Calendar) => addDays(day, 1 - numbersOf(day, kind).day);

/** The first day of the month after that one, or `count` months away. */
export function addMonths(day: string, count: number) {
  let first = monthOf(day);
  for (let step = Math.abs(count); step > 0; step -= 1)
    first = monthOf(addDays(first, count > 0 ? 31 : -1));
  return first;
}

export const weekdayName = (day: string, weekday: "long" | "short" | "narrow" = "long") =>
  format(LOCALES[language], "gregory", { weekday }).format(date(day));

/** "Fri" */
export const shortDay = (day: string) => weekdayName(day, "short");

export const monthName = (day: string, month: "long" | "short" = "long", kind = calendar.main) =>
  format(LOCALES[language], kind, { month }).format(date(shifted(day, kind)));

/** "January 1" */
export const monthDay = (day: string) =>
  format(LOCALES[language], calendar.main, { month: "long", day: "numeric" }).format(
    date(shifted(day, calendar.main)),
  );

/** "January 2027". Without the letters some languages put after the year. */
export const monthYear = (day: string, kind = calendar.main) =>
  `${monthName(day, "long", kind)} ${t.digits(String(numbersOf(day, kind).year))}`;

/** "1 January 2027" */
export const fullDate = (day: string, kind = calendar.main) =>
  `${t.digits(String(numbersOf(day, kind).day))} ${monthYear(day, kind)}`;

/** "Friday, January 1" */
export function dayName(day: string) {
  const options = { weekday: "long", month: "long", day: "numeric" } as const;
  const parts = format(LOCALES[language], calendar.main, options).formatToParts(
    date(shifted(day, calendar.main)),
  );
  // A shifted date is another day of the month, but not of the week.
  return parts
    .map(({ type, value }) => (type === "weekday" ? weekdayName(day) : value))
    .join("");
}

/** 845 minutes after midnight become "14:05". */
export function clock(minutes: number) {
  const pad = (value: number) => String(value).padStart(2, "0");
  return t.digits(`${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`);
}

/** Understands "14:05", "1405", "14.05" and "9", in any digits. */
export function minutesOf(text: string) {
  const latin = text
    .trim()
    .replace(/[٠-٩۰-۹]/g, (digit) => String(digit.charCodeAt(0) & 0xf));
  const [, hour, minute = "0"] = /^(\d{1,2})(?:[:.]?(\d{2}))?$/.exec(latin) ?? [];
  const valid = hour !== undefined && Number(hour) < 24 && Number(minute) < 60;
  return valid ? Number(hour) * 60 + Number(minute) : null;
}

/** Milliseconds since 1970 become "14:05". */
export function timeOfDay(time: number) {
  const local = new Date(time);
  return clock(local.getHours() * 60 + local.getMinutes());
}

/** "January 1, 14:05" */
export function dayAndTime(time: string) {
  const local = new Date(time);
  const pad = (value: number) => String(value).padStart(2, "0");
  const day = `${local.getFullYear()}-${pad(local.getMonth() + 1)}-${pad(local.getDate())}`;
  return `${monthDay(day)}${t.comma}${timeOfDay(local.getTime())}`;
}

/** 335 becomes "5 h 35 min". */
export const duration = (minutes: number) => t.duration(Math.floor(minutes / 60), minutes % 60);

/** 335 becomes "5:35". */
export const shortDuration = (minutes: number) =>
  t.digits(`${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`);
