import { ar } from "./ar";
import { en, type Texts } from "./en";
import { fa } from "./fa";
import { tr } from "./tr";

/** Each in its own words. A new language is added here and in its own file. */
export const LANGUAGES = [
  { value: "en", label: "English" },
  { value: "tr", label: "Türkçe" },
  { value: "ar", label: "العربية" },
  { value: "fa", label: "فارسی" },
] as const;
export type Language = (typeof LANGUAGES)[number]["value"];

const TEXTS: Record<Language, Texts> = { en, tr, ar, fa };

/** The texts of the chosen language. Read while drawing: a copy would not change. */
export let t: Texts = en;
export let language: Language = "en";

export const isRightToLeft = () => language === "ar" || language === "fa";

/** Before anything is drawn. */
export function speak(chosen: Language) {
  if (chosen === document.documentElement.lang) return;
  language = chosen;
  t = TEXTS[chosen];
  document.documentElement.lang = chosen;
  document.documentElement.dir = isRightToLeft() ? "rtl" : "ltr";
}

/** The backend answers with a code, sometimes with what Windows said about it. */
export function problem(reason: unknown) {
  const text = String(reason);
  const [, code = "", detail] = /^([a-z_]+)(?:: ([^]*))?$/.exec(text) ?? [];
  const known = (t.problems as Record<string, string>)[code];
  if (!known) return text;
  return detail ? `${known} (${detail})` : known;
}
