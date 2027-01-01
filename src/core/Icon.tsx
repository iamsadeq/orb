const PATHS = {
  edit: "M10.6 3 13 5.4 5.6 12.8 2.6 13.4 3.2 10.4Z",
  remove: "M4 4l8 8M12 4l-8 8",
  left: "M9.5 3.5 5 8l4.5 4.5",
  right: "M6.5 3.5 11 8l-4.5 4.5",
  archive: "M2.5 4h11M3.5 4v9h9V4M6.5 7.5h3",
} as const;

export function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16">
      <path d={PATHS[name]} />
    </svg>
  );
}

type IconButtonProps = { icon: keyof typeof PATHS; label: string; onClick: () => void };

export function IconButton({ icon, label, onClick }: IconButtonProps) {
  return (
    <button type="button" className="icon-button" aria-label={label} title={label} onClick={onClick}>
      <Icon name={icon} />
    </button>
  );
}
