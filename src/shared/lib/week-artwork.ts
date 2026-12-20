export type WeekArtwork={desktop:string;mobile:string;copyRu:string;copyDe:string};
export type WeekArtworkManifest=Readonly<Record<string,unknown>>;
export type WeekEpisode={id:number;startsAt:string;endsAt:string};
export const DEFAULT_WEEK_SCENE="/assets/day-offers/initio-desktop-wide-scene.webp";
export const WEEK_COPY_LIMIT=100;
export const weekEpisodeKey=(episode:WeekEpisode)=>`${episode.id}|${episode.startsAt}|${episode.endsAt}`;

export function isWeekArtworkPath(value:unknown):value is string {
 return typeof value==="string" && /^\/assets\/day-offers\/[a-z\d][a-z\d_-]{0,100}\.(?:webp|avif|png|jpe?g)$/.test(value);
}
export function normalizeWeekArtwork(input:unknown):WeekArtwork|null {
 if(!input||typeof input!=="object"||Array.isArray(input))return null;
 const fields=input as Record<string,unknown>;
 const parts=[fields.desktop,fields.mobile,fields.copyRu,fields.copyDe];
 if(!parts.every((part):part is string=>typeof part==="string"))return null;
 const [desktop,mobile,copyRu,copyDe]=parts.map(part=>part.trim());
 if(!isWeekArtworkPath(desktop)||!isWeekArtworkPath(mobile)||desktop===mobile||!copyRu||!copyDe||
  copyRu.length>WEEK_COPY_LIMIT||copyDe.length>WEEK_COPY_LIMIT||/[\u0000-\u001f\u007f]/.test(copyRu+copyDe))return null;
 return {desktop,mobile,copyRu,copyDe};
}


/** An entry belongs to an exact catalog selection and scheduled timestamp pair. */
export function findWeekArtwork(episode:WeekEpisode,entries:WeekArtworkManifest):WeekArtwork|undefined {
 const key=weekEpisodeKey(episode);
 if(!Object.prototype.hasOwnProperty.call(entries,key))return undefined;
 return normalizeWeekArtwork(entries[key])??undefined;
}
