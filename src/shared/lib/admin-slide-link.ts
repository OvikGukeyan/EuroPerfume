export const BRAND_REEL_SLOT = "[storefront-brand-video-link]";
export const BRAND_REEL_ASSET = "/videos/euro-perfume-DgpjrwqtuPX-mobile.mp4";
export const UBUNTU_DEFAULT_LINK = "/product/713";
export const videoOfferLabel = (ru: boolean) => ru ? "Открыть предложение" : "Angebot entdecken";
export const UBUNTU_POSTER = "/images/promotions/ubuntu-unboxing-poster.webp";

export function normalizeSlideLink(value:unknown){
  if(typeof value!=="string") return null;
  let input=value.trim();
  if(!input || input.length>1500 || /[\\\s\u0000-\u001f\u007f]/.test(input) || /%(?:2f|5c|0[0-9a-f]|1[0-9a-f])/i.test(input)) return null;
  if(/^https:\/\//i.test(input)){
    try{
      const url=new URL(input);
      if(url.origin!=="https://euro-perfume-inky.vercel.app" || url.username || url.password) return null;
      input=url.pathname+url.search+url.hash;
    } catch {return null;}
  }
  if(!/^\/(?!\/)/.test(input)) return null;
  const canonical=new URL(input,"https://euro-perfume-inky.vercel.app");
  const path=(canonical.pathname+canonical.search+canonical.hash).replace(/^\/(?:ru|de)(?=\/|[?#]|$)/, "");
  if(path.startsWith("//")) return null;
  return path.startsWith("/") ? path : "/"+path;
}
