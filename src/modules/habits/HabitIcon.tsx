import { Shape } from "../../core/Icon";
import { HABIT_ICONS } from "../../core/icons";

type Name = keyof typeof HABIT_ICONS;
const NAMES = Object.keys(HABIT_ICONS) as Name[];

/** A first guess from the name of the habit, in English and Turkish. */
const GUESSES: [RegExp, Name][] = [
  [/read|book|oku|kitap/, "book-open"],
  [/study|exam|school|homework|ders|sınav|ödev|çalış/, "student"],
  [/language|english|vocab|ingilizce|kelime|dil/, "translate"],
  [/code|program|kod|yazılım/, "code"],
  [/write|journal|diary|yaz|günlük/, "pen-nib"],
  [/draw|paint|design|çiz|tasarım|resim/, "paint-brush"],
  [/photo|foto/, "camera"],
  [/video|film|edit/, "film-slate"],
  [/guitar|piano|gitar|piyano/, "guitar"],
  [/music|sing|müzik/, "music-notes"],
  [/meditat|breath|nefes|focus|odak/, "brain"],
  [/run|jog|koş/, "person-simple-run"],
  [/walk|step|yürü|adım/, "person-simple-walk"],
  [/bike|cycl|bisiklet/, "bicycle"],
  [/sport|gym|train|workout|exercise|push|spor|antrenman|egzersiz/, "barbell"],
  [/water|drink|(^|\s)su(\s|$)/, "drop"],
  [/fruit|vegetable|meyve|sebze/, "orange"],
  [/cook|eat|meal|food|yemek|kahvaltı|diyet/, "fork-knife"],
  [/coffee|kahve/, "coffee"],
  [/vitamin|medicine|pill|ilaç/, "pill"],
  [/teeth|tooth|floss|diş/, "tooth"],
  [/wake|early|erken|kalk/, "alarm"],
  [/sleep|bed|uyu|uyku/, "bed"],
  [/pray|namaz|dua/, "mosque"],
  [/money|save|spend|para|birik/, "wallet"],
  [/clean|tidy|temizl|topla/, "broom"],
  [/dog|köpek/, "dog"],
  [/phone|screen|social|telefon|ekran/, "phone-slash"],
  [/smok|sigara/, "cigarette-slash"],
  [/plant|garden|çiçek|bitki/, "leaf"],
  [/family|call|aile|ara/, "heart"],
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
      aria-label={`Icon of ${name}`}
      title="Change icon"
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
