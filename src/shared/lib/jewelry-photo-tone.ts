// White studio-photo presentation only. These exact supplier photos have a
// neutral edge at RGB 239–240. Do not treat lifestyle or already-white shots.
export const jewelryPhotoTone=(src:string)=>/\/(?:silver|gold|gold-packaging|detail|ring-heart|bangle-gold|bangle-silver|pendant-necklace|brooch-circle|brooch-animal|earrings-shell|earrings-ellipse|ring-heart-packaging|bangle-gold-packaging|pendant-necklace-packaging|brooch-circle-back|brooch-animal-back|earrings-shell-packaging|earrings-ellipse-packaging)\.jpg$/.test(src)?" brightness-[1.068]":"";

// Preserve the exact packshot and remove only excess whitespace in thumbnail layout.
export function jewelryCardScale(src:string):number {
  if (/\/ring-heart\.jpg$/.test(src)) return 1.65;
  if (/\/silver\.jpg$/.test(src)) return 2.35;
  if (/\/gold\.jpg$/.test(src)) return 2.2;
  if (/\/hoops\.jpg$/.test(src)) return 1.45;
  if (/\/(pouch-white|pouch-black|scarf-red|scarf-brown)\.jpg$/.test(src)) return 1.38;
  if (/\/(bag-brown|bag-black|bag-wine|bag-cream)\.jpg$/.test(src)) return 1.24;
  if (/\/yw-y(?:79750|80211|63382|70385|79396|79753|80217|80220|51695|80002)-/.test(src)) return 1.6;
  if (/\/yw-y(?:71168|75695|75826)-/.test(src)) return 1.28;
  if (/\/yw-y62343-/.test(src)) return 2.1;
  return 1;
}
