export type Task = { id: number; text: string; done: boolean; minutes: number | null };
export type List = "today" | "week" | "later";

/** From now on to some day. */
export const LISTS: List[] = ["today", "week", "later"];
