import { Icon } from "../../core/Icon";
import { t } from "../../core/i18n";
import { useIsDark } from "./profile";
import "./theme-switch.css";

type ThemeSwitchProps = { onChange: (theme: "light" | "dark") => void };

/** Light and dark, one click away on every page. */
export function ThemeSwitch({ onChange }: ThemeSwitchProps) {
  const isDark = useIsDark();
  const label = isDark ? t.menu.toLight : t.menu.toDark;
  return (
    <button
      className="theme-switch"
      role="switch"
      aria-checked={isDark}
      aria-label={label}
      title={label}
      onClick={() => onChange(isDark ? "light" : "dark")}
    >
      <span className={isDark ? undefined : "on"}>
        <Icon name="light" />
        <span>{t.menu.light}</span>
      </span>
      <span className={isDark ? "on" : undefined}>
        <Icon name="dark" />
        <span>{t.menu.dark}</span>
      </span>
    </button>
  );
}
