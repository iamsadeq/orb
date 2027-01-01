import { createContext, useContext } from "react";

export type Theme = "dark" | "light" | "system";

/** The name is missing until the user was asked, and empty if they gave none. */
export type Profile = { name: string | null; theme: Theme; sounds: boolean };

export const ProfileContext = createContext<Profile>({ name: null, theme: "dark", sounds: false });

export function useName() {
  return useContext(ProfileContext).name ?? "";
}

/** "Good morning, Ada", or without the name. */
export function greeting(name: string) {
  const hour = new Date().getHours();
  const words =
    hour >= 4 && hour < 12
      ? "Good morning"
      : hour >= 12 && hour < 18
        ? "Good afternoon"
        : "Good evening";
  return withName(words, name);
}

export function withName(words: string, name: string) {
  return name ? `${words}, ${name}` : words;
}

export const THEMES = [
  { value: "dark", label: "Dark" },
  { value: "light", label: "Light" },
  { value: "system", label: "Like Windows" },
] as const;
export const NAME_LENGTH = 40;
