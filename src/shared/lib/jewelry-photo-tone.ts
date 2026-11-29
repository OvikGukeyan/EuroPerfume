// Existing supplier photos share white backgrounds except these three
// studio shots (near-neutral background at RGB 239–240).
export const jewelryPhotoTone=(src:string)=>/\/(?:silver|gold|detail)\.jpg$/.test(src)?" brightness-[1.068]":"";
