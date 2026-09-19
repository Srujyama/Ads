import type { ReactNode } from "react";

export function PanelHead({ title, meta }: { title: string; meta?: ReactNode }) {
  return (
    <div className="panel__head">
      <h2 className="panel__title">{title}</h2>
      {meta && <span className="panel__meta">{meta}</span>}
    </div>
  );
}
