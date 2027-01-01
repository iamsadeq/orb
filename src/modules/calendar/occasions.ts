import { addDays, calendar, numbersOf, weekdayOf, type Calendar, type DaySet } from "../../core/dates";
import { language, type Language } from "../../core/i18n";

/** Only in the languages where the day is known by this name. */
type Names = Partial<Record<Language, string>>;
type Rule = { set: DaySet; on: (day: string) => number; length: number; names: Names };

/** On a date of a calendar, for one day or several. */
const dated =
  (set: DaySet, kind: Calendar) =>
  (month: number, first: number, names: Names, length = 1): Rule => ({
    set,
    names,
    length,
    on: (day) => {
      const now = numbersOf(day, kind);
      const nth = now.day - first + 1;
      return now.month === month && nth >= 1 && nth <= length ? nth : 0;
    },
  });
const world = dated("world", "gregory");
const turkey = dated("turkey", "gregory");
const islamic = dated("islamic", "islamic-umalqura");
const persian = dated("persian", "persian");

/** "The second Sunday of May" */
const sunday = (nth: number, month: number, names: Names): Rule => ({
  set: "turkey",
  names,
  length: 1,
  on: (day) => {
    const now = numbersOf(day, "gregory");
    return Number(now.month === month && weekdayOf(day) === 0 && Math.ceil(now.day / 7) === nth);
  },
});

/** The evening before the last Wednesday of the Persian year. */
const lastWednesday: Rule = {
  set: "persian",
  length: 1,
  names: {
    en: "Chaharshanbe Suri",
    tr: "Çarşamba Suri",
    ar: "چهارشنبه سوري",
    fa: "چهارشنبه‌سوری",
  },
  on: (day) =>
    Number(
      weekdayOf(day) === 2 &&
        numbersOf(addDays(day, 1), "persian").month === 12 &&
        numbersOf(addDays(day, 8), "persian").month === 1,
    ),
};

/** Holy nights stand on the day whose evening they begin with. */
const RULES: Rule[] = [
  islamic(10, 1, { en: "Eid al-Fitr", tr: "Ramazan Bayramı", ar: "عيد الفطر", fa: "عید فطر" }, 3),
  islamic(12, 10, { en: "Eid al-Adha", tr: "Kurban Bayramı", ar: "عيد الأضحى", fa: "عید قربان" }, 4),
  islamic(12, 9, {
    en: "Day of Arafah",
    tr: "Kurban Bayramı arifesi",
    ar: "يوم عرفة",
    fa: "روز عرفه",
  }),
  islamic(9, 1, {
    en: "First day of Ramadan",
    tr: "Ramazan'ın ilk günü",
    ar: "أول أيام رمضان",
    fa: "آغاز ماه رمضان",
  }),
  islamic(9, 26, { en: "Night of Qadr", tr: "Kadir Gecesi", ar: "ليلة القدر", fa: "شب قدر" }),
  islamic(8, 14, {
    en: "Night of Baraat",
    tr: "Berat Kandili",
    ar: "ليلة النصف من شعبان",
    fa: "شب برات",
  }),
  islamic(7, 26, {
    en: "Night of the Miraj",
    tr: "Miraç Kandili",
    ar: "ليلة الإسراء والمعراج",
    fa: "شب معراج",
  }),
  islamic(3, 11, { tr: "Mevlid Kandili" }),
  islamic(3, 12, { en: "Birth of the Prophet", ar: "المولد النبوي", fa: "میلاد پیامبر" }),
  islamic(1, 1, {
    en: "Islamic New Year",
    tr: "Hicri yılbaşı",
    ar: "رأس السنة الهجرية",
    fa: "آغاز سال قمری",
  }),
  islamic(1, 10, { en: "Ashura", tr: "Aşure Günü", ar: "يوم عاشوراء", fa: "عاشورا" }),

  persian(1, 1, { en: "Nowruz", tr: "Nevruz", ar: "عيد النوروز", fa: "نوروز" }, 4),
  persian(1, 13, { en: "Sizdah Bedar", tr: "Sizdah Bedar", ar: "سيزده بدر", fa: "سیزده‌بدر" }),
  persian(1, 25, { en: "Attar Day", tr: "Attar Günü", ar: "يوم العطار", fa: "روز عطار" }),
  persian(2, 1, { en: "Saadi Day", tr: "Sadi Günü", ar: "يوم سعدي", fa: "روز سعدی" }),
  persian(2, 25, {
    en: "Ferdowsi Day",
    tr: "Firdevsi Günü",
    ar: "يوم الفردوسي",
    fa: "روز فردوسی",
  }),
  persian(2, 28, { en: "Khayyam Day", tr: "Hayyam Günü", ar: "يوم الخيام", fa: "روز خیام" }),
  persian(4, 13, { en: "Tirgan", tr: "Tirgan", ar: "تيرگان", fa: "جشن تیرگان" }),
  persian(7, 8, { en: "Rumi Day", tr: "Mevlana Günü", ar: "يوم الرومي", fa: "روز مولوی" }),
  persian(7, 16, { en: "Mehregan", tr: "Mihrican", ar: "مهرگان", fa: "جشن مهرگان" }),
  persian(7, 20, { en: "Hafez Day", tr: "Hafız Günü", ar: "يوم حافظ", fa: "روز حافظ" }),
  persian(9, 30, { en: "Yalda Night", tr: "Yelda Gecesi", ar: "ليلة يلدا", fa: "شب یلدا" }),
  persian(11, 10, { en: "Sadeh", tr: "Sade Bayramı", ar: "سده", fa: "جشن سده" }),
  persian(12, 5, {
    en: "Sepandarmazgan",
    tr: "Sepandarmazgan",
    ar: "سپندارمذگان",
    fa: "سپندارمذگان",
  }),
  lastWednesday,

  turkey(3, 18, {
    en: "Çanakkale Victory Day",
    tr: "Çanakkale Zaferi",
    ar: "يوم نصر جناق قلعة",
    fa: "روز پیروزی چاناک‌قلعه",
  }),
  turkey(3, 21, { en: "Nowruz", tr: "Nevruz", ar: "عيد النوروز", fa: "نوروز" }),
  turkey(4, 23, {
    en: "National Sovereignty and Children's Day",
    tr: "Ulusal Egemenlik ve Çocuk Bayramı",
    ar: "يوم السيادة الوطنية والطفل",
    fa: "روز حاکمیت ملی و کودک",
  }),
  sunday(2, 5, { en: "Mother's Day", tr: "Anneler Günü", ar: "عيد الأم", fa: "روز مادر" }),
  turkey(5, 19, {
    en: "Atatürk, Youth and Sports Day",
    tr: "Atatürk'ü Anma, Gençlik ve Spor Bayramı",
    ar: "يوم أتاتورك والشباب والرياضة",
    fa: "روز آتاتورک، جوانان و ورزش",
  }),
  turkey(5, 29, {
    en: "Conquest of Istanbul",
    tr: "İstanbul'un Fethi",
    ar: "فتح إسطنبول",
    fa: "فتح استانبول",
  }),
  sunday(3, 6, { en: "Father's Day", tr: "Babalar Günü", ar: "عيد الأب", fa: "روز پدر" }),
  turkey(7, 15, {
    en: "Democracy and National Unity Day",
    tr: "Demokrasi ve Millî Birlik Günü",
    ar: "يوم الديمقراطية والوحدة الوطنية",
    fa: "روز دموکراسی و وحدت ملی",
  }),
  turkey(8, 30, { en: "Victory Day", tr: "Zafer Bayramı", ar: "عيد النصر", fa: "روز پیروزی" }),
  turkey(10, 29, {
    en: "Republic Day",
    tr: "Cumhuriyet Bayramı",
    ar: "عيد الجمهورية",
    fa: "روز جمهوری",
  }),
  turkey(11, 10, {
    en: "Atatürk Memorial Day",
    tr: "Atatürk'ü Anma Günü",
    ar: "يوم ذكرى أتاتورك",
    fa: "روز یادبود آتاتورک",
  }),
  turkey(11, 24, {
    en: "Teachers' Day",
    tr: "Öğretmenler Günü",
    ar: "عيد المعلم",
    fa: "روز معلم",
  }),

  world(1, 1, { en: "New Year's Day", tr: "Yılbaşı", ar: "رأس السنة الميلادية", fa: "سال نو میلادی" }),
  world(2, 21, {
    en: "Mother Language Day",
    tr: "Dünya Ana Dili Günü",
    ar: "اليوم العالمي للغة الأم",
    fa: "روز جهانی زبان مادری",
  }),
  world(3, 8, {
    en: "International Women's Day",
    tr: "Dünya Kadınlar Günü",
    ar: "اليوم العالمي للمرأة",
    fa: "روز جهانی زن",
  }),
  world(4, 7, {
    en: "World Health Day",
    tr: "Dünya Sağlık Günü",
    ar: "يوم الصحة العالمي",
    fa: "روز جهانی بهداشت",
  }),
  world(4, 22, { en: "Earth Day", tr: "Yeryüzü Günü", ar: "يوم الأرض", fa: "روز زمین" }),
  world(4, 23, {
    en: "World Book Day",
    tr: "Dünya Kitap Günü",
    ar: "اليوم العالمي للكتاب",
    fa: "روز جهانی کتاب",
  }),
  world(5, 1, {
    en: "Workers' Day",
    tr: "Emek ve Dayanışma Günü",
    ar: "عيد العمال",
    fa: "روز جهانی کارگر",
  }),
  world(6, 5, {
    en: "World Environment Day",
    tr: "Dünya Çevre Günü",
    ar: "يوم البيئة العالمي",
    fa: "روز جهانی محیط زیست",
  }),
  world(9, 21, {
    en: "Day of Peace",
    tr: "Uluslararası Barış Günü",
    ar: "اليوم الدولي للسلام",
    fa: "روز جهانی صلح",
  }),
  world(10, 5, {
    en: "World Teachers' Day",
    tr: "Dünya Öğretmenler Günü",
    ar: "اليوم العالمي للمعلمين",
    fa: "روز جهانی معلم",
  }),
  world(10, 10, {
    en: "World Mental Health Day",
    tr: "Dünya Ruh Sağlığı Günü",
    ar: "اليوم العالمي للصحة النفسية",
    fa: "روز جهانی سلامت روان",
  }),
  world(11, 20, {
    en: "World Children's Day",
    tr: "Dünya Çocuk Hakları Günü",
    ar: "اليوم العالمي للطفل",
    fa: "روز جهانی کودک",
  }),
  world(12, 3, {
    en: "Day of Persons with Disabilities",
    tr: "Dünya Engelliler Günü",
    ar: "اليوم الدولي للأشخاص ذوي الإعاقة",
    fa: "روز جهانی افراد دارای معلولیت",
  }),
  world(12, 10, {
    en: "Human Rights Day",
    tr: "İnsan Hakları Günü",
    ar: "يوم حقوق الإنسان",
    fa: "روز حقوق بشر",
  }),
  world(12, 18, {
    en: "Arabic Language Day",
    tr: "Dünya Arapça Günü",
    ar: "اليوم العالمي للغة العربية",
    fa: "روز جهانی زبان عربی",
  }),
  world(12, 31, {
    en: "New Year's Eve",
    tr: "Yılbaşı gecesi",
    ar: "ليلة رأس السنة",
    fa: "شب سال نو میلادی",
  }),
];

/** `nth` is the day of a feast that takes `length` days. */
export type Occasion = { name: string; nth: number; length: number };

/** What is special about a day, of the sets the user has chosen. */
export function occasionsOn(day: string): Occasion[] {
  const found = new Map<string, Occasion>();
  for (const { set, names, on, length } of RULES) {
    const name = names[language];
    if (!name || found.has(name) || !calendar.sets.includes(set)) continue;
    const nth = on(day);
    if (nth > 0) found.set(name, { name, nth, length });
  }
  return [...found.values()];
}
