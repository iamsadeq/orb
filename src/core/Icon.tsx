import { FILLED, ICONS } from "./icons";

export type IconName = keyof typeof ICONS;

type IconProps = { name: IconName; filled?: boolean };

/** They point to what comes before or after, which depends on the language. */
const DIRECTED: IconName[] = ["left", "right"];

export function Icon({ name, filled = false }: IconProps) {
  return (
    <Shape path={(filled && FILLED[name]) || ICONS[name]} directed={DIRECTED.includes(name)} />
  );
}

export function Shape({ path, directed }: { path: string; directed?: boolean }) {
  return (
    <svg
      className={directed ? "icon directed" : "icon"}
      aria-hidden="true"
      viewBox="0 0 256 256"
      width="18"
      height="18"
    >
      <path d={path} />
    </svg>
  );
}

type IconButtonProps = {
  icon: IconName;
  label: string;
  disabled?: boolean;
  onClick: () => void;
};

export function IconButton({ icon, label, disabled, onClick }: IconButtonProps) {
  return (
    <button
      type="button"
      className="icon-button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
    >
      <Icon name={icon} />
    </button>
  );
}
