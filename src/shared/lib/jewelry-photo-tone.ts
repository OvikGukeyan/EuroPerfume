// Existing supplier photos share white backgrounds except these three
// studio shots (near-neutral background at RGB 239–240).
export const jewelryPhotoTone=(src:string)=>/\/(?:silver|gold|gold-packaging)\.jpg$/.test(src)?" brightness-[1.068]":"";

// Preserve the exact packshot and remove only excess whitespace in thumbnail layout.
export function jewelryCardScale(src:string):number {
  if (/\/ring-heart\.jpg$/.test(src)) return 1.65;
  if (/\/silver\.jpg$/.test(src)) return 2.35;
  if (/\/gold\.jpg$/.test(src)) return 2.2;
  if (/\/hoops\.jpg$/.test(src)) return 1.45;
  if (/\/(pouch-white|pouch-black|scarf-red|scarf-brown)\.jpg$/.test(src)) return 1.38;
  if (/\/(bag-brown|bag-black|bag-wine|bag-cream)\.jpg$/.test(src)) return 1.24;
  return 1;
}
