import { POINT_REDEMPTION_MAX_PERCENT } from "./loyalty-arithmetic";

export function loyaltyRedemptionCopy(ru: boolean) {
  const max = POINT_REDEMPTION_MAX_PERCENT;
  return ru ? {
    title: "Как использовать баллы",
    rate: "100 баллов = 1 € скидки",
    limit: `До ${max}% стоимости товаров после применения промокода.`,
    exclusions: "Баллы не действуют на акционные товары, подарки и доставку.",
  } : {
    title: "So löst du deine Punkte ein",
    rate: "100 Punkte = 1 € Rabatt",
    limit: `Bis zu ${max}% des Warenwerts nach Abzug des Gutscheinrabatts.`,
    exclusions: "Für Aktionsware, Geschenke und Versand kannst du keine Punkte einlösen.",
  };
}
