import { FILLED, ICONS } from "./icons";

export type IconName = keyof typeof ICONS;

type IconProps = { name: IconName; filled?: boolean };

export function Icon({ name, filled = false }: IconProps) {
  return <Shape path={(filled && FILLED[name]) || ICONS[name]} />;
}

export function Shape({ path }: { path: string }) {
  return (
    <svg className="icon" aria-hidden="true" viewBox="0 0 256 256" width="18" height="18">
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
