import { LegalDocument } from "@/src/shared/components/shared/legal-document";
import policies from "@/src/shared/content/legal-policies.json";
import noteVisuals from "@/src/shared/lib/fragrance-note-visual-additions.json";

const imageCredits = noteVisuals.photos.flatMap((photo) =>
  "credit" in photo && photo.credit ? [`
    <li>${photo.de} / ${photo.ru}: <a href="${photo.credit.source}">${photo.credit.author}</a>,
    <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>.
    Freigestellt, weißer Hintergrund, für das Web angepasst / Фон удалён, изображение адаптировано для сайта.</li>`] : []
).join("");

export default function Page() {
  return <LegalDocument title="Impressum" html={policies.impressum + `<section aria-label="Bildnachweise"><h2>Bildnachweise / Источники фото</h2><ul>${imageCredits}</ul></section>`} />;
}
