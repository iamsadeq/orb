import type { ReactNode } from "react";

type PageHeadProps = { title: string; detail?: ReactNode; children?: ReactNode };

/** The title of a page, with its buttons on the right. */
export function PageHead({ title, detail, children }: PageHeadProps) {
  return (
    <header className="page-head">
      <div>
        <h1>{title}</h1>
        {detail && <p>{detail}</p>}
      </div>
      {children}
    </header>
  );
}
