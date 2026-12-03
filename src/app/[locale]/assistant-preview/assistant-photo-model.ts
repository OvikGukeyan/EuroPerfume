import {findCatalogNames, lookupCatalogName, type CatalogName} from '../../../shared/lib/assistant-name-search';

export const assistantPhotoMaxBytes=12*1024*1024;
export const assistantPhotoMaxSide=8192;
export const assistantPhotoMaxPixels=32_000_000;
export const assistantPhotoHeaderBytes=1024*1024;
export const assistantPhotoAccept='image/jpeg,image/png,image/webp,.jpeg,.jpg,.png,.webp';

type Dimensions={width:number;height:number;type:'image/jpeg'|'image/png'|'image/webp'};
const fourcc=(b:Uint8Array,offset:number)=>String.fromCharCode(...b.subarray(offset,offset+4));
export function readPhotoDimensions(b:Uint8Array):Dimensions|null {
  if(b.length<28)return null;
  const view=new DataView(b.buffer,b.byteOffset,b.byteLength);
  if(b[0]===137&&fourcc(b,1)==='PNG\r'&&b[5]===10&&b[6]===26&&b[7]===10&&fourcc(b,12)==='IHDR'&&view.getUint32(8)===13)
    return {width:view.getUint32(16),height:view.getUint32(20),type:'image/png'};
  if(fourcc(b,0)==='RIFF'&&fourcc(b,8)==='WEBP'){
    switch(fourcc(b,12)){
      case 'VP8X': {
        if(b.length<30||(b[20]&2)!==0)return null; // No animated WebP.
        const u24=(start:number)=>b[start]+(b[start+1]<<8)+(b[start+2]<<16);
        return {width:u24(24)+1,height:u24(27)+1,type:'image/webp'};
      }
      case 'VP8L': {
        if(b[20]!==0x2f)return null;
        const size=view.getUint32(21,true);
        return {width:(size&0x3fff)+1,height:((size>>>14)&0x3fff)+1,type:'image/webp'};
      }
      case 'VP8 ': {
        if(b.length<30||b[23]!==0x9d||b[24]!==1||b[25]!==0x2a)return null;
        return {width:view.getUint16(26,true)&0x3fff,height:view.getUint16(28,true)&0x3fff,type:'image/webp'};
      }
      default:return null;
    }
  }
  if(b[0]!==0xff||b[1]!==0xd8)return null;
  // JPEG dimensions can follow EXIF/app segments. Walk bounded marker data
  // before ever asking the browser to decode the full uploaded file.
  for(let offset=2;offset<b.length-4;){
    if(b[offset++]!==0xff)return null;
    while(b[offset]===0xff)offset++;
    const marker=b[offset++];
    if(marker===0xda||marker===0xd9||marker===0||offset+2>b.length)return null;
    if(marker===1||(marker>=0xd0&&marker<=0xd7))continue;
    const length=view.getUint16(offset);
    if(length<2||offset+length>b.length)return null;
    if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)&&length>=8)
      return {width:view.getUint16(offset+5),height:view.getUint16(offset+3),type:'image/jpeg'};
    offset+=length;
  }
  return null;
}
export function photoDimensionsAllowed(width:number,height:number){
  return Number.isInteger(width)&&Number.isInteger(height)&&width>0&&height>0&&
    width<=assistantPhotoMaxSide&&height<=assistantPhotoMaxSide&&width*height<=assistantPhotoMaxPixels;
}
export function photoRenderSize(width:number,height:number){
  const scale=Math.min(1,1800/Math.max(width,height),Math.sqrt(2_400_000/(width*height)));
  return {width:Math.max(1,Math.floor(width*scale)),height:Math.max(1,Math.floor(height*scale))};
}

const packaging=/\b(?:eau\s+de\s+(?:parfum|toilette|cologne)|extrait\s+de\s+parfum|natural\s+spray|vaporisateur(?:\s+naturel)?|made\s+in\s+[\p{L}]+|fl\s*\.?\s*oz\.?|\d+(?:[.,]\d+)?\s*(?:ml|cl|oz))\b/giu;
const filler=new Set(['parfum','perfume','toilette','parfums','extrait','parfumerie','eau','collection','cologne','homme','femme','pour','natural','spray','inc','tester','volume','natural','original','edp','edt','edition','intense','france','italy','paris','de','la','le','the','for','and']);
const tokens=(line:string)=>line.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(packaging,' ').replace(/парфюмерн(?:ая|ую)\s+вода|туалетн(?:ая|ую)\s+вода|парфюм(?:ерн(?:ыи|ый))?\s+экстракт|\bparfum\s+extrait\b/gu,' ')
  .match(/[\p{L}\p{N}]+/gu)?.filter(w=>w.length<=30)??[];
const phrase=(long:string[],short:string[])=>short.length>0&&long.some((_,i)=>short.every((w,j)=>long[i+j]===w));
const salient=(parts:string[])=>parts.filter(w=>w.length>=3&&!filler.has(w)&&!/^[0-9]+$/u.test(w));
type PhotoMatch={item:CatalogName;score:number};
type Concentration='EXTRAIT'|'PERFUME'|'EAU_DE_PARFUM'|'EAU_DE_TOILETTE'|'EAU_DE_COLOGNE'|'ELIXIR';
type EditionHint='ambiguous'|'conflicting'|'unavailable'|null;
type PhotoLabelResult={matches:CatalogName[];editionHint:EditionHint};
const editionPatterns:readonly [Concentration,RegExp][]=[
  ['EXTRAIT',/\b(?:extrait\s+de\s+parfum|perfume\s+extract)\b|парфюмерн(?:ыи|ый)\s+экстракт/gu],
  ['EAU_DE_PARFUM',/\b(?:eau\s+de\s+parfum|edp)\b|парфюмерн(?:ая|ую)\s+вода/gu],
  ['EAU_DE_TOILETTE',/\b(?:eau\s+de\s+toilette|edt)\b|туалетн(?:ая|ую)\s+вода/gu],
  ['EAU_DE_COLOGNE',/\b(?:eau\s+de\s+cologne|edc)\b|(?:^|\s)одеколон(?:$|\s)/gu],
  ['EXTRAIT',/\bparfum[ \t]+extrait\b/gu],
];
function labelledEditions(input:string):Set<Concentration>{
  let text=input.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'');
  const found=new Set<Concentration>();
  for(const [edition,pattern] of editionPatterns){
    text=text.replace(pattern,()=>{found.add(edition);return ' ';});
  }
  // These short words also appear in titles and brand names. Only accept
  // a standalone line after removing any full concentration phrases.
  for(const label of text.split(/\r?\n/u).map(s=>s.trim())){
    if(/^(?:parfum|духи)[.:]?$/u.test(label))found.add('PERFUME');
    if(/^(?:extrait|экстракт)[.:]?$/u.test(label))found.add('EXTRAIT');
    if(/^(?:elixir|эликсир)[.:]?$/u.test(label))found.add('ELIXIR');
  }
  return found;
}
const editionKey=(item:CatalogName)=>tokens(item.brand).join(' ')+'|'+tokens(item.name).join(' ');
const editionCode=(item:CatalogName)=>item.concentration==='PARFUM'?'PERFUME':item.concentration;
function rankPhotoEditions(ordered:CatalogName[],labels:Set<Concentration>):PhotoLabelResult{
  if(!ordered.length)return {matches:[],editionHint:null};
  const groups=new Map<string,CatalogName[]>();
  for(const item of ordered){
    const key=editionKey(item);
    const group=groups.get(key);
    if(group)group.push(item);else groups.set(key,[item]);
  }
  const differing=[...groups.values()].some(items=>new Set(items.map(editionCode)).size>1);
  if(labels.size!==1)return {matches:ordered.slice(0,6),editionHint:labels.size>1?'conflicting':differing?'ambiguous':null};
  const [wanted]=labels;
  let found=false;
  // Rank only versions of the same perfume. A different house or weaker
  // title match must not jump the confirmed identity just by concentration.
  for(const group of groups.values()){
    const exact=group.filter(item=>editionCode(item)===wanted);
    if(exact.length){
      found=true;
      group.splice(0,group.length,...exact,...group.filter(item=>editionCode(item)!==wanted));
    }
  }
  return {matches:ordered.map(item=>groups.get(editionKey(item))!.shift()!).slice(0,6),
    editionHint:found?null:'unavailable'};
}

export function inspectPhotoLabel(text:string,names:readonly CatalogName[]):PhotoLabelResult{
  const raw=text.slice(0,800);
  const labels=labelledEditions(raw);
  const lines=raw.split(/\r?\n/u).map(tokens).filter(line=>line.length).slice(0,12);
  const all=lines.flat().slice(0,40);
  if(!salient(all).some(w=>w.length>=4))return {matches:[],editionHint:null};
  const exact:PhotoMatch[]=names.flatMap(item=>{
    const title=tokens(item.name),brand=tokens(item.brand),strong=salient(title);
    if(!strong.length||!phrase(all,title))return [];
    const brandProof=phrase(all,brand);
    if(strong.every(w=>w.length===3)&&!brandProof)return [];
    return [{item,score:Number(brandProof)*30+title.join('').length}];
  });
  const sort=(a:PhotoMatch,b:PhotoMatch)=>b.score-a.score||a.item.name.localeCompare(b.item.name)||a.item.id-b.item.id;
  if(exact.length){
    const ordered=exact.sort(sort);
    // When the brand is visible, do not mix it with an unrelated house's
    // identically named perfume; show all editions of the matching brand.
    const labelled=ordered.filter(x=>phrase(all,tokens(x.item.brand)));
    return rankPhotoEditions((labelled.length?labelled:ordered).map(x=>x.item),labels);
  }
  const queries=new Set<string>();
  for(let i=0;i<lines.length&&queries.size<20;i++){
    for(let n=1;n<=3;n++){
      const group=lines.slice(i,i+n).flat();
      if(group.length>=1&&group.length<=7&&salient(group).some(w=>w.length>=5))queries.add(group.join(' '));
    }
  }
  const fuzzy=new Map<number,PhotoMatch>();
  for(const query of queries){
    const q=query.split(' ');
    const lookup=lookupCatalogName(query,names,false);
    for(const item of findCatalogNames(query,names,{max:6})){
      const title=tokens(item.name),brand=tokens(item.brand),strong=salient(title);
      const common=strong.filter(w=>q.includes(w)&&w.length>=4).length;
      const brandProof=phrase(all,brand);
      const confident=lookup.confident&&lookup.options[0]?.id===item.id;
      const longFragment=q.length===1&&strong.length===1&&q[0].length>=6&&
        ((strong[0].startsWith(q[0])&&q[0].length/strong[0].length>=2/3)
          ||(confident&&q[0].length>=7&&q[0].slice(0,4)===strong[0].slice(0,4)));
      // Ignore common packaging wording and short accidental OCR fragments.
      // A substantial title fragment can work for a curved or cropped label;
      // it is a choice only, never automatic identification.
      if(!strong.length||(!common&&!brandProof&&!longFragment&&!(confident&&q.length>=2&&strong.length>=2)))continue;
      if(!confident&&!brandProof&&!longFragment&&common<strong.length)continue;
      const score=Number(brandProof)*40+Number(confident)*20+common*8+Number(longFragment)*7+Math.min(q.length,strong.length);
      if(score>(fuzzy.get(item.id)?.score??0))fuzzy.set(item.id,{item,score});
    }
  }
  return rankPhotoEditions([...fuzzy.values()].sort(sort).map(x=>x.item),labels);
}

export function findPhotoLabelMatches(text:string,names:readonly CatalogName[]):CatalogName[]{
  return inspectPhotoLabel(text,names).matches;
}
