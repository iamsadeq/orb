import type { Language } from "../src/core/i18n";

/** What the person in the demo has written, in every language of the app. */
type Samples = { signals: string[]; habits: string[]; tasks: string[]; plans: string[] };

export const SAMPLES: Record<Language, Samples> = {
  en: {
    signals: ["Finish the video edit", "Study the exam notes", "Plan the posts for the week"],
    habits: ["Read 20 pages", "Gym", "Drink water", "English words"],
    tasks: [
      "Answer the mails",
      "Export the thumbnail",
      "Make a backup",
      "Outline the homework",
      "Write the shot list",
      "Pick a new book",
    ],
    plans: ["Project meeting", "Dentist", "Mom's birthday", "English class"],
  },
  tr: {
    signals: ["Video kurgusunu bitir", "Sınav notlarını çalış", "Haftanın gönderilerini planla"],
    habits: ["20 sayfa oku", "Spor", "Su iç", "İngilizce kelime"],
    tasks: [
      "Maillere cevap yaz",
      "Kapak resmini çıkar",
      "Yedek al",
      "Ödevi planla",
      "Çekim listesini yaz",
      "Yeni kitap seç",
    ],
    plans: ["Proje toplantısı", "Diş hekimi", "Annemin doğum günü", "İngilizce dersi"],
  },
  ar: {
    signals: ["إنهاء مونتاج الفيديو", "دراسة ملخصات الامتحان", "تخطيط منشورات الأسبوع"],
    habits: ["قراءة 20 صفحة", "رياضة", "شرب الماء", "كلمات إنجليزية"],
    tasks: [
      "الرد على الرسائل",
      "تصدير الصورة المصغرة",
      "عمل نسخة احتياطية",
      "وضع خطة الواجب",
      "كتابة قائمة اللقطات",
      "اختيار كتاب جديد",
    ],
    plans: ["اجتماع المشروع", "طبيب الأسنان", "عيد ميلاد أمي", "درس الإنجليزية"],
  },
  fa: {
    signals: ["تمام کردن تدوین ویدیو", "مطالعهٔ جزوهٔ امتحان", "برنامه‌ریزی پست‌های هفته"],
    habits: ["خواندن ۲۰ صفحه", "ورزش", "نوشیدن آب", "واژه‌های انگلیسی"],
    tasks: [
      "پاسخ به ایمیل‌ها",
      "خروجی گرفتن از تصویر کوچک",
      "پشتیبان‌گیری",
      "طرح تکلیف درسی",
      "نوشتن فهرست نماها",
      "انتخاب کتاب تازه",
    ],
    plans: ["جلسهٔ پروژه", "دندان‌پزشک", "تولد مادرم", "کلاس انگلیسی"],
  },
};
