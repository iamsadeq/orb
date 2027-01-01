/** Whole minutes; those of the apps add up to `active`. */
export type DayUsage = {
  active: number;
  idle: number;
  apps: { name: string; minutes: number }[];
};
