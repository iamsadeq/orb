import type { ReactNode } from "react";
import { PICTURES } from "./icons";
import "./empty.css";

type EmptyProps = { picture: keyof typeof PICTURES; title: string; children: ReactNode };

/** What a page shows before there is anything to show. */
export function Empty({ picture, title, children }: EmptyProps) {
  const [soft, lines] = PICTURES[picture];
  return (
    <div className="empty-page">
      <svg aria-hidden="true" viewBox="0 0 256 256">
        <path className="soft" d={soft} />
        <path d={lines} />
      </svg>
      <h2>{title}</h2>
      <p>{children}</p>
    </div>
  );
}
