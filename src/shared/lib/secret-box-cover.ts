import { isSecretBox } from "./secret-box";

export const SECRET_BOX_COVER_IMAGE = "/discovery/box/closed-upright-white.webp";

/** Presentation only. The product gallery and source catalogue images stay intact. */
export function secretBoxMerchandisingCover(productId: number, originalImage?: string) {
  return isSecretBox(productId) ? SECRET_BOX_COVER_IMAGE : originalImage;
}
