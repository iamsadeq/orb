export type Task = { id: number; text: string; done: boolean; minutes: number | null };
export type List = "today" | "week" | "later";

export const LISTS = [
  { list: "today", title: "Today", empty: "Nothing open for today" },
  { list: "week", title: "This week", empty: "Nothing planned" },
  { list: "later", title: "Later", empty: "Nothing waiting" },
] as const;
