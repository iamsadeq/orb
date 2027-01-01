import { addDays, daysBetween, numbersOf, type Calendar } from "../../core/dates";
import { occasionsOn, type Occasion } from "./occasions";

export const REPEATS = ["never", "week", "month", "year"] as const;
export type Repeat = (typeof REPEATS)[number];

/** `time` is in minutes after midnight. Months and years are those of `calendar`. */
export type Plan = {
  id: number;
  day: string;
  time: number | null;
  text: string;
  repeat: Repeat;
  calendar: Calendar;
};

/** Whether a plan, or one of its repetitions, is on that day. */
export function happensOn(plan: Plan, day: string) {
  if (day <= plan.day || plan.repeat === "never") return day === plan.day;
  if (plan.repeat === "week") return daysBetween(plan.day, day) % 7 === 0;
  const first = numbersOf(plan.day, plan.calendar);
  const now = numbersOf(day, plan.calendar);
  if (plan.repeat === "year" && now.month !== first.month) return false;
  // What is on the 31st is on the last day of a shorter month.
  const isLast = numbersOf(addDays(day, 1), plan.calendar).day === 1;
  return now.day === first.day || (isLast && now.day < first.day);
}

/** The plans of a day: first those without a time, then by the clock. */
export const plansOn = (plans: Plan[], day: string) =>
  plans
    .filter((plan) => happensOn(plan, day))
    .sort((a, b) => (a.time ?? -1) - (b.time ?? -1) || a.id - b.id);

export type Coming = { day: string; occasions: Occasion[]; plans: Plan[] };

/** The next days with something new. A feast and a repeated plan come once. */
export function comingUp(plans: Plan[], after: string, most: number, within = 120) {
  const found: Coming[] = [];
  const seen = new Set<string | number>();
  for (let ahead = 1; ahead <= within && found.length < most; ahead += 1) {
    const day = addDays(after, ahead);
    const occasions = occasionsOn(day).filter(({ name, nth }) => nth === 1 && !seen.has(name));
    const planned = plansOn(plans, day).filter(({ id }) => !seen.has(id));
    for (const { name } of occasions) seen.add(name);
    for (const { id } of planned) seen.add(id);
    if (occasions.length + planned.length > 0) found.push({ day, occasions, plans: planned });
  }
  return found;
}
