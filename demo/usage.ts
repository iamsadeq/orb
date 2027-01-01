import type { AppTime, DayUsage, Group, Timeline } from "../src/modules/usage/types";

/** The programs of the demo. Their icons are in `icons`, named after the id. */
export const APPS: { id: number; name: string; group: Group; share: number }[] = [
  { id: 1, name: "DaVinci Resolve", group: "create", share: 34 },
  { id: 2, name: "Google Chrome", group: "browse", share: 24 },
  { id: 3, name: "Visual Studio Code", group: "code", share: 19 },
  { id: 4, name: "WhatsApp", group: "chat", share: 9 },
  { id: 5, name: "Claude", group: "code", share: 8 },
  { id: 6, name: "File Explorer", group: "other", share: 6 },
];

const MINUTE = 60_000;
type Stretch = { app: (typeof APPS)[number]; idle: boolean; start: number; end: number };

/** Always the same numbers for the same seed, so a day looks the same twice. */
export function dice(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
    return state / 2_147_483_648;
  };
}

/** What was used on a day `ago` days back, from the morning until `until`. */
function stretches(midnight: number, ago: number, until: number): Stretch[] {
  const roll = dice(97 + ago * 31);
  const found: Stretch[] = [];
  let time = midnight + (8 * 60 + 35 + Math.floor(roll() * 50)) * MINUTE;
  const last = Math.min(until, midnight + (18 * 60 + Math.floor(roll() * 220)) * MINUTE);
  while (time < last) {
    let share = roll() * 100;
    const app = APPS.find((one) => (share -= one.share) < 0) ?? APPS[0]!;
    const length = [7, 12, 18, 26, 38, 52][Math.floor(roll() * 6)]! * MINUTE;
    const end = Math.min(time + length, last);
    found.push({ app, idle: roll() < 0.13, start: time, end });
    // Lunch, a walk, a call.
    time = end + (roll() < 0.16 ? 35 * MINUTE : 0);
  }
  return found;
}

const whole = (list: Stretch[]) =>
  Math.round(list.reduce((sum, { start, end }) => sum + end - start, 0) / MINUTE);

export function usageOf(
  midnight: number,
  ago: number,
  until: number,
  groups: Record<string, Group>,
): DayUsage & { timeline: Timeline } {
  const all = stretches(midnight, ago, until);
  const active = all.filter(({ idle }) => !idle);
  const groupOf = ({ name, group }: (typeof APPS)[number]) => groups[name] ?? group;
  const apps: AppTime[] = APPS.map((app) => ({
    id: app.id,
    name: app.name,
    group: groupOf(app),
    minutes: whole(active.filter((stretch) => stretch.app === app)),
  }))
    .filter(({ minutes }) => minutes > 0)
    .sort((a, b) => b.minutes - a.minutes);
  return {
    active: apps.reduce((sum, { minutes }) => sum + minutes, 0),
    idle: whole(all.filter(({ idle }) => idle)),
    apps,
    timeline: {
      first: all[0]?.start ?? null,
      last: all.at(-1)?.end ?? null,
      stretches: active.map(({ app, start, end }) => ({
        name: app.name,
        group: groupOf(app),
        start,
        end,
      })),
    },
  };
}
