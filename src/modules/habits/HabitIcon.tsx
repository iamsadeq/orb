import { Shape } from "../../core/Icon";
import { HABIT_ICONS } from "../../core/icons";
import { t } from "../../core/i18n";

type Name = keyof typeof HABIT_ICONS;
const NAMES = Object.keys(HABIT_ICONS) as Name[];

/** A first guess from the name of the habit, in the languages of the app. */
const GUESSES: [RegExp, Name][] = [
  [/read|book|oku|kitap|قراءة|قرآن|كتاب|مطالعه|کتاب|خواندن/, "book-open"],
  [/study|exam|school|homework|ders|sınav|ödev|çalış|دراسة|درس|امتحان|واجب|تکلیف/, "student"],
  [/language|english|vocab|ingilizce|kelime|dil|لغة|كلمات|زبان|انگلیسی|واژه/, "translate"],
  [/code|program|kod|yazılım|برمج|کدنویسی|برنامه‌نویسی/, "code"],
  [/write|journal|diary|yaz|günlük|كتابة|يوميات|نوشتن|خاطرات/, "pen-nib"],
  [/draw|paint|design|çiz|tasarım|resim|رسم|تصميم|نقاشی|طراحی/, "paint-brush"],
  [/photo|foto|تصوير|عکس/, "camera"],
  [/video|film|edit|فيديو|مونتاج|ویدیو|تدوین/, "film-slate"],
  [/guitar|piano|gitar|piyano/, "guitar"],
  [/music|sing|müzik|موسيقى|موسیقی|آواز/, "music-notes"],
  [/meditat|breath|nefes|focus|odak|تأمل|تنفس|مدیتیشن/, "brain"],
  [/run|jog|koş|جري|ركض|دویدن|دو(\s|$)/, "person-simple-run"],
  [/walk|step|yürü|adım|مشي|خطوة|پیاده/, "person-simple-walk"],
  [/bike|cycl|bisiklet|دراجة|دوچرخه/, "bicycle"],
  [/sport|gym|train|workout|exercise|push|spor|antrenman|egzersiz|رياضة|تمرين|ورزش|تمرین/, "barbell"],
  [/water|drink|(^|\s)su(\s|$)|ماء|شرب|(^|\s)آب(\s|$)/, "drop"],
  [/fruit|vegetable|meyve|sebze|فاكهة|خضار|میوه|سبزی/, "orange"],
  [/cook|eat|meal|food|yemek|kahvaltı|diyet|طعام|طبخ|فطور|غذا|آشپزی|صبحانه/, "fork-knife"],
  [/coffee|kahve|قهوة|قهوه/, "coffee"],
  [/vitamin|medicine|pill|ilaç|دواء|فيتامين|دارو|ویتامین/, "pill"],
  [/teeth|tooth|floss|diş|أسنان|دندان|مسواک/, "tooth"],
  [/wake|early|erken|kalk|استيقاظ|بیدار|سحرخیز/, "alarm"],
  [/sleep|bed|uyu|uyku|نوم|خواب/, "bed"],
  [/pray|namaz|dua|صلاة|دعاء|ذكر|نماز|دعا|ذکر/, "mosque"],
  [/money|save|spend|para|birik|مال|ادخار|پول|پس‌انداز/, "wallet"],
  [/clean|tidy|temizl|topla|تنظيف|ترتيب|تمیز|مرتب/, "broom"],
  [/dog|köpek|كلب|سگ/, "dog"],
  [/phone|screen|social|telefon|ekran|هاتف|شاشة|تلفن|گوشی/, "phone-slash"],
  [/smok|sigara|تدخين|سیگار/, "cigarette-slash"],
  [/plant|garden|çiçek|bitki|نبات|حديقة|گیاه|باغ/, "leaf"],
  [/family|call|aile|ara|عائلة|أهل|خانواده|تماس/, "heart"],
];

function iconOf(icon: string | null, name: string): Name {
  const chosen = NAMES.find((known) => known === icon);
  const text = name.toLocaleLowerCase("tr");
  return chosen ?? GUESSES.find(([pattern]) => pattern.test(text))?.[1] ?? "star";
}

type HabitIconProps = { icon: string | null; name: string };

export function HabitIcon({ icon, name }: HabitIconProps) {
  return <Shape path={HABIT_ICONS[iconOf(icon, name)]} />;
}

type IconPickerProps = HabitIconProps & { onChange: (icon: string) => void };

export function IconPicker({ icon, name, onChange }: IconPickerProps) {
  return (
    <select
      className="icon-picker"
      aria-label={t.habits.iconOf(name)}
      title={t.habits.changeIcon}
      value={iconOf(icon, name)}
      onChange={(event) => onChange(event.target.value)}
    >
      <button type="button">
        <HabitIcon icon={icon} name={name} />
      </button>
      {NAMES.map((choice) => (
        <option key={choice} value={choice} aria-label={choice.replaceAll("-", " ")}>
          <Shape path={HABIT_ICONS[choice]} />
        </option>
      ))}
    </select>
  );
}
