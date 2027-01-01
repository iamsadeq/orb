export type Signal = { id: number; text: string; done: boolean };

export type DayState = {
  day: string;
  entered: boolean;
  closed: boolean;
  signals: Signal[];
  carried: Signal[];
  review: { day: string; signals: Signal[] } | null;
};
