export const SECRET_BOX_PRODUCT_ID = 251;

export const secretBoxDirections = ["men", "women", "unisex"] as const;
export type SecretBoxDirection = (typeof secretBoxDirections)[number];

const labels = {
  ru: { men: "Мужской", women: "Женский", unisex: "Унисекс" },
  de: { men: "Herren", women: "Damen", unisex: "Unisex" },
} satisfies Record<"ru" | "de", Record<SecretBoxDirection, string>>;

export const isSecretBox = (productId: number) => productId === SECRET_BOX_PRODUCT_ID;

export function secretBoxDirectionFor(productId: number, direction: unknown): SecretBoxDirection | null {
  return isSecretBox(productId) && secretBoxDirections.some(option => option === direction)
    ? direction as SecretBoxDirection
    : null;
}

export function acceptsSecretBoxDirection(productId: number, direction: unknown): boolean {
  return isSecretBox(productId) ? secretBoxDirectionFor(productId, direction) !== null : direction === undefined;
}

export function secretBoxDirectionLabel(direction: SecretBoxDirection, locale: string) {
  return labels[locale === "ru" ? "ru" : "de"][direction];
}

export function nameWithSecretBoxDirection(name: string, productId: number, value: unknown) {
  const direction = secretBoxDirectionFor(productId, value);
  return direction ? `${name} · ${secretBoxDirectionLabel(direction, "de")}` : name;
}
