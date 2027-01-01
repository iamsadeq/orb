/** The round mark in front of a signal, a task or a habit. */
export function Check({ done }: { done: boolean }) {
  return (
    <span className={done ? "check done" : "check"}>
      <svg aria-hidden="true" viewBox="0 0 18 18">
        <path d="M4 9.5 7.5 13 14 5.5" />
      </svg>
    </span>
  );
}
