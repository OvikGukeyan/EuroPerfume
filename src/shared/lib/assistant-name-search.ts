export type CatalogName = {id:number; name:string; brand:string; concentration:string|null; match?:string};

const cyr:Record<string,string> = {
  а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ё:'e',ж:'zh',з:'z',и:'i',й:'i',к:'k',л:'l',м:'m',
  н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'h',ц:'ts',ч:'ch',ш:'sh',щ:'sch',
  ъ:'',ы:'y',ь:'',э:'e',ю:'yu',я:'ya',
};
const plain=(s:string)=>s.toLowerCase().replace(/ß/g,'ss').normalize('NFD').replace(/\p{M}/gu,'');
const words=(s:string)=>plain(s).match(/[\p{L}\p{N}]+/gu)??[];
const sound=(s:string)=>s.replace(/[а-яё]/gu,c=>cyr[c]??c)
  .replace(/x/gu,'ks').replace(/qu/gu,'k').replace(/ck/gu,'k').replace(/ph/gu,'f')
  .replace(/c(?=[aou])/gu,'k').replace(/eu/gu,'e').replace(/(.)\1+/gu,'$1');
const ignored=new Set(words('какие ноты у какой парфюмер кто создал есть ли вас имеется в наличии на складе точно только духи аромат аромата парфюм парфюма вроде что кто о про какой-нибудь какая-нибудь какие-нибудь что-нибудь кто-нибудь как называется назывался какой какая какие а и вот такой пожалуйста хочу ищу найти покажи покажите подскажите скажи расскажи из от мне купить отдельно есть ли пробник отливант флакон оригинальный оригинальн экстракт мл миллилитров до евро не дороже бюджет welche noten hat gibt es habt ihr auf lager von der die das ein eine einen duft parfum bitte suche zeig beschreibe nach etwas irgendein irgendeinen irgendeine ich mochte will kaufen abfullung duftprobe originalflakon extrait edp edt ml milliliter bis zu eur euro up to max under was ist what notes does any do you have is there the about please looking for and maybe something decant full bottle ну эм мм это там имел имела виду я хотела хочу название вот цена цену стоит сколько стоимость ценник preis kostet kosten wie viel kostet price cost'));
// Recognition may split the perfume house name. A more distant mishearing
// is corrected only next to the exact title, never on a sound-alike alone.
function nameWords(q:string){
  const tokens=words(q);
  const out:string[]=[];
  for(let i=0;i<tokens.length;i++){
    const a=tokens[i],b=tokens[i+1],next=tokens[i+2];
    if((a==='со'&&/^(?:спиро|спира|сперо|спера)$/u.test(b??''))||
      (a==='с'&&/^(?:первой|первои)$/u.test(b??'')&&/^kontralto$/u.test(sound(next??'')))){
      out.push('sospiro');i++;continue;
    }
    out.push(a);
  }
  return out;
}
const hesitation=[
  'не помню','не помню название','не могу вспомнить','не вспомню','не знаю','не знаю названия','не уверен','не уверена','пока не знаю','без понятия',
  'я не помню','я не могу вспомнить','я не знаю','я не уверен','я не уверена','название не помню','забыл название','забыла название',
  'weiss nicht','weiss ich nicht','weiss nicht mehr','ich weiss nicht','ich weiss nicht mehr','ich weiss den namen nicht','keine ahnung',
  'mir fallt der name nicht ein','ich erinnere mich nicht','name vergessen','namen vergessen',
  'i dont remember','i do not remember','i dont know','i am not sure',
];
export function isCatalogFreeText(query:string):boolean{
  const phrase=words(query).join(' ')
    .replace(/^(?:(?:какие ноты у|есть ли|welche noten hat|gibt es)(?: |$))/u,'')
    .replace(/^(?:(?:ну|эм|мм|ээ|вот|also|ahm|hm) +)+/u,'').trim();
  if(!phrase)return true;
  if(/^(?:без|ohne|without|не хочу|не люблю|mag ich nicht|kein(?:e|en)?)(?: |$)/u.test(phrase))return true;
  if(/^(?:не(?: |$)|я не(?: |$)|пока(?: |$)|название(?: |$)|без понят|забыл|weiss(?: |$)|ich(?: |$)|keine(?: |$)|mir fallt(?: |$)|name(?:n)?(?: |$)|i(?: |$))/u.test(phrase)&&
    hesitation.some(reply=>reply.startsWith(phrase)))return true;
  return hesitation.includes(phrase);
}
const queryWords=(tokens:string[])=>tokens.filter(w=>!ignored.has(w)&&!/^[0-9]+$/u.test(w));
const split=(s:string)=>words(s).map(raw=>({raw,key:sound(raw)})).filter(w=>Boolean(w.key));

function distance(a:string,b:string):number {
  const d=Array.from({length:a.length+1},(_,i)=>[i]);
  d[0]=Array.from({length:b.length+1},(_,j)=>j);
  for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++){
    d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+Number(a[i-1]!==b[j-1]));
    if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])d[i][j]=Math.min(d[i][j],d[i-2][j-2]+1);
  }
  return d[a.length][b.length];
}
type Word={raw:string;key:string};
function match(a:Word,b:Word,prefix:boolean):number {
  if(a.raw===b.raw)return 12;
  if(a.key===b.key)return 11;
  if((prefix||a.key.length>=3)&&b.key.startsWith(a.key))return 9;
  if(a.key.length>=4&&b.key.length>=4&&a.key.startsWith(b.key)&&a.key.length-b.key.length<=2)return 8;
  if(a.raw.length>=5&&b.raw.length>=5&&Math.abs(a.raw.length-b.raw.length)<=1&&distance(a.raw,b.raw)===1)return 7;
  if(prefix&&a.key.length>=4&&b.key.length>a.key.length&&a.key[0]===b.key[0]&&distance(a.key,b.key.slice(0,a.key.length))===1)return 7;
  const len=Math.min(a.key.length,b.key.length);
  const max=len>=11?3:len>=7?2:len>=5?1:0;
  if(!max||Math.abs(a.key.length-b.key.length)>max)return 0;
  const d=distance(a.key,b.key);
  return d<=max&&(a.key[0]===b.key[0]||d===1)?8-d:0;
}
const unique=<T>(a:T[])=>[...new Set(a)];
function rank(query:string,names:readonly CatalogName[],typeahead:boolean,allowPartial:boolean) {
  if(isCatalogFreeText(query))return [];
  const parts=nameWords(query);
  const q=unique(typeahead&&parts.length===1 ? parts : queryWords(parts)).map(raw=>({raw,key:sound(raw)}))
    .filter(x=>x.key.length>=(typeahead?2:3)&&x.key.length<=28);
  if(!q.length||q.length>(typeahead?5:7))return [];
  const partial=allowPartial&&q.length<=4;
  const short=q.length===1&&q[0].key.length===2;
  const ranked=names.flatMap(item=>{
    const name=split(item.name), brand=split(item.brand);
    const scores=q.map(x=>Math.max(0,...name.map(y=>match(x,y,typeahead))));
    if(!scores.some(Boolean))return [];
    const combined=q.map((x,i)=>Math.max(scores[i],...brand.map(y=>Math.max(0,match(x,y,typeahead)-2))));
    const matched=combined.filter(Boolean).length;
    const complete=matched===q.length;
    const best=Math.max(...scores);
    if(!complete&&(!partial||best<9||!q.some((x,i)=>x.raw.length>=5&&scores[i]>=9)))return [];
    if(short&&!complete)return [];
    const full=name.every(n=>q.some(x=>match(x,n,false)>=6&&x.key.length>=n.key.length-2))&&scores.filter(Boolean).length>=name.length;
    return [{item,complete,full,score:combined.reduce((n,k)=>n+k,0)+Number(full)*5,matched}];
  }).sort((a,b)=>Number(b.complete)-Number(a.complete)||b.matched-a.matched||b.score-a.score||
    a.item.name.localeCompare(b.item.name)||a.item.id-b.item.id);
  return ranked.some(x=>x.complete)?ranked.filter(x=>x.complete):ranked;
}
export function findCatalogNames(query:string,names:readonly CatalogName[],options?:{typeahead?:boolean;max?:number;allowPartial?:boolean}):CatalogName[]{
  return rank(query,names,Boolean(options?.typeahead),Boolean(options?.allowPartial)).slice(0,options?.max??7).map(x=>x.item);
}
export function lookupCatalogName(query:string,names:readonly CatalogName[],allowPartial:boolean){
  const ranked=rank(query,names,false,allowPartial);
  const first=ranked[0];
  return {options:ranked.map(x=>x.item), confident:Boolean(first?.complete&&first.full&&
    (ranked.length===1||first.score-ranked[1].score>=5))};
}
export function catalogName({id,name,brand,concentration}:CatalogName):CatalogName{
  return {id,name,brand,concentration};
}
