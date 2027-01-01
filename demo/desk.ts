/** Takes the place of Windows and of the Rust side of Orb in the web demo. It
    keeps one day in memory; a reload begins it again. */
import { version } from "../package.json";
import { addDays, daysBetween, type CalendarOptions } from "../src/core/dates";
import type { Language } from "../src/core/i18n";
import type { Plan } from "../src/modules/calendar/plans";
import type { Session } from "../src/modules/focus/useFocus";
import type { Profile, Theme } from "../src/modules/profile/profile";
import type { List } from "../src/modules/tasks/types";
import type { Group } from "../src/modules/usage/types";
import { SAMPLES } from "./samples";
import { APPS, dice, usageOf } from "./usage";

export type Label = "main" | "morning" | "evening" | "widget" | "focus";
type Listener = (event: string, payload?: unknown) => void;
type Args = Record<string, never>;

/** What the page around the windows does for them. */
export type Host = {
  open(label: Label): void;
  close(label: Label): void;
  /** The widget is always as large as its content. */
  resize(width: number, height: number): void;
  /** The day was ended, or the signals were saved. */
  finished(label: "morning" | "evening", then?: string): void;
  /** Whether the timer belongs into the corner of the screen. */
  timer(inCorner: boolean): void;
  /** The language or the theme was changed, maybe inside a window. */
  profile(language: Language, dark: boolean): void;
};
export type Desk = ReturnType<typeof createDesk>;

type Signal = { id: number; day: string; text: string; done: boolean };
type Task = { id: number; text: string; done: boolean; minutes: number | null; list: List };
type Habit = { id: number; name: string; icon: string | null; days: Set<string>; archived: boolean };

const HOUR = 3_600_000;
const pad = (value: number) => String(value).padStart(2, "0");
const textOf = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const midnight = (day: string) => new Date(`${day}T00:00:00`).getTime();

export function createDesk(host: Host) {
  const today = textOf(new Date());
  /** What has to be added to the real time to get the time of the demo. */
  let shift = 0;
  let id = 1000;
  const listeners = new Map<Label, Listener>();
  const tell: Listener = (event, payload) => {
    for (const listener of listeners.values()) listener(event, payload);
  };
  const now = () => Date.now() + shift;

  const profile: Profile = { name: "", theme: "dark", sounds: false, language: "en" };
  let options: CalendarOptions = {
    main: null,
    weekStart: null,
    sets: null,
    hijriShift: 0,
    remind: true,
  };
  const choices = { dayStart: 240, remind: true, remindFrom: 1020, autostart: true };
  let widget = { mode: "desktop" as "desktop" | "top" | "strip", collapsed: false, isTest: false };
  let limit = 3;
  let closed = false;
  let session: Session | null = null;
  const groups: Record<string, Group> = {};

  const mine = SAMPLES.en;
  const signals: Signal[] = [];
  const carried: { id: number; text: string }[] = [{ id: 1, text: mine.signals[0]! }];
  /** The days before, for the two weeks of the insights. */
  for (let ago = 13; ago > 0; ago -= 1)
    mine.signals.forEach((text, index) =>
      signals.push({
        id: ++id,
        day: addDays(today, -ago),
        text,
        done: (ago * 5 + index * 3) % (ago < 7 ? 7 : 3) !== 0,
      }),
    );
  const tasks: Task[] = mine.tasks.map((text, index) => ({
    id: index + 1,
    text,
    done: false,
    minutes: [30, 45, 20, 90, 60, null][index]!,
    list: (["today", "today", "today", "week", "week", "later"] as const)[index]!,
  }));
  const habits: Habit[] = mine.habits.map((name, index) => {
    const [share, since, streak] = [
      [0.84, 240, 12],
      [0.52, 200, 4],
      [0.93, 120, 21],
      [0.7, 60, 3],
    ][index]! as [number, number, number];
    const roll = dice(41 + index * 17);
    const days = new Set<string>();
    for (let ago = since; ago > 0; ago -= 1)
      if (roll() < share || ago <= streak) days.add(addDays(today, -ago));
    return { id: index + 1, name, icon: null, days, archived: false };
  });
  const plan = (index: number, ahead: number, time: number | null, repeat: Plan["repeat"]): Plan => ({
    id: index + 1,
    day: addDays(today, ahead),
    time,
    text: mine.plans[index]!,
    repeat,
    calendar: "gregory",
  });
  const plans: (Plan & { deleted?: boolean })[] = [
    plan(0, 0, 15 * 60 + 30, "never"),
    plan(1, 2, 10 * 60, "never"),
    plan(2, 9, null, "year"),
    plan(3, -13, 18 * 60, "week"),
  ];
  const deleted = new Set<number>();

  const ofDay = (day: string) => signals.filter((signal) => signal.day === day);
  const shown = ({ id, text, done }: Signal) => ({ id, text, done });
  const inList = (list: List) =>
    tasks
      .filter((task) => task.list === list && !deleted.has(task.id))
      .map(({ id, text, done, minutes }) => ({ id, text, done, minutes }));
  const byId = <T extends { id: number }>(all: T[], id: number) => all.find((one) => one.id === id)!;
  const usage = (day: string) =>
    usageOf(midnight(day), daysBetween(day, today), now(), groups);
  const addTask = (text: string, list: List) => {
    const [, words, amount, unit] = /^(.*?)\s+(\d{1,3})\s?(m|min|h)$/.exec(text.trim()) ?? [];
    const minutes = amount ? Number(amount) * (unit === "h" ? 60 : 1) : null;
    tasks.push({ id: ++id, text: words ?? text.trim(), done: false, minutes, list });
  };

  /** Replaces what the person in the demo wrote, but never what the visitor did. */
  const translate = (from: Language, to: Language) => {
    const swap = (kind: keyof (typeof SAMPLES)["en"], text: string) => {
      const index = SAMPLES[from][kind].indexOf(text);
      return index < 0 ? text : SAMPLES[to][kind][index]!;
    };
    for (const signal of [...signals, ...carried]) signal.text = swap("signals", signal.text);
    for (const task of tasks) task.text = swap("tasks", task.text);
    for (const habit of habits) habit.name = swap("habits", habit.name);
    for (const plan of plans) plan.text = swap("plans", plan.text);
  };

  /** Commands that only tell something. */
  const reads: Record<string, (args: Args, label: Label) => unknown> = {
    profile: () => ({ ...profile }),
    calendar_options: () => ({ ...options }),
    calendar_plans: () => plans.filter((plan) => !plan.deleted),
    dashboard_wanted_day: () => null,
    signals_today: () => ({
      day: today,
      limit,
      entered: ofDay(today).length > 0,
      closed,
      signals: ofDay(today).map(shown),
      carried,
      review: null,
    }),
    signals_day: ({ day }) => ofDay(day).map(shown),
    signals_two_weeks: () =>
      Array.from({ length: 14 }, (_, index) => {
        const day = addDays(today, index - 13);
        return { day, signals: ofDay(day).map(shown) };
      }),
    tasks_today: () => inList("today"),
    tasks_board: () => ({ today: inList("today"), week: inList("week"), later: inList("later") }),
    habits_today: () =>
      habits
        .filter((habit) => !habit.archived)
        .map(({ id, name, icon, days }) => ({ id, name, icon, done: days.has(today) })),
    habits_all: () => ({
      today,
      habits: habits
        .filter((habit) => !habit.archived)
        .map(({ id, name, icon, days }) => ({ id, name, icon, days: [...days].sort() })),
      archived: habits.filter((habit) => habit.archived).map(({ id, name }) => ({ id, name })),
    }),
    usage_today: () => usage(today),
    usage_day: ({ day }) => usage(day),
    usage_timeline: ({ day }) => usage(day).timeline,
    usage_week: () =>
      Array.from({ length: 7 }, (_, index) => {
        const day = addDays(today, index - 6);
        const { active, apps } = usage(day);
        const sums: Partial<Record<Group, number>> = {};
        for (const { group, minutes } of apps) sums[group] = (sums[group] ?? 0) + minutes;
        return { day, active, groups: sums };
      }),
    usage_week_ago: () =>
      usageOf(midnight(addDays(today, -7)), 7, now() - 7 * 24 * HOUR, groups).active || null,
    usage_first_day: () => addDays(today, -13),
    usage_icon: ({ id }) => iconOf(id),
    focus_session: () => session,
    widget_config: () => widget,
    preferences: () => ({
      widget: widget.mode,
      ...choices,
      canAutostart: true,
      messagesBlocked: false,
      version,
      dataDir: "C:\\Users\\You\\AppData\\Roaming\\local.sinyal",
      backups: [1, 2, 3].map((ago) => ({
        name: `${addDays(today, -ago)}.db`,
        time: new Date(midnight(addDays(today, -ago)) + 9 * HOUR).toISOString(),
      })),
    }),
  };

  /** Commands after which every window reads again. */
  const changes: Record<string, (args: Args, label: Label) => unknown> = {
    profile_set_name: ({ name }) => void (profile.name = name),
    profile_set_sounds: ({ enabled }) => void (profile.sounds = enabled),
    profile_set_language: ({ language }) => {
      translate(profile.language, language);
      profile.language = language;
    },
    profile_set_theme: ({ theme }) => {
      profile.theme = theme;
      tell("theme");
    },
    calendar_set_options: (args) => void (options = args.options),
    calendar_save: (args) => {
      const plan = args.plan as Omit<Plan, "id">;
      if (args.id) Object.assign(byId(plans, args.id), plan);
      else plans.push({ ...plan, id: ++id });
    },
    calendar_set_deleted: (args) => void (byId(plans, args.id).deleted = args.deleted),
    signals_set_limit: (args) => void (limit = args.limit),
    signals_set_done: (args) => {
      byId(signals, args.id).done = args.done;
      if (args.done && session?.signal === args.id) session = null;
    },
    signals_save: ({ entries }) => {
      const wanted = (entries as { id: number | null; text: string }[]).filter(({ text }) =>
        text.trim(),
      );
      const old = ofDay(today);
      for (const signal of old) signals.splice(signals.indexOf(signal), 1);
      for (const { id: known, text } of wanted)
        signals.push({
          id: known ?? ++id,
          day: today,
          text: text.trim(),
          done: old.some((signal) => signal.id === known && signal.done),
        });
      queueMicrotask(() => host.finished("morning"));
    },
    tasks_add: ({ text, list }) => addTask(text, list ?? "today"),
    tasks_edit: (args) => void (byId(tasks, args.id).text = args.text),
    tasks_set_done: (args) => void (byId(tasks, args.id).done = args.done),
    tasks_set_minutes: (args) => void (byId(tasks, args.id).minutes = args.minutes),
    tasks_set_deleted: (args) => {
      if (args.deleted) deleted.add(args.id);
      else deleted.delete(args.id);
    },
    tasks_move: ({ id, list, before }) => {
      const task = byId(tasks, id);
      tasks.splice(tasks.indexOf(task), 1);
      task.list = list;
      const at = tasks.findIndex((other) => other.id === before);
      tasks.splice(at < 0 ? tasks.length : at, 0, task);
    },
    tasks_to_signal: (args) => {
      if (ofDay(today).length >= limit) return null;
      const signal = { id: ++id, day: today, text: byId(tasks, args.id).text, done: false };
      signals.push(signal);
      deleted.add(args.id);
      return signal.id;
    },
    tasks_from_signal: ({ signal, task }) => {
      const [gone] = signals.splice(signals.indexOf(byId(signals, signal)), 1);
      if (task) deleted.delete(task);
      else addTask(gone!.text, "today");
    },
    habits_add: ({ name }) =>
      void habits.push({ id: ++id, name, icon: null, days: new Set(), archived: false }),
    habits_rename: (args) => void (byId(habits, args.id).name = args.name),
    habits_set_icon: (args) => void (byId(habits, args.id).icon = args.icon),
    habits_set_archived: (args) => void (byId(habits, args.id).archived = args.archived),
    habits_set_done: (args) => {
      const { days } = byId(habits, args.id);
      if (args.done) days.add(args.day);
      else days.delete(args.day);
    },
    usage_set_group: ({ name, group }) => void (groups[name] = group),
    focus_set: (args) => void (session = args.session),
    preferences_set_day_start: ({ minutes }) => void (choices.dayStart = minutes),
    preferences_set_reminder: ({ enabled, from }) =>
      void Object.assign(choices, { remind: enabled, remindFrom: from }),
    preferences_set_autostart: ({ enabled }) => void (choices.autostart = enabled),
    preferences_set_widget: ({ mode }) => {
      widget = { ...widget, mode };
      tell("widget-config", widget);
    },
    widget_set_collapsed: ({ collapsed }) => {
      widget = { ...widget, collapsed };
      tell("widget-config", widget);
    },
    day_end_save: (args) => {
      for (const { id, outcome } of args.signals as { id: number; outcome: string }[]) {
        const signal = byId(signals, id);
        signal.done = outcome === "done";
        if (outcome === "delete") signals.splice(signals.indexOf(signal), 1);
      }
      for (const { id, done } of args.habits as { id: number; done: boolean }[])
        changes.habits_set_done!({ id, done, day: today } as never, "evening");
      closed = true;
      session = null;
      queueMicrotask(() => host.finished("evening", args.then));
    },
  };

  /** Commands that only move windows. */
  const moves: Record<string, (args: Args, label: Label) => unknown> = {
    dashboard_open: () => host.open("main"),
    signals_open: () => host.open("morning"),
    day_end_open: () => host.open("evening"),
    signals_later: () => host.close("morning"),
    widget_resize: ({ width, height }) => host.resize(width, height),
    insights_save_image: (bytes) => {
      const link = document.createElement("a");
      link.href = URL.createObjectURL(new Blob([bytes as never], { type: "image/png" }));
      link.download = "orb-week.png";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
      return link.download;
    },
    "plugin:window|title": () => "Orb",
    "plugin:window|is_maximized": () => false,
    "plugin:window|close": (_, label) => host.close(label),
    "plugin:window|minimize": (_, label) => host.close(label),
  };

  const changed = () => {
    host.timer(session !== null && !session.full);
    host.profile(profile.language, profile.theme !== "light");
    tell("data-changed");
  };
  const call = (label: Label, command: string, args: Args) => {
    const read = reads[command] ?? moves[command];
    if (read) return read(args, label);
    const answer = changes[command]?.(args, label);
    if (changes[command]) queueMicrotask(changed);
    return answer ?? null;
  };

  return {
    now,
    call,
    isDark: () => profile.theme !== "light",
    join(label: Label, listener: Listener) {
      listeners.set(label, listener);
      return () => void (listeners.get(label) === listener && listeners.delete(label));
    },
    /** Lets the day go on until that hour. */
    setHour(hour: number) {
      shift = midnight(today) + hour * HOUR - Date.now();
      changed();
      tell("usage-changed");
    },
    setLanguage: (language: Language) => void call("main", "profile_set_language", { language } as never),
    setTheme: (theme: Theme) => void call("main", "profile_set_theme", { theme } as never),
    setWidget: (mode: string) => void call("main", "preferences_set_widget", { mode } as never),
    /** What the person in the demo would write into the empty lines. */
    sample: () => SAMPLES[profile.language].signals,
    /** For a visitor who went on without writing anything. */
    begin() {
      if (ofDay(today).length > 0) return;
      for (const text of SAMPLES[profile.language].signals)
        signals.push({ id: ++id, day: today, text, done: false });
      changed();
    },
    /** Lets a few things happen, as they do in the course of a day. */
    tick(signalsDone: number, tasksDone: number, habitsDone: number) {
      ofDay(today).forEach((signal, index) => (signal.done ||= index < signalsDone));
      tasks.forEach((task, index) => (task.done ||= index < tasksDone));
      habits.forEach((habit, index) => index < habitsDone && habit.days.add(today));
      changed();
    },
    /** Starts the timer on the first open signal. */
    focus(minutes: number, left: number, full: boolean) {
      const signal = ofDay(today).find(({ done }) => !done) ?? ofDay(today)[0];
      if (!signal) return;
      signal.done = false;
      const endsAt = now() + left * 1000;
      session = { signal: signal.id, length: minutes * 60, left, endsAt, full };
      changed();
    },
    leaveFocus() {
      session = null;
      changed();
    },
  };
}

const SIDE = 64;

/** The app expects plain pixels, as Windows gives them. */
async function iconOf(id: number) {
  if (!APPS.some((app) => app.id === id)) return new ArrayBuffer(0);
  const image = new Image(SIDE, SIDE);
  image.src = new URL(`./icons/${id}.png`, import.meta.url).href;
  await image.decode();
  const canvas = new OffscreenCanvas(SIDE, SIDE);
  const context = canvas.getContext("2d")!;
  context.drawImage(image, 0, 0, SIDE, SIDE);
  return context.getImageData(0, 0, SIDE, SIDE).data.buffer;
}
