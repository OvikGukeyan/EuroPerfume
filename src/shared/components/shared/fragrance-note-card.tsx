import { fragranceNoteBackground, fragranceNoteVisual } from "../../lib/fragrance-note-visual";
import { noteLabel } from "../../lib/note-label";

export function FragranceNoteCard({ note, locale }: {
  note: { id?: number; labelRu: string; labelDe: string };
  locale: "ru" | "de";
}) {
  const visual = fragranceNoteVisual(note);
  return <li className="fragrance-note-card">
    {visual && <span className="fragrance-note-photo" aria-hidden="true" style={fragranceNoteBackground(visual)} />}
    <span className="fragrance-note-label">{noteLabel(note, locale)}</span>
    {visual?.credit && <small className="text-[9px] leading-tight text-neutral-500">
      <a className="underline" href={visual.credit.source} title={locale === "ru" ? "Источник фото · размер и формат изменены" : "Bildquelle · Größe und Format angepasst"}>{visual.credit.author}</a>
      {" · "}<a className="underline" href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>
    </small>}
  </li>;
}
