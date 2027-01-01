const some = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`;
const days = (count: number) => some(count, "day", "days");

export const en = {
  digits: (text: string) => text,
  comma: ", ",
  withName: (words: string, name: string) => `${words}, ${name}`,
  duration: (hours: number, minutes: number) =>
    [hours > 0 && `${hours} h`, (minutes > 0 || hours === 0) && `${minutes} min`]
      .filter(Boolean)
      .join(" "),
  days,

  undo: "Undo",
  edit: "Edit",
  delete: "Delete",
  cancel: "Cancel",
  save: "Save",
  done: "Done",
  notDone: "Not done",
  next: "Continue",
  today: "Today",
  tomorrow: "Tomorrow",
  on: "On",
  off: "Off",

  /** What can go wrong, by the codes of the backend. */
  problems: {
    no_signal: "Write at least one signal.",
    new_day: "A new day has started. Check your signals and save again.",
    signals_full: "The day has no room for that many signals. You can allow more in the settings.",
    task_minutes: "A task can take between 1 minute and 12 hours.",
    plan_incomplete: "A plan needs a text and a real time.",
    backup_gone: "This backup is no longer there.",
    backup_damaged: "This backup is damaged.",
    day_not_saved: "Your day was not saved, so nothing else was done.",
    not_shut_down: "Your day is saved, but Windows did not shut down.",
    picture_failed: "The picture could not be made.",
    cannot_write: "The file could not be saved.",
    day_start_range: "A day can start between 00:00 and 12:00.",
    not_a_time: "That is not a time of day.",
    test_autostart: "The test version never starts with Windows.",
  },

  window: { minimize: "Minimize", maximize: "Maximize", restore: "Restore", close: "Close" },

  pages: {
    today: "Today",
    tasks: "Tasks",
    habits: "Habits",
    calendar: "Calendar",
    history: "History",
    insights: "Insights",
    guide: "How to",
    settings: "Settings",
  },

  menu: {
    label: "Pages",
    local: "Only on this computer",
    light: "Light",
    dark: "Dark",
    toLight: "Switch to light",
    toDark: "Switch to dark",
  },

  palette: {
    title: "Quick add",
    open: "Add a task or go to a page",
    label: "Type a task, or a page name",
    placeholder: "Type a task, like: Edit photos 30m",
    list: "What to do",
    add: (text: string) => `Add "${text}" to today`,
    goTo: (page: string) => `Go to ${page}`,
  },

  greeting: { morning: "Good morning", afternoon: "Good afternoon", evening: "Good evening" },

  welcome: {
    language: "Hello. Which language do you speak?",
    languageHint: "You can change it in the settings at any time.",
    name: "What should I call you?",
    nameHint: "Orb uses your name to greet you. It stays on this computer.",
    yourName: "Your name",
    skip: "Skip",
    theme: (name: string) =>
      name ? `Nice to meet you, ${name}. Light or dark?` : "Nice to meet you. Light or dark?",
    themeHint: "You can change it at the bottom of the menu at any time.",
    ready: "You are ready",
    readyHint:
      "Choose three signals every day: the three things you want to finish. Each one you finish lights an arc, just like now.",
    start: "Start",
  },

  themes: { dark: "Dark", light: "Light", system: "Like Windows" },

  signals: {
    title: "Signals",
    one: (number: number) => `Signal ${number}`,
    position: (number: number, all: number) => `Signal ${number} of ${all}`,
    progress: (done: number, all: number) => `${done} of ${all} signals done`,
    ask: (limit: number): string =>
      limit === 3 ? "What are today's 3 signals?" : "What are today's signals?",
    askHint: "The few things you want to finish today. Each one lights an arc.",
    set: "Set today's signals",
    edit: "Edit signals",
    add: "Add a signal",
    editTitle: "Edit today's signals",
    carried: "carried over",
    placeholder: "Something you want to finish",
    start: "Start the day",
    later: "Later",
    stillOpen: (day: string) => `Still open from ${day}`,
    moveToToday: "Move to today",
    focusOn: (text: string) => `Focus on ${text}`,
    finish: "Signal done",
    toTask: "Make it a task",
    fromTask: "Make it a signal of today",
    isSignal: "Now one of today's signals",
    isTask: "Now a task for today",
    full: (limit: number) => `Today already has ${limit} signals`,
    allow: (limit: number) => `Allow ${limit}`,
    most: (limit: number) => `More than ${limit} signals would not be signals any more`,
  },

  todayPage: {
    none: "no signals yet",
    allDone: (all: number) =>
      all === 1 ? "the signal is done" : all === 2 ? "both signals are done" : `all ${all} signals are done`,
    focus: "Start focus",
    endDay: "End day",
    changeDay: "Day ended, change it",
  },

  tasks: {
    today: "Tasks today",
    task: "Task",
    add: "Add a task",
    fresh: "New task",
    example: "Like: Edit photos 30m",
    openToday: (count: number) => (count === 0 ? "Nothing open today" : `${count} open today`),
    progress: (done: number, all: number) => `${done} of ${all} tasks done`,
    allDone: "All done",
    left: (amount: string) => `${amount} left`,
    deleted: "Task deleted",
    time: (text: string) => `Time for ${text}`,
    howLong: "How long will it take?",
    noTime: "No time",
    lists: {
      today: { title: "Today", empty: "Nothing open for today", move: "Move to today" },
      week: { title: "This week", empty: "Nothing planned", move: "Move to this week" },
      later: { title: "Later", empty: "Nothing waiting", move: "Move to later" },
    },
  },

  habits: {
    title: "Habits",
    add: "Add habit",
    fresh: "New habit",
    first: "Add your first habit",
    hint: "Add the habits you want to keep track of.",
    all: "All habits",
    open: "Open habits",
    allDone: "All done today",
    progress: (done: number, all: number) => `${done} of ${all} done today`,
    today: (name: string) => `${name}, today`,
    inARow: (count: number) => `${days(count)} in a row`,
    noStreak: "No streak yet",
    stillOpen: "Still open today",
    best: (count: number) => `Best: ${days(count)}`,
    never: "Not done yet",
    since: (count: number, month: string) => `${days(count)} since ${month}`,
    emptyTitle: "Which habits do you want to keep up?",
    emptyText:
      "Start with one or two small ones. Every day you do them gets a tile and adds to your streak.",
    archived: (name: string) => `"${name}" archived`,
    archive: (count: number) => `Archived (${count})`,
    bringBack: "Bring back",
    name: "Habit name",
    rename: (name: string) => `Rename ${name}`,
    toArchive: (name: string) => `Archive ${name}`,
    iconOf: (name: string) => `Icon of ${name}`,
    changeIcon: "Change icon",
  },

  calendar: {
    previous: "Month before",
    following: "Month after",
    plans: "Plans",
    none: "Nothing planned",
    what: "What do you want to plan?",
    time: "Time",
    repeat: { never: "Once", week: "Every week", month: "Every month", year: "Every year" },
    add: "Add",
    fresh: "New plan",
    deleted: "Plan deleted",
    coming: "Coming up",
    comingNone: "Nothing in the next months",
    inDays: (count: number) =>
      count === 0 ? "today" : count === 1 ? "tomorrow" : `in ${count} days`,
    dayOf: (day: number, all: number) => `day ${day} of ${all}`,
    more: (count: number) => `+${count} more`,
    open: "Open calendar",
    special: "Special days",
    sets: {
      world: "World",
      islamic: "Islamic days",
      turkey: "Türkiye",
      persian: "Persian culture",
    },
    names: { gregory: "Gregorian", persian: "Persian", "islamic-umalqura": "Hijri" },
    moon: "Islamic days follow the Umm al-Qura calendar. In some countries they are a day earlier or later: change it in the settings.",
  },

  usage: {
    title: "Screen time",
    soFar: "so far",
    sum: (active: string, idle: string) => `${active} active, ${idle} idle`,
    activeMeans: "Active: an app is in front and you use the keyboard or mouse, or it plays sound.",
    idleMeans: "Idle: nothing happened for 5 minutes or more.",
    notCounted: "Locked and asleep are not counted.",
    startedTitle: "Counting has started",
    startedText: "Your apps show up here after the first full minute.",
    same: (weekday: string) => `about the same as last ${weekday}`,
    more: (amount: string, weekday: string) => `${amount} more than last ${weekday}`,
    less: (amount: string, weekday: string) => `${amount} less than last ${weekday}`,
    apps: "Apps",
    changeGroups: "Change groups",
    rest: "Under a minute each",
    groupOf: (app: string) => `Group of ${app}`,
    fewer: "Show fewer",
    showAll: (count: number) => `Show all ${count}`,
    whereTitle: "Where it went",
    nothing: "Nothing recorded",
    used: (from: string, to: string) => `Used from ${from} to ${to}`,
    span: (from: string, to: string) => `${from} to ${to}`,
    groups: { create: "Create", code: "Code", browse: "Browse", chat: "Chat", other: "Other" },
    active: (amount: string) => `${amount} active`,
  },

  history: {
    detail: (active: string, from: string, to: string, idle: string) =>
      `${active} at the computer, from ${from} to ${to}, ${idle} idle`,
    noTime: "No screen time",
    before: "Day before",
    after: "Day after",
    theDay: "The day",
    emptyTitle: "Nothing was recorded on this day",
    emptyText: "Orb counts while this computer is on and in use.",
    noSignals: "No signals on this day.",
  },

  insights: {
    title: "Your week",
    span: (from: string, to: string) => `${from} to ${to}`,
    emptyTitle: "Your week starts here",
    emptyText:
      "Once you use Orb for a day, you see here where your time went and what you finished.",
    noSignals: "You entered no signals this week.",
    finished: (done: number, all: number) => `You finished ${done} of ${all} signals`,
    same: "as many as the week before",
    more: (count: number) => `${count} more than the week before`,
    fewer: (count: number) => `${count} fewer than the week before`,
    most: (group: string) => `Most of your time went to ${group}.`,
    otherApps: "other apps",
    nothing: "Nothing was recorded this week.",
    total: (total: string, average: string, used: number) =>
      `${total} in total, ${average} a day${used < 7 ? ` on ${days(used)} with use` : ""}`,
    share: "Share your week",
    shareLabel: (done: number, all: number) =>
      `${done} of ${all} signals done this week. Made with Orb.`,
    saveImage: "Save as image",
    saved: "Saved in your Pictures folder.",
    show: "Show",
    cardNumber: (done: number, all: number) => `${done} of ${all}`,
    cardLine: "signals done this week",
    cardMade: "Made with Orb",
  },

  focus: {
    title: "Focus",
    shrink: "Keep only the small timer",
    less: "5 minutes less",
    more: "5 minutes more",
    over: "Time is up",
    paused: "Paused",
    pausedOn: (text: string) => `Paused: ${text}`,
    again: "5 more minutes",
    pause: "Pause",
    leave: "Leave",
    leaveFocus: "Leave focus",
    openOrb: "Open in Orb",
  },

  widget: {
    open: "Open Orb",
    summary: (done: number, all: number) => `${done}/${all} signals done`,
    none: "No signals yet",
    set: "Set",
    expand: "Expand",
    collapse: "Minimize",
    newTask: "New task",
    addTask: "Add a task",
    add: "Add",
    dayEnded: "Day ended",
    label: (summary: string) => `Today: ${summary}`,
  },

  evening: {
    title: "How was today",
    question: (words: string) => `${words}?`,
    atTheScreen: (amount: string) => `${amount} at the screen`,
    noSignals: "You entered no signals today.",
    shutDown: "Save and shut down",
    sleep: "Save and sleep",
    saveOnly: "Save only",
  },

  settings: {
    groups: {
      you: "You",
      day: "Your day",
      calendar: "Calendar",
      computer: "On this computer",
      data: "Your data",
    },
    name: "Your name",
    nameHint: "Orb greets you with it.",
    noName: "No name",
    language: "Language",
    languageHint: "Of the whole app, the widget and the tray menu.",
    look: "Look",
    lookHint: "Light, dark, or whatever Windows uses.",
    sounds: "Sounds",
    soundsHint: "When you add or finish something, when the focus time is over, and with a plan reminder.",
    limit: "Signals a day",
    limitHint: "Three keep you focused. Allow more if your days need it.",
    dayStart: "New day starts at",
    dayStartHint: "Anything you do before this time still belongs to the day before.",
    remind: "Remind before shutdown",
    remindHint:
      "If the day is not ended yet, Windows asks before it shuts down. You can always shut down anyway.",
    from: "From",
    remindFrom: "Remind from",
    plans: "Plan reminders",
    plansHint:
      "When the time of a plan comes, Windows shows a message that stays until you close it.",
    plansBlocked:
      "Windows is not showing messages from Orb. Allow them in the Windows settings, under System > Notifications.",
    mainCalendar: "Main calendar",
    mainCalendarHint: "Months and dates in all of Orb follow it.",
    weekStart: "Week starts on",
    weekStartHint: "In the calendar and the map of your habits.",
    special: "Special days",
    specialHint: "Orb tells you when today is one of them.",
    shift: "Hijri date",
    shiftHint: "If the new moon was seen a day earlier or later where you live.",
    shifts: { "-1": "1 day less", "0": "As is", "1": "1 day more" },
    widget: "Widget",
    widgetHint: "On the desktop, in front of every window, or a strip on the right edge.",
    widgets: { desktop: "Desktop", top: "On top", strip: "Edge strip" },
    autostart: "Start with Windows",
    autostartHint: "Orb waits in the tray after you sign in.",
    autostartTest: "The test version never starts with Windows.",
    backups: "Backups",
    backupsHint: "Made on the first use of every day. The newest 14 are kept.",
    restored: (time: string) => `Everything is back to ${time}.`,
    beforeRestore: "before a restore",
    beforeUpdate: "before an update",
    restoreAsk: "Replace everything in Orb? Today's state is backed up first.",
    restore: "Restore",
    folder: "Where it is",
    openFolder: "Open folder",
    about: (version: string) => `Orb ${version}. Everything stays on this computer. Icons by Phosphor.`,
  },

  /** In the texts, [these] are keys and *these* are examples. */
  guide: {
    detail: "A day with Orb in four steps",
    steps: {
      morning: {
        title: "Morning",
        text: "Orb asks for your signals: the three things you want to finish today.",
      },
      day: {
        title: "During the day",
        text: "Tick a signal on the widget or on the Today page. Every finished signal lights an arc.",
      },
      focus: {
        title: "When you need quiet",
        text: "Start focus. One signal, one timer, and a small timer in the corner of your screen.",
      },
      evening: {
        title: "Evening",
        text: "End day: move what is open to tomorrow, tick your habits, then shut down or sleep.",
      },
    },
    topicsTitle: "Good to know",
    open: (page: string) => `Open ${page}`,
    topics: {
      task: {
        title: "Write a task quickly",
        text: [
          "Press [Ctrl K] anywhere in Orb, write the task and press [Enter]. A time at the end is understood: *Edit photos 30m*, *Report 1h 30m*.",
          "On the Tasks page you drag tasks between Today, This week and Later. Click the time of a task to change it.",
        ],
      },
      signal: {
        title: "Turn a task into a signal",
        text: [
          "Move the mouse over a task and press the target. It moves up to today's signals. The same button next to a signal turns it back into a task.",
          "A day has three signals. If you need more, allow up to seven in the settings.",
        ],
      },
      focus: {
        title: "Focus on one signal",
        text: [
          "Press Start focus on the Today page. The timer starts at 25 minutes; use −5 and +5 to change it, and Orb remembers your choice.",
          "The small timer stays in front of every window. Drag it where you like. Move the mouse over it to finish the signal, open Orb or leave.",
        ],
      },
      habits: {
        title: "Habits and streaks",
        text: [
          "A streak counts the days in a row. The flame is lit when today is done. Until the day ends, an open day breaks nothing.",
          "Did you forget to tick a day? Click its tile on the Habits page. Move the mouse over a habit to change its icon, rename it or archive it.",
        ],
      },
      calendar: {
        title: "Calendar and special days",
        text: [
          "Click a day and write what you plan. It can come back every week, month or year. If you give it a time, Windows reminds you when it comes. Today's plans also stand on the Today page and on the widget.",
          "Choose which special days you want to see: of the world, Islamic, of Türkiye or Persian. The calendar itself can be Gregorian, Persian or Hijri.",
        ],
      },
      time: {
        title: "Screen time",
        text: [
          "Orb counts the app in front of you. After 5 minutes without keyboard, mouse or sound it counts as idle. A locked or sleeping computer is not counted.",
          "Apps belong to five groups: Create, Code, Browse, Chat and Other. If a guess is wrong, use Change groups. History shows every past day.",
        ],
      },
      week: {
        title: "Look back at your week",
        text: [
          "Insights compares your last seven days with the seven before. Click a day to open it. Save as image makes a card with your signals, without the names of your apps.",
        ],
      },
      widget: {
        title: "The widget",
        text: [
          "It can sit on the desktop behind your windows, stay on top of them, or hide in a narrow strip on the right edge. Choose in the settings, and drag it where you like.",
        ],
      },
      shutdown: {
        title: "Shutting down",
        text: [
          "If your day is not ended yet, Windows asks before it shuts down. You can always shut down anyway. Orb never closes a program by force, so unsaved work is safe.",
        ],
      },
      data: {
        title: "Your data",
        text: [
          "Everything stays on this computer. Orb never goes online and has no account. It saves which app was open and for how long, never window titles, websites or what you type. A backup is made every day, and you can go back to one in the settings.",
        ],
      },
    },
    keysTitle: "Keys",
    keys: {
      add: "Add a task or go to a page",
      enter: "Add the task and write the next one",
      escape: "Close without saving",
      arrows: "Walk over the days of a habit or a month",
    },
  },
};

export type Texts = typeof en;
