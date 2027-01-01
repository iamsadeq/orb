import "./ring.css";

/** Empties as the time passes. */
export function Ring({ share, width }: { share: number; width: number }) {
  const radius = 50 - width / 2;
  const around = 2 * Math.PI * radius;
  return (
    <svg className="ring" aria-hidden="true" viewBox="0 0 100 100" strokeWidth={width}>
      <circle cx="50" cy="50" r={radius} />
      <circle
        className="left"
        cx="50"
        cy="50"
        r={radius}
        strokeDasharray={around}
        strokeDashoffset={around * (1 - share)}
      />
    </svg>
  );
}
