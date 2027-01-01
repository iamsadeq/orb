import type { Texts } from "./en";

const rules = new Intl.PluralRules("ar");

/** The first two forms say the number themselves. */
function some(count: number, one: string, two: string, few: string, many: string, other: string) {
  const form = rules.select(count);
  if (form === "one") return one;
  if (form === "two") return two;
  return `${count} ${form === "few" ? few : form === "many" ? many : other}`;
}
const days = (count: number) => some(count, "يوم واحد", "يومان", "أيام", "يومًا", "يوم");
const signals = (count: number) =>
  some(count, "إشارة واحدة", "إشارتان", "إشارات", "إشارة", "إشارة");
/** Keeps a name in one piece, whichever way it is written. */
const name = (text: string) => `\u2068${text}\u2069`;

export const ar: Texts = {
  digits: (text) => text,
  comma: "، ",
  withName: (words, who) => `${words}، ${name(who)}`,
  duration: (hours, minutes) =>
    [hours > 0 && `${hours} س`, (minutes > 0 || hours === 0) && `${minutes} د`]
      .filter(Boolean)
      .join(" "),
  days,

  undo: "تراجع",
  edit: "تعديل",
  delete: "حذف",
  cancel: "إلغاء",
  save: "حفظ",
  done: "تم",
  notDone: "لم يتم",
  next: "متابعة",
  today: "اليوم",
  tomorrow: "غدًا",
  on: "تشغيل",
  off: "إيقاف",

  problems: {
    no_signal: "اكتب إشارة واحدة على الأقل.",
    new_day: "بدأ يوم جديد. راجع إشاراتك واحفظ مرة أخرى.",
    signals_full: "لا يتسع اليوم لهذا العدد من الإشارات. يمكنك زيادته من الإعدادات.",
    task_minutes: "يمكن أن تستغرق المهمة من دقيقة واحدة إلى 12 ساعة.",
    plan_incomplete: "تحتاج الخطة إلى نص ووقت صحيح.",
    backup_gone: "هذه النسخة الاحتياطية لم تعد موجودة.",
    backup_damaged: "هذه النسخة الاحتياطية تالفة.",
    day_not_saved: "لم يُحفظ يومك، لذلك لم يُنفَّذ أي شيء آخر.",
    not_shut_down: "حُفظ يومك، لكن Windows لم يتوقف عن التشغيل.",
    picture_failed: "تعذّر إنشاء الصورة.",
    cannot_write: "تعذّر حفظ الملف.",
    day_start_range: "يمكن أن يبدأ اليوم بين 00:00 و12:00.",
    not_a_time: "هذا ليس وقتًا صحيحًا.",
    test_autostart: "النسخة التجريبية لا تبدأ مع Windows.",
  },

  window: { minimize: "تصغير", maximize: "تكبير", restore: "استعادة", close: "إغلاق" },

  pages: {
    today: "اليوم",
    tasks: "المهام",
    habits: "العادات",
    calendar: "التقويم",
    history: "السجل",
    insights: "الملخص",
    guide: "طريقة الاستخدام",
    settings: "الإعدادات",
  },

  menu: {
    label: "الصفحات",
    local: "على هذا الحاسوب فقط",
    light: "فاتح",
    dark: "داكن",
    toLight: "التبديل إلى المظهر الفاتح",
    toDark: "التبديل إلى المظهر الداكن",
  },

  palette: {
    title: "إضافة سريعة",
    open: "أضف مهمة أو انتقل إلى صفحة",
    label: "اكتب مهمة أو اسم صفحة",
    placeholder: "اكتب مهمة، مثل: تعديل الصور 30 دقيقة",
    list: "ماذا تريد أن تفعل",
    add: (text) => `أضف إلى اليوم: ${name(text)}`,
    goTo: (page) => `الانتقال إلى ${page}`,
  },

  greeting: { morning: "صباح الخير", afternoon: "نهارك سعيد", evening: "مساء الخير" },

  welcome: {
    language: "مرحبًا. ما لغتك؟",
    languageHint: "يمكنك تغييرها من الإعدادات في أي وقت.",
    name: "بأي اسم أناديك؟",
    nameHint: "يستخدم Orb اسمك لتحيتك، ويبقى الاسم على هذا الحاسوب.",
    yourName: "اسمك",
    skip: "تخطي",
    theme: (who) =>
      who ? `سعدت بلقائك، ${name(who)}. فاتح أم داكن؟` : "سعدت بلقائك. فاتح أم داكن؟",
    themeHint: "يمكنك تغييره من أسفل القائمة في أي وقت.",
    ready: "كل شيء جاهز",
    readyHint:
      "اختر ثلاث إشارات كل يوم: ثلاثة أشياء تريد إنجازها. كل إشارة تنجزها تضيء قوسًا، كما ترى الآن.",
    start: "ابدأ",
  },

  themes: { dark: "داكن", light: "فاتح", system: "مثل Windows" },

  signals: {
    title: "الإشارات",
    one: (number) => `الإشارة ${number}`,
    position: (number, all) => `الإشارة ${number} من ${all}`,
    progress: (done, all) => `أُنجز ${done} من ${all}`,
    ask: (limit) => (limit === 3 ? "ما إشارات اليوم الثلاث؟" : "ما إشارات اليوم؟"),
    askHint: "أشياء قليلة تريد إنجازها اليوم. كل واحدة منها تضيء قوسًا.",
    set: "حدّد إشارات اليوم",
    edit: "تعديل الإشارات",
    add: "إضافة إشارة",
    editTitle: "تعديل إشارات اليوم",
    carried: "من يوم سابق",
    placeholder: "شيء تريد إنجازه",
    start: "ابدأ اليوم",
    later: "لاحقًا",
    stillOpen: (day) => `ما زال مفتوحًا منذ ${day}`,
    moveToToday: "نقل إلى اليوم",
    focusOn: (text) => `التركيز على ${name(text)}`,
    finish: "تمت الإشارة",
    toTask: "تحويل إلى مهمة",
    fromTask: "اجعلها من إشارات اليوم",
    isSignal: "أصبحت من إشارات اليوم",
    isTask: "أصبحت مهمة لليوم",
    full: (limit) => `في هذا اليوم ${signals(limit)} بالفعل`,
    allow: (limit) => `السماح بـ ${limit}`,
    most: (limit) => `أكثر من ${limit} إشارات لن تبقى إشارات`,
  },

  todayPage: {
    none: "لا إشارات بعد",
    allDone: () => "أُنجزت كل الإشارات",
    focus: "ابدأ التركيز",
    endDay: "إنهاء اليوم",
    changeDay: "انتهى اليوم، تعديل",
  },

  tasks: {
    today: "مهام اليوم",
    task: "مهمة",
    add: "إضافة مهمة",
    fresh: "مهمة جديدة",
    example: "مثل: تعديل الصور 30 دقيقة",
    openToday: (count) =>
      count === 0
        ? "لا مهام مفتوحة اليوم"
        : `مفتوح اليوم: ${some(count, "مهمة واحدة", "مهمتان", "مهام", "مهمة", "مهمة")}`,
    progress: (done, all) => `أُنجز ${done} من ${all}`,
    allDone: "أُنجز كل شيء",
    left: (amount) => `بقي ${amount}`,
    deleted: "حُذفت المهمة",
    time: (text) => `مدة ${name(text)}`,
    howLong: "كم ستستغرق؟",
    noTime: "بلا مدة",
    lists: {
      today: { title: "اليوم", empty: "لا مهام مفتوحة لليوم", move: "نقل إلى اليوم" },
      week: { title: "هذا الأسبوع", empty: "لا مهام مخططة", move: "نقل إلى هذا الأسبوع" },
      later: { title: "لاحقًا", empty: "لا مهام منتظرة", move: "تأجيل إلى وقت لاحق" },
    },
  },

  habits: {
    title: "العادات",
    add: "إضافة عادة",
    fresh: "عادة جديدة",
    first: "أضف عادتك الأولى",
    hint: "أضف العادات التي تريد متابعتها.",
    all: "كل العادات",
    open: "فتح العادات",
    allDone: "اكتملت كلها اليوم",
    progress: (done, all) => `اكتمل اليوم ${done} من ${all}`,
    today: (habit) => `${name(habit)}، اليوم`,
    inARow: (count) => `${days(count)} على التوالي`,
    noStreak: "لا سلسلة بعد",
    stillOpen: "ما زال اليوم مفتوحًا",
    best: (count) => `الأفضل: ${days(count)}`,
    never: "لم تتم بعد",
    since: (count, month) => `${days(count)} منذ ${month}`,
    emptyTitle: "ما العادات التي تريد المحافظة عليها؟",
    emptyText: "ابدأ بعادة صغيرة أو اثنتين. كل يوم تنجزها فيه يملأ مربعًا ويطيل سلسلتك.",
    archived: (habit) => `أُرشفت ${name(habit)}`,
    archive: (count) => `الأرشيف (${count})`,
    bringBack: "استعادة",
    name: "اسم العادة",
    rename: (habit) => `تغيير اسم ${name(habit)}`,
    toArchive: (habit) => `أرشفة ${name(habit)}`,
    iconOf: (habit) => `رمز ${name(habit)}`,
    changeIcon: "تغيير الرمز",
  },

  calendar: {
    previous: "الشهر السابق",
    following: "الشهر التالي",
    plans: "الخطط",
    none: "لا خطط",
    what: "ماذا تريد أن تخطط؟",
    time: "الوقت",
    repeat: { never: "مرة واحدة", week: "كل أسبوع", month: "كل شهر", year: "كل سنة" },
    add: "إضافة",
    fresh: "خطة جديدة",
    deleted: "حُذفت الخطة",
    coming: "قريبًا",
    comingNone: "لا شيء في الأشهر القادمة",
    inDays: (count) =>
      count === 0
        ? "اليوم"
        : count === 1
          ? "غدًا"
          : `بعد ${some(count, "يوم", "يومين", "أيام", "يومًا", "يوم")}`,
    dayOf: (day, all) => `اليوم ${day} من ${all}`,
    more: (count) => `+${count} أخرى`,
    open: "فتح التقويم",
    special: "أيام خاصة",
    sets: {
      world: "عالمية",
      islamic: "إسلامية",
      turkey: "تركيا",
      persian: "الثقافة الفارسية",
    },
    names: { gregory: "ميلادي", persian: "هجري شمسي", "islamic-umalqura": "هجري" },
    moon: "الأيام الإسلامية بحسب تقويم أم القرى. قد تتقدم أو تتأخر يومًا في بعض البلدان، ويمكنك ضبط ذلك من الإعدادات.",
  },

  usage: {
    title: "وقت الشاشة",
    soFar: "حتى الآن",
    sum: (active, idle) => `${active} نشاط، ${idle} خمول`,
    activeMeans: "النشاط: تطبيق في المقدمة مع استخدام لوحة المفاتيح أو الفأرة، أو تشغيل صوت.",
    idleMeans: "الخمول: لم يحدث شيء لمدة 5 دقائق أو أكثر.",
    notCounted: "لا يُحسب وقت القفل أو السكون.",
    startedTitle: "بدأ العدّ",
    startedText: "تظهر تطبيقاتك هنا بعد أول دقيقة كاملة.",
    same: (weekday) => `مثل ${weekday} الماضي تقريبًا`,
    more: (amount, weekday) => `أكثر من ${weekday} الماضي بمقدار ${amount}`,
    less: (amount, weekday) => `أقل من ${weekday} الماضي بمقدار ${amount}`,
    apps: "التطبيقات",
    changeGroups: "تغيير المجموعات",
    rest: "أقل من دقيقة لكل منها",
    groupOf: (app) => `مجموعة ${name(app)}`,
    fewer: "عرض أقل",
    showAll: (count) => `عرض الكل (${count})`,
    whereTitle: "أين ذهب الوقت",
    nothing: "لا شيء مسجّل",
    used: (from, to) => `الاستخدام من ${from} إلى ${to}`,
    span: (from, to) => `من ${from} إلى ${to}`,
    groups: {
      create: "إبداع",
      code: "برمجة",
      browse: "تصفح",
      chat: "محادثة",
      other: "أخرى",
    },
    active: (amount) => `${amount} نشاط`,
  },

  history: {
    detail: (active, from, to, idle) =>
      `${active} أمام الحاسوب، من ${from} إلى ${to}، منها خمول ${idle}`,
    noTime: "لا وقت شاشة",
    before: "اليوم السابق",
    after: "اليوم التالي",
    theDay: "مجرى اليوم",
    emptyTitle: "لم يُسجَّل شيء في هذا اليوم",
    emptyText: "يعدّ Orb الوقت عندما يكون هذا الحاسوب قيد الاستخدام.",
    noSignals: "لا إشارات في هذا اليوم.",
  },

  insights: {
    title: "أسبوعك",
    span: (from, to) => `من ${from} إلى ${to}`,
    emptyTitle: "أسبوعك يبدأ هنا",
    emptyText: "بعد يوم واحد من استخدام Orb سترى هنا أين ذهب وقتك وماذا أنجزت.",
    noSignals: "لم تُدخل أي إشارة هذا الأسبوع.",
    finished: (done, all) => `أنجزت ${done} من ${all} من الإشارات`,
    same: "مثل الأسبوع السابق",
    more: (count) => `بزيادة ${count} عن الأسبوع السابق`,
    fewer: (count) => `بنقص ${count} عن الأسبوع السابق`,
    most: (group) => `ذهب معظم وقتك إلى: ${group}.`,
    otherApps: "تطبيقات أخرى",
    nothing: "لم يُسجَّل شيء هذا الأسبوع.",
    total: (total, average, used) =>
      `المجموع ${total}، بمعدل ${average} في اليوم${used < 7 ? ` (أيام الاستخدام: ${used})` : ""}`,
    share: "شارك أسبوعك",
    shareLabel: (done, all) => `أُنجز ${done} من ${all} من الإشارات هذا الأسبوع. صُنع بواسطة Orb.`,
    saveImage: "حفظ كصورة",
    saved: "حُفظت في مجلد الصور.",
    show: "عرض",
    cardNumber: (done, all) => `${done} من ${all}`,
    cardLine: "إشارات أُنجزت هذا الأسبوع",
    cardMade: "صُنع بواسطة Orb",
  },

  focus: {
    title: "التركيز",
    shrink: "إبقاء المؤقت الصغير فقط",
    less: "تقليل 5 دقائق",
    more: "زيادة 5 دقائق",
    over: "انتهى الوقت",
    paused: "متوقف مؤقتًا",
    pausedOn: (text) => `متوقف: ${name(text)}`,
    again: "5 دقائق أخرى",
    pause: "إيقاف مؤقت",
    leave: "خروج",
    leaveFocus: "الخروج من التركيز",
    openOrb: "فتح في Orb",
  },

  widget: {
    open: "فتح Orb",
    summary: (done, all) => `أُنجز ${done} من ${all}`,
    none: "لا إشارات بعد",
    set: "حدّد",
    expand: "توسيع",
    collapse: "تصغير",
    newTask: "مهمة جديدة",
    addTask: "إضافة مهمة",
    add: "إضافة",
    dayEnded: "انتهى اليوم",
    label: (summary) => `اليوم: ${summary}`,
  },

  evening: {
    title: "كيف كان يومك",
    question: (words) => `${words}؟`,
    atTheScreen: (amount) => `${amount} أمام الشاشة`,
    noSignals: "لم تُدخل إشارات اليوم.",
    shutDown: "حفظ وإيقاف التشغيل",
    sleep: "حفظ وسكون",
    saveOnly: "حفظ فقط",
  },

  settings: {
    groups: {
      you: "أنت",
      day: "يومك",
      calendar: "التقويم",
      computer: "على هذا الحاسوب",
      data: "بياناتك",
    },
    name: "اسمك",
    nameHint: "يحييك Orb به.",
    noName: "بلا اسم",
    language: "اللغة",
    languageHint: "لغة التطبيق كله والأداة وقائمة شريط المهام.",
    look: "المظهر",
    lookHint: "فاتح أو داكن أو كما في Windows.",
    sounds: "الأصوات",
    soundsHint: "عند إضافة شيء أو إنجازه، وعند انتهاء وقت التركيز، ومع التذكير بالخطط.",
    limit: "عدد الإشارات في اليوم",
    limitHint: "ثلاث إشارات تحافظ على تركيزك. اسمح بالمزيد إذا احتاج يومك إلى ذلك.",
    dayStart: "يبدأ اليوم الجديد في",
    dayStartHint: "كل ما تفعله قبل هذا الوقت يُحسب لليوم السابق.",
    remind: "تذكير قبل إيقاف التشغيل",
    remindHint:
      "إذا لم ينتهِ اليوم بعد، يسألك Windows قبل إيقاف التشغيل. يمكنك إيقاف التشغيل على أي حال.",
    from: "من",
    remindFrom: "التذكير ابتداءً من",
    plans: "التذكير بالخطط",
    plansHint:
      "عندما يحين وقت خطة يعرض Windows إشعارًا يبقى على الشاشة حتى تغلقه.",
    plansBlocked:
      "لا يعرض Windows إشعارات Orb الآن. اسمح بها في إعدادات Windows، في قسم النظام ثم الإشعارات.",
    mainCalendar: "التقويم الأساسي",
    mainCalendarHint: "تتبعه الأشهر والتواريخ في Orb كله.",
    weekStart: "يبدأ الأسبوع يوم",
    weekStartHint: "في التقويم وخريطة العادات.",
    special: "أيام خاصة",
    specialHint: "يخبرك Orb إذا كان اليوم واحدًا منها.",
    shift: "التاريخ الهجري",
    shiftHint: "إذا رُئي الهلال في بلدك قبل ذلك بيوم أو بعده.",
    shifts: { "-1": "ناقص يوم", "0": "كما هو", "1": "زائد يوم" },
    widget: "الأداة",
    widgetHint: "على سطح المكتب، أو أمام كل النوافذ، أو شريط على الحافة اليمنى.",
    widgets: { desktop: "سطح المكتب", top: "في المقدمة", strip: "شريط جانبي" },
    autostart: "البدء مع Windows",
    autostartHint: "ينتظر Orb في شريط المهام بعد تسجيل الدخول.",
    autostartTest: "النسخة التجريبية لا تبدأ مع Windows.",
    backups: "النسخ الاحتياطية",
    backupsHint: "تُنشأ عند أول استخدام في كل يوم، ويُحتفظ بأحدث 14 نسخة.",
    restored: (time) => `عاد كل شيء إلى ${time}.`,
    beforeRestore: "قبل استعادة",
    beforeUpdate: "قبل تحديث",
    restoreAsk: "استبدال كل شيء في Orb؟ تُحفظ نسخة من الوضع الحالي أولًا.",
    restore: "استعادة",
    folder: "مكان الحفظ",
    openFolder: "فتح المجلد",
    about: (version) => `${name(`Orb ${version}`)}. كل شيء يبقى على هذا الحاسوب. الرموز من Phosphor.`,
  },

  guide: {
    detail: "يوم مع Orb في أربع خطوات",
    steps: {
      morning: {
        title: "الصباح",
        text: "يسألك Orb عن إشاراتك: ثلاثة أشياء تريد إنجازها اليوم.",
      },
      day: {
        title: "خلال اليوم",
        text: "ضع علامة على الإشارة في الأداة أو في صفحة اليوم. كل إشارة منجزة تضيء قوسًا.",
      },
      focus: {
        title: "عندما تحتاج إلى الهدوء",
        text: "ابدأ التركيز: إشارة واحدة ومؤقت واحد، ومؤقت صغير في زاوية الشاشة.",
      },
      evening: {
        title: "المساء",
        text: "إنهاء اليوم: انقل ما بقي مفتوحًا إلى الغد، وعلّم عاداتك، ثم أوقف التشغيل أو اختر السكون.",
      },
    },
    topicsTitle: "من المفيد أن تعرف",
    open: (page) => `فتح صفحة ${page}`,
    topics: {
      task: {
        title: "كتابة مهمة بسرعة",
        text: [
          "اضغط [Ctrl K] في أي مكان في Orb، واكتب المهمة ثم اضغط [Enter]. تُفهم المدة في النهاية: *تعديل الصور 30 دقيقة*، *تقرير 1 ساعة 30 دقيقة*.",
          "في صفحة المهام اسحب المهام بين اليوم وهذا الأسبوع ولاحقًا. اضغط على مدة المهمة لتغييرها.",
        ],
      },
      signal: {
        title: "تحويل مهمة إلى إشارة",
        text: [
          "مرّر الفأرة فوق المهمة واضغط رمز الهدف، فتنتقل إلى إشارات اليوم. والزر نفسه بجانب الإشارة يعيدها مهمة.",
          "في اليوم ثلاث إشارات. إذا احتجت إلى المزيد فاسمح بما يصل إلى سبع من الإعدادات.",
        ],
      },
      focus: {
        title: "التركيز على إشارة واحدة",
        text: [
          "اضغط ابدأ التركيز في صفحة اليوم. يبدأ المؤقت من 25 دقيقة، ويمكنك تغييره بالزرين −5 و+5، ويتذكر Orb اختيارك.",
          "يبقى المؤقت الصغير أمام كل النوافذ. اسحبه إلى حيث تريد، ومرّر الفأرة فوقه لإنجاز الإشارة أو فتح Orb أو الخروج.",
        ],
      },
      habits: {
        title: "العادات والسلاسل",
        text: [
          "تعدّ السلسلة الأيام المتتالية. تشتعل الشعلة عندما يكتمل اليوم، واليوم المفتوح لا يقطع السلسلة حتى ينتهي.",
          "نسيت تعليم أحد الأيام؟ اضغط مربعه في صفحة العادات. ومرّر الفأرة فوق العادة لتغيير رمزها أو اسمها أو أرشفتها.",
        ],
      },
      calendar: {
        title: "التقويم والأيام الخاصة",
        text: [
          "اضغط على يوم واكتب خطتك. يمكن أن تتكرر كل أسبوع أو شهر أو سنة. وإذا حددت لها وقتًا يذكّرك Windows عندما يحين. وتظهر خطط اليوم أيضًا في صفحة اليوم وفي الأداة.",
          "اختر الأيام الخاصة التي تريد رؤيتها: عالمية أو إسلامية أو تركية أو فارسية. ويمكن أن يكون التقويم نفسه ميلاديًا أو هجريًا أو هجريًا شمسيًا.",
        ],
      },
      time: {
        title: "وقت الشاشة",
        text: [
          "يعدّ Orb التطبيق الذي أمامك. بعد 5 دقائق بلا لوحة مفاتيح أو فأرة أو صوت يُحسب الوقت خمولًا. ولا يُحسب الحاسوب المقفل أو النائم.",
          "للتطبيقات خمس مجموعات: إبداع وبرمجة وتصفح ومحادثة وأخرى. إذا كان التخمين خاطئًا فاستخدم تغيير المجموعات. ويعرض السجل كل يوم مضى.",
        ],
      },
      week: {
        title: "نظرة على أسبوعك",
        text: [
          "يقارن الملخص أيامك السبعة الأخيرة بالسبعة التي قبلها. اضغط على يوم لفتحه. وحفظ كصورة يصنع بطاقة بإشاراتك دون أسماء تطبيقاتك.",
        ],
      },
      widget: {
        title: "الأداة",
        text: [
          "يمكن أن تبقى على سطح المكتب خلف نوافذك، أو أمامها كلها، أو في شريط ضيق على الحافة اليمنى. اختر ذلك من الإعدادات واسحبها إلى حيث تريد.",
        ],
      },
      shutdown: {
        title: "إيقاف التشغيل",
        text: [
          "إذا لم ينتهِ يومك بعد، يسألك Windows قبل إيقاف التشغيل. يمكنك إيقافه على أي حال. لا يغلق Orb أي برنامج بالقوة، فعملك غير المحفوظ في أمان.",
        ],
      },
      data: {
        title: "بياناتك",
        text: [
          "كل شيء يبقى على هذا الحاسوب. لا يتصل Orb بالإنترنت ولا يحتاج إلى حساب. يحفظ اسم التطبيق المفتوح ومدته فقط، ولا يحفظ أبدًا عناوين النوافذ أو المواقع أو ما تكتبه. تُنشأ نسخة احتياطية كل يوم، ويمكنك الرجوع إلى إحداها من الإعدادات.",
        ],
      },
    },
    keysTitle: "المفاتيح",
    keys: {
      add: "إضافة مهمة أو الانتقال إلى صفحة",
      enter: "إضافة المهمة وكتابة التالية",
      escape: "إغلاق دون حفظ",
      arrows: "التنقل بين أيام العادة أو الشهر",
    },
  },
};
