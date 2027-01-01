import { addDays } from "../../core/backend";

/** Days in a row until today. Today may still be open: it breaks nothing. */
export function streak(days: Set<string>, today: string) {
  let day = days.has(today) ? today : addDays(today, -1);
  let count = 0;
  while (days.has(day)) {
    count += 1;
    day = addDays(day, -1);
  }
  return count;
}

/** The most days in a row ever. */
export function bestStreak(days: Set<string>) {
  let best = 0;
  for (const first of days) {
    if (days.has(addDays(first, -1))) continue;
    let length = 1;
    while (days.has(addDays(first, length))) length += 1;
    best = Math.max(best, length);
  }
  return best;
}
