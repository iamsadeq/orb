/** The user puts every app into one of these. */
export const GROUPS = [
  { group: "create", title: "Create" },
  { group: "code", title: "Code" },
  { group: "browse", title: "Browse" },
  { group: "chat", title: "Chat" },
  { group: "other", title: "Other" },
] as const;
export type Group = (typeof GROUPS)[number]["group"];

export const groupTitle = (group: Group) => GROUPS.find((one) => one.group === group)!.title;
export const groupColor = (group: Group) => `var(--${group})`;

/** Without an id it stands for all apps under a minute. */
export type AppTime = { id: number | null; name: string; group: Group; minutes: number };

/** Whole minutes; those of the apps add up to `active`. */
export type DayUsage = { active: number; idle: number; apps: AppTime[] };

/** Times in milliseconds since 1970. */
export type Timeline = {
  first: number | null;
  last: number | null;
  stretches: { name: string; group: Group; start: number; end: number }[];
};

/** The groups with their minutes, the largest first. */
export function byGroup(apps: AppTime[]) {
  return GROUPS.map(({ group }) => ({
    group,
    minutes: apps.reduce((sum, app) => sum + (app.group === group ? app.minutes : 0), 0),
  }))
    .filter(({ minutes }) => minutes > 0)
    .sort((a, b) => b.minutes - a.minutes);
}
