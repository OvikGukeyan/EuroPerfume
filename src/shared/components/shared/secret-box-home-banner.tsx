import Image from "next/image";
import { getLocale } from "next-intl/server";
import { Link } from "@/src/i18n/navigation";
import { SECRET_BOX_PRODUCT_ID } from "../../lib/secret-box";
import { SECRET_BOX_COVER_IMAGE } from "../../lib/secret-box-cover";
import "./secret-box-home-banner.css";

const copy = {
  ru: {
    volume: "8 × 2 мл",
    description: "Восемь ароматов, отобранных вручную. Только номера, без названий. Попробуйте их вслепую и найдите свой любимый.",
    cta: "Открыть бокс",
  },
  de: {
    volume: "8 × 2 ml",
    description: "Acht handverlesene Düfte. Nur Nummern, keine Namen. Entdecke deinen Favoriten im Blindtest.",
    cta: "Box entdecken",
  },
} as const;

export async function SecretBoxHomeBanner() {
  const language = await getLocale();
  const t = copy[language === "ru" ? "ru" : "de"];
  return (
    <section className="ep-secret-home" aria-labelledby="secret-box-home-title" data-testid="secret-box-home">
      <div className="ep-secret-home__media">
        <Image src={SECRET_BOX_COVER_IMAGE} alt="EURO PERFUME · Secret Parfum Box" fill sizes="(max-width: 471px) calc(100vw - 32px), (max-width: 767px) 440px, (max-width: 1024px) 47vw, 480px" />
      </div>
      <div className="ep-secret-home__copy">
        <p className="ep-secret-home__eyebrow">EURO PERFUME · {t.volume}</p>
        <h2 id="secret-box-home-title">Secret Parfum Box</h2>
        <p className="ep-secret-home__description">{t.description}</p>
        <Link href={`/product/${SECRET_BOX_PRODUCT_ID}`} className="ep-secret-home__cta">{t.cta}</Link>
      </div>
    </section>
  );
}
