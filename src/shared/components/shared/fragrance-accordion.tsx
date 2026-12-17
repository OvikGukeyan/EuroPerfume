import React from "react";
import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";

export function FragranceAccordion({ title, children, id, initiallyOpen }: {
  title: string;
  children: ReactNode;
  id?: string;
  initiallyOpen?: boolean;
}) {
  return <details className="fragrance-accordion" id={id} open={initiallyOpen}>
    <summary>
      <span>{title}</span>
      <ChevronDown size={18} strokeWidth={1.5} aria-hidden="true" />
    </summary>
    <div className="fragrance-accordion-content">{children}</div>
  </details>;
}
