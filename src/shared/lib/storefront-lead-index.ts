/** Remap an existing active slide when a lead campaign ends or the responsive video order changes. */
export type LeadLayout={hasMontale:boolean;hasJardin:boolean;hasReel:boolean;hasUbuntu:boolean};
export function remapStorefrontLeadIndex(previous:LeadLayout&{index:number},next:LeadLayout,slideCount:number){
 const videoStart=Number(next.hasMontale)+Number(next.hasJardin);
 const previousVideoStart=Number(previous.hasMontale)+Number(previous.hasJardin);
 let index=previous.index;
 if(previous.hasMontale&&index===0)index=0;
 else if(previous.hasJardin&&index===Number(previous.hasMontale))index=next.hasJardin?Number(next.hasMontale):videoStart;
 else if(index>=previousVideoStart){
  const wasReel=previous.hasReel&&index===previousVideoStart;
  const wasUbuntu=previous.hasUbuntu&&index===previousVideoStart+Number(previous.hasReel);
  if(wasReel&&next.hasReel)index=videoStart;
  else if(wasUbuntu&&next.hasUbuntu)index=videoStart+Number(next.hasReel);
  else {
   const previousOffers=previousVideoStart+Number(previous.hasReel)+Number(previous.hasUbuntu);
   const nextOffers=videoStart+Number(next.hasReel)+Number(next.hasUbuntu);
   index=nextOffers+Math.max(0,index-previousOffers);
  }
 }
 return Math.max(0,Math.min(slideCount-1,index));
}
