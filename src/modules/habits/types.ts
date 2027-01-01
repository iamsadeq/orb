/** `days` are all days it was done, the earliest first. */
export type Habit = { id: number; name: string; icon: string | null; days: string[] };
export type AllHabits = {
  today: string;
  habits: Habit[];
  archived: { id: number; name: string }[];
};
