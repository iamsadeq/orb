import { createContext, useContext, useSyncExternalStore } from "react";
import { t, type Language } from "../../core/i18n";

export type Theme = "dark" | "light" | "system";

/** The name is missing until the user was asked, and empty if they gave none. */
export type Profile = {
  name: string | null;
  theme: Theme;
  sounds: boolean;
  language: Language;
};

export const ProfileContext = createContext<Profile>({
  name: null,
  theme: "dark",
  sounds: false,
  language: "en",
});

export function useName() {
  return useContext(ProfileContext).name ?? "";
}

/** "Good morning, Ada", or without the name. */
export function greeting(name: string) {
  const hour = new Date().getHours();
  const words =
    hour >= 4 && hour < 12
      ? t.greeting.morning
      : hour >= 12 && hour < 18
        ? t.greeting.afternoon
        : t.greeting.evening;
  return withName(words, name);
}

export function withName(words: string, name: string) {
  return name ? t.withName(words, name) : words;
}

const darkness = window.matchMedia("(prefers-color-scheme: dark)");
const watch = (change: () => void) => {
  darkness.addEventListener("change", change);
  return () => darkness.removeEventListener("change", change);
};

/** What is on the screen now, whether the user chose it or Windows. */
export const useIsDark = () => useSyncExternalStore(watch, () => darkness.matches);

export const themes = (): { value: Theme; label: string }[] => [
  { value: "dark", label: t.themes.dark },
  { value: "light", label: t.themes.light },
  { value: "system", label: t.themes.system },
];
export const NAME_LENGTH = 40;
