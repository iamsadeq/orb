export type Signal = { id: number; text: string; done: boolean };

/** More would not be the most important things any more. */
export const LIMITS = [3, 4, 5, 6, 7];

export type DayState = {
  day: string;
  /** How many signals a day may have, as chosen in the settings. */
  limit: number;
  entered: boolean;
  closed: boolean;
  signals: Signal[];
  carried: Signal[];
  review: { day: string; signals: Signal[] } | null;
};
