import {bottleBrand,bottleColor,bottleLanguage,bottleLookup,type BottleLanguage} from './assistant-bottle-reference';
import {directionCluesFromText,directionMarker,getDirectionPicker,getGourmandPicker,gourmandExplanation,gourmandProfilesFromText,isGourmandProfile,parseDirectionSelection,readGourmandAccent,validDirectionIds,type GourmandAccent} from './assistant-directions';
import {aliases,audienceFilterWord,contains,fold,fragranceAudience,matchesFragranceAudience,norm,nextRecommendationCursor,recommend,rememberScentExclusions,requiresConfirmedStock,scentAliases,type Answer,type Fragrance,type Label,type Language,type RecommendationPage} from './store-assistant';
import {externalReferences} from './assistant-fragrance-references';
import {catalogName,lookupCatalogName} from './assistant-name-search';

export type OnlineFragranceReference={name:string; notes:Label[]; families:Label[]; ids:number[]; key:string; variant:string};
type Ref=OnlineFragranceReference&{source?:string};
type Stage='audience'|'pref'|'recent'|'direction'|'contrast'|'clarify'|'pick'|'styles'|'gourmand'|'gourmand-accent'|'intent'|'name'|'order'|'reference-catalog'|'reference-bottle'|'consult'|'musk-approx';
type Context={stage:Stage; limit:string; key?:string; variantKeys?:string[]; directions?:string[]; screen?:string; flavor?:string; accent?:GourmandAccent; exclusions?:string; retried?:boolean; step?:0|1|2; target?:'details'|'catalog'; fragment?:string; occasion?:'daily'|'evening'|'gift'; intensity?:'light'|'pronounced'; optionIds?:number[]; selectedId?:number; bottleBrand?:string; bottleLanguage?:BottleLanguage; preferenceAsked?:boolean};
const marker='@duft:';
const invalid=(x:unknown)=>typeof x!=='string'||x.length>70;
function decode(value?:string):Context|undefined {
 if(!value?.startsWith(marker))return;
 try {
  const x=JSON.parse(value.slice(marker.length));
  if(['audience','pref','recent','direction','contrast','clarify','pick','styles','gourmand','gourmand-accent','intent','name','order','reference-catalog','reference-bottle','consult','musk-approx'].includes(x?.stage) &&
   (x.occasion===undefined||['daily','evening','gift'].includes(x.occasion)) &&
   (x.intensity===undefined||['light','pronounced'].includes(x.intensity)) &&
   (x.preferenceAsked===undefined||typeof x.preferenceAsked==='boolean') &&
   (x.bottleBrand===undefined||!invalid(x.bottleBrand)) &&
   (x.bottleLanguage===undefined||['ru','de','en'].includes(x.bottleLanguage)) &&
   (x.selectedId===undefined||Number.isSafeInteger(x.selectedId)) &&
   (x.optionIds===undefined||(Array.isArray(x.optionIds)&&x.optionIds.length<=3&&x.optionIds.every((id:unknown)=>typeof id==='number'&&Number.isSafeInteger(id)))) &&
   (x.step===undefined||[0,1,2].includes(x.step)) && (x.target===undefined||['details','catalog'].includes(x.target)) &&
   (x.fragment===undefined||(typeof x.fragment==='string'&&x.fragment.length<=90)) && !invalid(x.limit) && (x.exclusions===undefined||(typeof x.exclusions==='string'&&x.exclusions.length<=90)) &&
   (x.retried===undefined||typeof x.retried==='boolean') && (x.accent===undefined||['sweet','wood-spice','less-sweet'].includes(x.accent)) && (x.directions===undefined||validDirectionIds(x.directions)) &&
   (x.flavor===undefined||(typeof x.flavor==='string'&&x.flavor.length<=110)) && (x.screen===undefined||(typeof x.screen==='string'&&x.screen.length<=120)) && (x.key===undefined||!invalid(x.key)) &&
   (x.variantKeys===undefined||(Array.isArray(x.variantKeys)&&x.variantKeys.length<=12&&x.variantKeys.every((k:unknown)=>!invalid(k))))) return x as Context;
 } catch { /* discard obsolete or malformed client state */ }
}
const say=(lang:Language,ru:string,de:string)=>lang==='ru'?ru:de;
const reply=(text:string,ctx:Context,choices?:string[],referenceSource?:string):Answer=>({
 text,followup:marker+JSON.stringify(ctx),...(choices?.length?{choices}:{replyPrompt:true}),...referenceSource&&{referenceSource},
});
const concentrations:Record<string,string>={EAU_DE_PARFUM:'Eau de Parfum',EAU_DE_TOILETTE:'Eau de Toilette',PERFUME:'Parfum',PARFUM:'Parfum',EXTRAIT:'Extrait',ELIXIR:'Elixir',EAU_DE_COLOGNE:'Eau de Cologne'};
const refs=(data:Fragrance[])=>[
 ...data.filter(p=>p.notes.length||p.families.length).map(p=>({key:'p'+p.id,name:p.name,variant:concentrations[p.concentration??'']??'',notes:p.notes,families:p.families,ids:data.filter(x=>fold(x.name)===fold(p.name)).map(x=>x.id),terms:aliases(p.name)})),
 ...externalReferences.map((p,i)=>({key:'e'+i,...p,ids:data.filter(x=>[p.name,...p.aliases].some(k=>contains(norm(x.name),norm(k)))).map(x=>x.id),terms:[p.name,...p.aliases].map(norm)})),
] satisfies (Ref & {terms:string[]})[];

function variant(input:string) {
 const str=fold(input);
 if(/(?:^| )(?:l ?exclusif|exclusif)(?: |$)/u.test(str))return 'L’Exclusif';
 if(/(?:\bintense\b|\bintensiv\b|интенс|\bl absolu\b|\ble parfum\b)/u.test(str))return 'Other edition';
 if(/(?:\beau de parfum\b|\bedp\b|парфюмированная вода|парфюмерная вода)/u.test(str))return 'Eau de Parfum';
 if(/(?:\beau de toilette\b|\bedt\b|туалетная вода)/u.test(str))return 'Eau de Toilette';
 if(/(?:\bextrait\b|экстракт)/u.test(str))return 'Extrait';
 if(/(?:\belixir\b|эликсир)/u.test(str))return 'Elixir';
 if(/(?:\bparfum(?:$| (?=\d+ (?:ml|мл)))|^духи$)/u.test(str))return 'Parfum';
 return null;
}
const anyAudience=/^(?:@consultation:audience:any|неважно|не важно|любые|пропустить|без предпочтений|ohne vorgabe|egal|beliebig|any|no preference)$/u;
function readLimit(previous:string,q:string,choosingAudience=false){
 const s=previous+' '+q;
 const volume=[...s.matchAll(/(?:^|\s)(\d{1,3})\s*(?:мл|ml)(?![\p{L}\p{N}])/giu)].at(-1)?.[1];
 const budget=[...s.matchAll(/(?:до\s*|bis(?: zu)?\s*|не дороже\s*|unter\s*|\b)(\d{1,4}(?:[,.]\d{1,2})?)\s*(?:€|евро|eur\b|euro\b)/giu)].at(-1)?.[1];
 const bottle=[...fold(s).matchAll(/оригинальн\S* флакон|originalflakon|полноразмер\S*|отливант\S*|abfullung\S*/gu)].at(-1)?.[0];
 const latest=fragranceAudience(q);
 const audience=choosingAudience&&anyAudience.test(fold(q))?undefined:latest??fragranceAudience(previous);
 return [volume&&volume+' ml',budget&&'bis '+budget+' €',bottle,requiresConfirmedStock(s)&&'sofort lieferbar',audience&&audienceFilterWord[audience]].filter(Boolean).join(' ');
}
const unsure=/^(?:(?:я )?(?:пока не знаю|не знаю|не помню(?: название)?|не уверен[а]?|без понятия|затрудняюсь|нет предпочтений|нет любимого)(?: что (?:хочу|люблю))?|(?:ich )?weiss nicht(?: genau)?|weiss ich noch nicht|keine ahnung|name vergessen|ich weiss den namen nicht|ich erinnere mich nicht|keine vorlieben|weiss ich nicht|нет|nein|keins|i (?:do not|don t) know(?: yet)?|not sure|i can t remember|i don t remember)$/u;
const start=/(?:хочу.{0,12}(?:аромат|духи|парфюм)|подбери(?:те)?.{0,12}(?:аромат|духи|парфюм)|помо(?:ги|гите).{0,30}(?:выбра|подобра)|не знаю.{0,22}(?:аромат|какой|что выбрать)|ищу.{0,10}(?:аромат|духи|парфюм)|(?:suche|mochte|will).{0,18}(?:duft|parfum)|(?:hilf|hilfe).{0,30}(?:duft|wahl)|(?:help me (?:find|choose)|looking for|i want).{0,22}(?:a )?(?:perfume|fragrance|scent))/u;
const similar=/(?:в том же|похож|в этом же|приближен|ahnlich|gleiche.{0,6}richt|derselben richt|ahnlichen richt|wie der|такой же|something similar|similar direction|show similar|same direction)/u;
const contrast=/(?:друг(?:ой|ом|ое)|отличающ|совсем нов|anders|andere.{0,5}richt|etwas neues|something different|different direction)/u;
const wears=/(?:пользу(?:юсь|юсь сейчас|юсь обычно|юсь парфюмом)|пользовался|пользовалась|нравится|люблю|любимый|trage|benutze|mein lieblingsduft|mag|люблю носить)/u;
const shoppingIntent=/^(?:есть(?: ли)? |у вас есть|gibt es|habt ihr|какие ноты|какой парфюмер|welche noten)/u;
const restart=/^(?:помогите подобрать аромат|помоги подобрать аромат|подобрать аромат|hilfe bei der duftwahl|duft finden)$/u;
const memoryClue=/(?:не помн|не вспомн|не знаю назван|забыл|вроде |пахл[а-я]* |нравил[а-я]*|name[ns]? .*nicht|weiss .*nicht|vergessen|erinnere .*nicht|roch nach|hat nach|mochte |gefiel|erinnert an)/u;
const explicitStyle=/(?:инжир|роза|тубероз|ванил|ирис|легк|свеж|сладк|цветоч|древесн|гурман|цитрус|цитрусов|без |feige|frisch|suss|blum|holzig|zitr|vanille|ohne )/u;
const detailsIntent=/^(?:(?:а )?(?:какие|что за) (?:там )?ноты(?: (?:у|в))?|(?:а )?ноты у|какой парфюмер|интересуют ноты|welche (?:duft)?noten(?: hat)?|was sind die duftnoten|noten von|welcher parfumeur)(?: |$)/u;
const catalogIntent=/^(?:(?:а )?есть ли|(?:а )?есть у вас|у вас есть|провер(?:ка|ить|ьте) (?:в )?каталог[а-я]*|gibt es|habt ihr|ist .* auf lager|im katalog prufen)(?: |$)/u;
const intentOnly=/^(?:ну |эм |а |да |значит |also |ah |mal )*(?:ноты|детали|состав|пирамид[а-я]*|описание|details|duftnoten|noten|duftpyramide|bestand|verfugbarkeit|наличие|каталог|в наличии|katalog)$/u;
const filler=/^(?:(?:а|ой|ну|эм|мм|угу|вот|да|нет|там|это|так|типа|вроде|как бы|пожалуйста|как сказать|что то|какой то|какая то|не знаю|не помню|не понял[аи]?|ага|хм|äh|ah|ahm|hm|also|ja|nein|naja|so|genau|etwas|irgendwie|irgendwas|bitte|keine ahnung|weiss nicht|ich weiss nicht)(?: |$))+$/u;
const perfumeSignal=/(?:аромат|духи|парфюм|запах|пахн|нот[а-я]*|флакон|отливант|duft|noten|parfum|riech|abfullung)/u;
const preferenceSignal=/(?:не резк|не душн|не приторн|на каждый день|для офиса|на работу|в подарок|для подарка|на лето|нежн|ненавязчив|не тяжел|nicht (?:aufdringlich|schwer|zu suss)|alltag|furs buro|geschenk|sommer|dezent|leicht)/u;
const newTopic=/^(?:а |у вас |скажите |подскажите |ich |aber )?(?:доставка|возврат|помогите с заказом|где .{0,14}заказ|versand|ruckgabe|bestellung|wo (?:ist|bleibt) mein paket)(?: |$)/u;
const stripLead=(q:string)=>q.replace(/^(?:(?:ну|мм|эм|ой|а|ээ|вот|типа|скажите|подскажите|пожалуйста|also|ahm|hm|bitte|mal)[, .!]+)+/iu,'');
const trimIntent=(q:string)=>stripLead(q).replace(new RegExp(detailsIntent.source,'iu'),'').replace(new RegExp(catalogIntent.source,'iu'),'').replace(/^[\s,:;.-]+/u,'').trim();
const missingName=(answer:Answer)=>!answer.cards?.length&&!answer.catalogOptions?.length&&/(?:не нашёл такого названия|ich finde diesen namen nicht|нет доступных совпадений|kein passender duft)/iu.test(answer.text);
const noRecall=/(?:не (?:по)?мню|не вспомн[а-я]*|забыл[аи]?|названи[ея] не знаю|name[s]? vergessen|weiss den namen nicht|erinnere mich nicht|vergessen wie)/u;
const muskRequest=/^(?:(?:ну |я |хочу |ищу |можно |мне |мне нравится |люблю |интересует |аромат |ароматы |с нотами |с нотой |с |что нибудь |покажи(?:те)? |мне бы |ich |mag |suche |etwas |mit |duft |noten von |nach )*)(?:мускус(?:ом|ные|ныи|ная|ное|а)?(?: аромат[ыа]?| духи)?|moschus(?:duft)?|musk)$/u;
const whiteMusk=/(?:^| )(?:бел(?:ыи|ого|ым|ом) мускус[а-я]*|weiss(?:er|en|em|es)? moschus|white musk)(?: |$)/u;
const refinement=/^(?:@consultation:refine|уточнить подбор|duftauswahl verfeinern)$/u;
const broaden=/^(?:покажи(?:те)? (?:три )?разн[а-я]*|давай(?:те)? (?:три )?разн[а-я]*|три разных|просто варианты|разные варианты|drei verschiedene|verschiedene dufte|zeig(?:e)? verschiedene|ein paar verschiedene)$/u;
const barePrice=/^(?:(?:а |и |und )?(?:цена|какая цена|сколько стоит|сколько он стоит|стоимость|preis|wie viel kostet er|wie viel kostet das|price|how much))$/u;
const priceRequest=/(?:^| )(?:цен[ауые]|ценник|стоимость|сколько(?: .{0,26})? стоит|preis(?:e)?|kostet|wie viel|price|cost)(?: |$)/u;
function scentOccasion(q:string):Context['occasion']{
 if(/(?:вечер|свидани|на выход|auftritt|fur .*(?:abend|treffen)|abends|ausgehen|date)/u.test(q))return 'evening';
 if(/(?:для подарка|в подарок|кому то|geschenk|verschenken)/u.test(q))return 'gift';
 if(/(?:повседнев|на каждый день|на работу|в офис|для офиса|alltag|furs buro|fur die arbeit|im buro|taglich)/u.test(q))return 'daily';
}
function scentIntensity(q:string):Context['intensity']{
 if(/(?:легк[а-я]*|ненавязчив[а-я]*|деликатн[а-я]*|не душн[а-я]*|тихи[йе]|nicht (?:aufdringlich|zu stark)|leicht|dezent|unaufdringlich)/u.test(q))return 'light';
 if(/(?:ярк[а-я]*|насыщенн[а-я]*|заметн[а-я]*|выразительн[а-я]*|auffallig|intensiv|kraftig|markant)/u.test(q))return 'pronounced';
}
const browseOnly=(answer:Answer)=>Boolean(answer.cards?.length&&answer.cards.every(card=>!card.detail));

// Browser recognizers can write unambiguous amounts as words. Only rewrite
// words next to a measured unit or a budget cue, never part of a perfume name.
const quantities:Record<string,number>={
 'один':1,'одного':1,'одну':1,'два':2,'двух':2,'три':3,'трех':3,'четыре':4,'четырех':4,'пять':5,'пяти':5,
 'шесть':6,'шести':6,'семь':7,'семи':7,'восемь':8,'восьми':8,'девять':9,'девяти':9,'десять':10,'десяти':10,
 'пятнадцать':15,'пятнадцати':15,'двадцать':20,'двадцати':20,'двадцать пять':25,'двадцати пяти':25,
 'тридцать':30,'тридцати':30,'пятьдесят':50,'пятидесяти':50,
 eins:1,ein:1,einen:1,zwei:2,drei:3,vier:4,funf:5,sechs:6,sieben:7,acht:8,neun:9,zehn:10,
 funfzehn:15,zwanzig:20,funfundzwanzig:25,dreissig:30,funfzig:50,
};
const normalizeQuantities=(q:string)=>q
 .replace(/(^|[^\p{L}\p{N}])([\p{L}]+(?: +[\p{L}]+)?) +(миллилитр[а-я]*|эм[ -]эл|мл|milliliter(?:n)?|m[ -]l|ml)(?=$|[^\p{L}\p{N}])/giu,
  (all,lead:string,words:string)=>{
   const parts=words.split(/ +/u);
   for(let i=0;i<parts.length;i++){
    const value=quantities[fold(parts.slice(i).join(' '))];
    if(typeof value==='number')return lead+(i?parts.slice(0,i).join(' ')+' ':'')+value+' ml';
   }
   return all;
  })
 .replace(/(^|[^\p{L}\p{N}])(до|не дороже|bis(?: zu)?|unter) +([\p{L}]+(?: +[\p{L}]+)?) +(евро|euro|eur)(?=$|[^\p{L}\p{N}])/giu,
  (all,lead:string,cue:string,words:string)=>{const value=quantities[fold(words)];return typeof value==='number'?lead+cue+' '+value+' €':all;});



export function guideFragrance(input:string,lang:Language,data:Fragrance[],previous?:string,page?:RecommendationPage,online?:OnlineFragranceReference):Answer {
 const answer=consultFragrance(input,lang,data,previous,page,online);
 if(!browseOnly(answer))return answer;
 const options=answer.cards!.map(card=>({...catalogName(card),...(card.matches[0]&&{match:card.matches[0]})}));
 const old=decode(answer.followup);
 const filters=old??{stage:'consult' as const,limit:readLimit('',normalizeQuantities(answer.followup??input)),
  screen:(answer.followup??input).replace(/[\p{Cc}"\\]/gu,' ').slice(-110)};
 const text=answer.text
  .replace(/ Цены за указанный объём, без доставки\./u,'')
  .replace(/ Die Preise gelten für die angezeigte Größe, ohne Versand\./u,'');
 return {text,followup:marker+JSON.stringify({...filters,optionIds:options.map(o=>o.id)}),
  catalogOptions:options,consultationChoices:true,...answer.moreRecommendationIds&&{moreRecommendationIds:answer.moreRecommendationIds}};
}
function consultFragrance(input:string,lang:Language,data:Fragrance[],previous?:string,page?:RecommendationPage,online?:OnlineFragranceReference):Answer {
 const ranked=(...args:Parameters<typeof recommend>)=>recommend(args[0],args[1],args[2],args[3],args[4],args[5],args[6],page);
 const question=normalizeQuantities(input);
 const q=fold(question), ctx=decode(previous), t=(ru:string,de:string)=>say(lang,ru,de);
 const restartingAudience=/^@consultation:(?:audience|gift)$/u.test(question);
 const baseLimit=restartingAudience?(ctx?.limit??'').replace(/(?:^| )(?:женские|мужские|унисекс)(?= |$)/gu,' ').trim():ctx?.limit??'';
 const limit=readLimit(baseLimit,question,ctx?.stage==='audience');
 const audience=fragranceAudience(limit);
 const audienceCatalog=audience?data.filter(row=>matchesFragranceAudience(row,audience)):data;
 const excluded=rememberScentExclusions(ctx?.exclusions??'',question,data,lang);
 const flowReply=(text:string,next:Context,choices?:string[],source?:string)=>reply(text,{...next,...excluded&&{exclusions:excluded}},choices,source);
 const run=(value=question)=>ranked(value,lang,data,ctx?undefined:previous);
 const profile:(Ref & {terms:string[]})[]=(ctx||start.test(q)||wears.test(q)||similar.test(q))?refs(data):[];
 if(online)profile.push({...online,terms:[]});
 const spoken=stripLead(q);
 const askGoal=(step:0|1|2=0)=>flowReply(
  step===0?t('Уточните, пожалуйста: хотите подобрать аромат или спросить про конкретный аромат, например узнать его ноты или наличие?','Möchten Sie einen Duft finden oder geht es um einen bestimmten Duft, etwa seine Noten oder Verfügbarkeit?')
   :step===1?t('Можно ответить одним словом: «подбор», «ноты» или «наличие». Если вопрос о заказе, так и скажите: «заказ».','Ein Stichwort genügt: „Duft finden“, „Noten“, „Bestand“ oder „Bestellung“.')
   :t('Давайте начнём с одной детали. Если ищете аромат, назовите ноту, которая нравится, или часть названия с флакона.','Fangen wir mit einem Hinweis an. Wenn Sie einen Duft suchen, nennen Sie eine Lieblingsnote oder einen Teil des Namens auf dem Flakon.'),
  {stage:'intent',limit,step});
 const nameQuestion=(target:'details'|'catalog',fragment='',step:0|1|2=0)=>flowReply(
  step===0?t('О каком аромате речь? Подойдёт часть названия или бренд, точное написание не нужно.','Um welchen Duft geht es? Ein Teil des Namens oder die Marke reicht; die genaue Schreibweise ist nicht nötig.')
   :step===1?t('По этому фрагменту не нашёл название. Помните бренд или ещё одно слово с флакона?','Zu diesem Teil finde ich keinen Namen. Erinnern Sie sich an die Marke oder ein weiteres Wort auf dem Flakon?')
   :t('Не удалось надёжно определить аромат по названию. Если хотите, опишите, чем он пахнет, и я поищу похожее в нашем каталоге.','Ich kann den Duft anhand des Namens nicht sicher zuordnen. Beschreiben Sie ihn gerne; dann suche ich etwas Ähnliches in unserem Sortiment.'),
  {stage:step===2?'pick':'name',limit,target,step,...fragment&&{fragment}});
 const nameLookup=(target:'details'|'catalog',value:string,fragment?:string,step:0|1|2=0)=>{
  const prefix=target==='details'?t('Какие ноты у ','Welche Noten hat '):t('Есть ли ','Gibt es ');
  const plain=trimIntent(value), clean=fold(plain);
  if(!clean||filler.test(clean)||intentOnly.test(clean)||unsure.test(clean))return nameQuestion(target,fragment,step===1?2:1);
  // A brand or second word may complete the shopper's earlier fragment. A
  // separately stated exact name is valid; a brand alone must not substitute
  // unrelated products for the incomplete name.
  const exact=run([prefix+plain,limit].filter(Boolean).join(' '));
  const brandOnly=data.some(r=>aliases(r.brand).includes(norm(plain)));
  if(!fragment||!brandOnly){
   if(exact.cards?.length||exact.catalogOptions?.length||(!missingName(exact)&&(exact.support||exact.replyPrompt)))return exact;
  }
  if(fragment){
   const combined=run([prefix+fragment+' '+plain,limit].filter(Boolean).join(' '));
   if(combined.cards?.length||combined.catalogOptions?.length||(!missingName(combined)&&combined.replyPrompt))return combined;
  }
  return nameQuestion(target,plain.replace(/[\p{Cc}"\\]/gu,' ').slice(-90),step===0?1:2);
 };
 const referenceWords=(input:string)=>stripLead(fold(input)).replace(/^(?:(?:я )?(?:раньше |обычно |сейчас )?(?:пользуюсь|пользовался|пользовалась|люблю|мне нравится|мой любимый аромат|вроде назывался)|(?:ich )?(?:trage|benutze|mag|mein lieblingsduft)(?: ist)?)(?: |$)/u,'').trim();
 const referenceMatches=(fragment:string)=>lookupCatalogName(fragment,data
  .filter(r=>r.formats.length&&(r.notes.length||r.families.length)).map(catalogName),false);
 const askCatalogReference=(fragment:string,options:ReturnType<typeof referenceMatches>['options']):Answer=>({
  ...flowReply(t('Какой из этих ароматов взять за ориентир?','Welchen dieser Düfte soll ich als Ausgangspunkt nehmen?'),
   {stage:'reference-catalog',limit,fragment}),replyPrompt:false,catalogOptions:options,
 });
 const consultState=(extra:Partial<Context>={}):Context=>({
  ...ctx,stage:'consult',limit,...scentOccasion(spoken)&&{occasion:scentOccasion(spoken)},
  ...scentIntensity(spoken)&&{intensity:scentIntensity(spoken)},...extra,
 });
 const askConsult=(turn:0|1|2=0,message?:string,screen?:string)=>flowReply(
  message??(turn===0
   ?t('Название не обязательно. Какой запах вам нравится, даже если вы не знаете его название?','Der Name ist nicht nötig. Welche Duftnote oder welcher Geruch gefällt Ihnen?')
   :turn===1?t('Тогда начнём с ситуации: для чего вы выбираете аромат? Например, на каждый день, на вечер или в подарок.','Dann beginnen wir mit dem Anlass: Suchen Sie etwas für den Alltag, den Abend oder als Geschenk?')
   :t('Предпочитаете лёгкий, ненавязчивый аромат или более заметный? Если пока не знаете, скажите «покажи разные».','Mögen Sie es eher leicht und dezent oder darf der Duft auffallen? Wenn Sie noch unsicher sind, sagen Sie „zeig verschiedene“.')),
  consultState({step:turn,...screen!==undefined&&{screen}}));
 const positiveTerms=(value:string)=>{
  const raw=norm(value);
  return [...new Set(data.flatMap(r=>[...r.notes,...r.families,...r.tags]).flatMap(scentAliases))]
   .filter(term=>contains(raw,term)&&!contains(norm(rememberScentExclusions('',value,data,lang)),term))
   .filter((term,_,terms)=>!terms.some(other=>other!==term&&contains(other,term))).join(' ').slice(-110);
 };
 const askRefine=()=>{
  const text=ctx?.stage==='styles'&&ctx.directions?.length
   ?t('Что изменить в подборе? Назовите одну ноту, которую хочется добавить или исключить.','Was soll sich ändern? Nennen Sie eine Note, die Sie hinzufügen oder ausschließen möchten.')
   :t('Что хочется изменить: добавить любимую ноту или исключить ту, которая не нравится?','Möchten Sie eine Lieblingsnote hinzufügen oder eine Note ausschließen?');
  return flowReply(text,{...ctx,stage:ctx?.stage==='styles'||ctx?.stage==='direction'?ctx.stage:'consult',limit});
 };
 const consultResult=(value:string,screen='',pool=data):Answer=>{
  const result=ranked([value,excluded,limit].filter(Boolean).join(' '),lang,pool);
  if(!result.cards?.length)return askConsult(2,result.text+' '+t('Хотите изменить ноту или попробовать другое направление?','Möchten Sie eine Note ändern oder eine andere Richtung ausprobieren?'),screen);
  if(result.cards.some(c=>c.detail))return result;
  return {...result,text:t('Вот варианты по вашему запросу. Можно выбрать аромат или уточнить подбор.','Hier sind passende Vorschläge. Wählen Sie einen Duft oder verfeinern Sie Ihre Auswahl.'),
   followup:marker+JSON.stringify({...consultState({screen,step:2}),...excluded&&{exclusions:excluded}})};
 };
 const varied=():Answer=>{
  // A deliberately broad shortlist is opt-in. Prefer different directions,
  // but never imply specific intensity or wearability if it isn't catalogued.
  const eligible=(r:Fragrance)=>matchesFragranceAudience(r,audience)&&r.formats.length>0&&(!excluded&&!limit||
   !!recommend('@catalog-item:'+r.id,lang,[r],limit?'@catalog-name:'+limit:undefined).cards?.length&&
   !excluded.split(/(?:^| )(?:без|ohne) +/u).filter(Boolean).some(value=>
    [...r.notes,...r.families].some(term=>scentAliases(term).includes(norm(value.trim())))));
  const showed=new Set(page?.seenIds??[]);
  const available=data.filter(r=>!showed.has(r.id)&&eligible(r));
  const seen=new Set<string>(), options:Fragrance[]=[];
  for(const item of available){
   const key=item.families.map(f=>norm(f[lang]??f.ru)).sort().join('|');
   if(!key||seen.has(key))continue;
   seen.add(key);options.push(item);
   if(options.length===3)break;
  }
  for(const item of available)if(options.length<3&&!options.includes(item))options.push(item);
  if(!options.length)return askConsult(2,t('Не нашёл вариантов по этим условиям. Какое ограничение можно изменить?','Zu diesen Bedingungen finde ich keine Auswahl. Welche Einschränkung dürfen wir ändern?'));
  const moreRecommendationIds=nextRecommendationCursor(options.map(o=>o.id),page?.seenIds??[],available.length);
  return {...moreRecommendationIds&&{moreRecommendationIds},text:t('Вот несколько разных вариантов из каталога, чтобы сравнить направления.','Hier sind verschiedene Vorschläge aus unserem Katalog zum Vergleichen.'),
   catalogOptions:options.map(catalogName),consultationChoices:true,
   followup:marker+JSON.stringify({...consultState({step:2,optionIds:options.map(o=>o.id)}),...excluded&&{exclusions:excluded}})};
 };
 const optionSame=t('В том же направлении','In derselben Richtung');
 const optionDifferent=t('В другом направлении','In eine andere Richtung');
 const openPicker=(stage:'pref'|'contrast'|'pick',msg:string)=>{
  const picker=getDirectionPicker(audienceCatalog,lang);
  const unknown=stage==='pref'?[t('Пока не знаю','Weiß ich noch nicht')]:[];
  return {...flowReply(msg,{stage,limit},[...picker.quick.map(d=>d.label),...unknown]),...(picker.all.length?{directionPicker:picker}:{})};
 };
 const intro=(message?:string)=>openPicker('pref',message??t('Давайте подберём аромат. Что вам обычно нравится? Можно выбрать несколько направлений или описать их своими словами.','Finden wir einen Duft für Sie. Was mögen Sie? Sie können mehrere Duftrichtungen auswählen oder eigene Vorlieben beschreiben.'));
 const askStyle=(stage:'contrast'|'pick',msg?:string)=>openPicker(stage,msg??t('Какое направление хочется попробовать? Можно выбрать несколько или назвать любимую ноту.','Welche Richtung möchten Sie probieren? Sie können mehrere auswählen oder eine Lieblingsnote nennen.'));
 const askRecent=(msg?:string,retried=false)=>flowReply(msg??t('Тогда начнём с того, что вы уже знаете. Каким ароматом вы пользуетесь сейчас или пользовались раньше? Подойдёт и часть названия, или бренд и цвет флакона.','Dann fangen wir mit einem bekannten Duft an. Welchen Duft tragen Sie gerade oder haben Sie früher gerne getragen? Auch ein Teil des Namens oder Marke und Farbe des Flakons reichen.'),{stage:'recent',limit,...retried&&{retried}});
 const askDirection=(ref:Ref)=> {
  const notes=ref.notes.slice(0,3).map(n=>n[lang]||n.ru).join(', ');
  const families=ref.families.slice(0,2).map(n=>n[lang]||n.ru).join(', ');
  const basis=notes||families;
  const listed=data.find(r=>ref.key==='p'+r.id&&r.formats.length);
  const title=listed?`${listed.brand} · ${listed.name}`:'';
  const briefing=title?t(`Беру за ориентир ${title}: ${basis}.`,`Ich nehme ${title} als Ausgangspunkt: ${basis}.`):
   t(`Могу взять за ориентир этот профиль: ${basis}.`,`Dieses Duftprofil kann als Orientierung dienen: ${basis}.`);
  return {...flowReply(briefing+' '+t('Что вам в нём нравилось и что хотелось бы изменить? Если хочется остаться в том же направлении, можно сразу посмотреть похожие.','Was hat Ihnen daran gefallen, und was soll anders sein? In derselben Richtung können Sie auch sofort ähnliche Düfte sehen.'),
   {stage:'direction',key:ref.key,limit,preferenceAsked:true},[optionSame,optionDifferent],ref.source),replyPrompt:true};

 };
 const matchReference=()=>{
  const raw=norm(question);
  const candidates=profile.flatMap(r=>r.terms.filter(k=>k.length>=3&&contains(raw,k)).map(k=>({r,k})));
  const type=variant(question);
  const max=Math.max(0,...candidates.map(x=>x.k.length));
  const long=candidates.filter(x=>x.k.length===max);
  const related=candidates.filter(x=>long.some(y=>contains(y.k,x.k)||contains(x.k,y.k))).map(x=>x.r);
  const unique=[...new Map(related.map(r=>[r.key,r])).values()];
  return type?unique.filter(r=>r.variant===type):unique;
 };
 const presentReference=(candidates:Ref[])=>{
  const options=[...new Map([...candidates].sort((a,b)=>Number(Boolean(b.source))-Number(Boolean(a.source))).map(r=>[r.variant||r.name,r])).values()].slice(0,6);
  if(options.length===1)return askDirection(options[0]);
  return flowReply(t('У этого аромата встречаются разные версии. Какая была у вас? Можно посмотреть надпись на флаконе.','Diesen Duft gibt es in verschiedenen Varianten. Welche hatten Sie? Schauen Sie gerne auf dem Flakon nach.'),{stage:'clarify',limit,variantKeys:options.map(r=>r.key)},options.map(x=>x.variant||x.name));
 };
 const style=()=>{
  const normalized=(/^(?:что нибудь |etwas )?(?:свежее|свежий|свежие|frisch|frischer)$/u.test(q))?t('Цитрусовые','Zitrisch'):question;
  return ranked([excluded,limit,normalized].filter(Boolean).join(' '),lang,data);
 };
 const selected=parseDirectionSelection(question);
 const skipFlavor=t('Любой гурманский','Jede Gourmand-Richtung');
 const screen=(q0:string)=>[(ctx?.screen??''),q0].join(' ').replace(/[\p{Cc}"\\]/gu,' ').trim().slice(-110);
 const flavorText=(value:string)=>{
  const raw=norm(value.split(/(?:^|\s)(?:без|ohne|не|не хочу|не люблю|nicht|kein(?:e|en)?)\s/iu,1)[0]);
  const terms=data.flatMap(r=>r.notes).flatMap(scentAliases).filter(k=>contains(raw,k));
  return [...new Set(terms)].filter(k=>!terms.some(t=>t!==k&&contains(t,k))).join(' ').slice(0,110);
 };
 const replaceFlavor=(dirs:string[],variants:string[])=>[...dirs.filter(d=>d!=='gourmand'&&!isGourmandProfile(d)),...variants];
 const askGourmand=(dirs:string[],filter='',message?:string,retried=false):Answer=>{
  const picker=getGourmandPicker(audienceCatalog,lang);
  return {...flowReply(message??t('Какой гурманский аромат вам ближе? Например, ваниль и крем, кофе с шоколадом или что-то ореховое. Можно выбрать несколько или написать, какие ноты вам нравятся.','Welche Gourmand-Richtung mögen Sie: etwa Vanille und Creme, Kaffee und Schokolade oder etwas Nussiges? Wählen Sie gerne mehrere oder nennen Sie Ihre Lieblingsnoten.'),{stage:'gourmand',limit,directions:dirs,screen:filter,retried},[skipFlavor]),...(picker.all.length?{directionPicker:picker}:{})};
 };
 const askAccent=(dirs:string[],filter='',flavor='',retried=false)=>flowReply(retried?t('Могу подобрать без уточнения сладости. Хотите мягче или совсем без предпочтений?','Ich kann auch ohne Vorgabe zur Süße suchen. Lieber weniger süß oder ganz ohne Vorliebe?'):t('А какой акцент хочется: более сладкий, как десерт, или с древесными и пряными нотами? Можно пропустить или сразу уточнить объём и бюджет.','Welchen Akzent möchten Sie: eher süß wie ein Dessert oder holzig-würzig? Sie können auch überspringen oder Größe und Budget angeben.'),{stage:'gourmand-accent',limit,directions:dirs,screen:filter,flavor,retried},[t('Более сладкий','Eher süß'),t('Древесно-пряный акцент','Holzig-würzig'),t('Без разницы','Egal')]);
 const styleResults=(dirs:string[],filter='',accent?:GourmandAccent,flavor=ctx?.flavor??''):Answer=>{
  const answer=ranked([filter,flavor,excluded,limit].filter(Boolean).join(' '),lang,data,undefined,undefined,dirs,accent);
  if(!answer.cards?.length){
   if(dirs.some(d=>d==='gourmand'||isGourmandProfile(d))){
    const parents=[...dirs.filter(d=>!isGourmandProfile(d)&&d!=='gourmand'),'gourmand'];
    return askGourmand(parents,filter,answer.text+' '+t('Хотите выбрать другой гурманский профиль?','Möchten Sie eine andere Gourmand-Richtung probieren?'));
   }
   return askStyle('pick',answer.text);
  }
  const preference=accent==='less-sweet'?t('В первую очередь покажу варианты без ярко сладких акцентов в описании. Восприятие сладости индивидуально. ','Ich zeige zuerst Düfte, deren Beschreibung keine ausgeprägt süßen Akzente nennt. Süße wird individuell wahrgenommen. '):'';
  return {...answer,text:preference+answer.text,followup:marker+JSON.stringify({stage:'styles',limit,directions:dirs,screen:filter,flavor,accent,...excluded&&{exclusions:excluded}})};
 };
 const chooseAudience=(gift:boolean)=>flowReply(gift?t('Какой аромат подобрать в подарок?','Welche Art von Duft soll das Geschenk sein?'):
  t('Какой аромат ищете? Этот шаг можно пропустить.','Welche Duftkategorie suchen Sie? Sie können diesen Schritt überspringen.'),
  {stage:'audience',limit,...gift&&{occasion:'gift'}},
  [t('Женский','Damenparfum'),t('Мужской','Herrenparfum'),t('Унисекс','Unisex'),t('Неважно','Egal')]);
 if(question==='@consultation:audience'||question==='@consultation:gift')return chooseAudience(question.endsWith(':gift'));
 if(/^(?:аромат в подарок|подобрать аромат в подарок|подарок|geschenk|duft verschenken|duft als geschenk|perfume as a gift|fragrance gift)$/u.test(spoken))return chooseAudience(true);
 if(question==='@consultation:bottle')return askRecent(t(
  'Помните бренд, цвет флакона или часть надписи? Можно также нажать на камеру и приложить фото этикетки.',
  'Wissen Sie noch die Marke, Flakonfarbe oder einen Teil des Namens? Sie können auch ein Foto des Etiketts hinzufügen.'));
 if(ctx?.stage==='audience'&&(fragranceAudience(spoken)||anyAudience.test(spoken))){
  const combined=directionCluesFromText(question);
  if(combined.length)return styleResults(combined);
  return intro(ctx.occasion==='gift'?t(
   'Какие ароматы нравятся тому, кому вы выбираете подарок? Можно отметить несколько направлений или описать их своими словами.',
   'Welche Düfte mag die Person, die Sie beschenken? Sie können mehrere Richtungen wählen oder sie beschreiben.'):undefined);
 }
 if(ctx?.stage==='audience'&&!shoppingIntent.test(spoken)){
  const combined=directionCluesFromText(question);
  if(combined.length)return styleResults(combined);
  if(unsure.test(spoken))return intro();
 }
 if(restart.test(q))return intro();
 const visualText=(l:BottleLanguage,ru:string,de:string,en:string)=>l==='en'?en:l==='de'?de:ru;
 const referenceResults=(ref:Ref,clue='',directions?:string[]):Answer=>{
   const l=ctx?.bottleLanguage??lang;
   const candidate=ranked([clue,excluded,limit].filter(Boolean).join(' '),lang,data,undefined,
    {notes:ref.notes,families:ref.families,excludeIds:ref.ids},directions?.length?directions:undefined);
   const next:Context={stage:'direction',key:ref.key,limit,bottleLanguage:l,preferenceAsked:true,
    ...clue&&{screen:clue},...directions?.length&&{directions},...excluded&&{exclusions:excluded}};
   if(!candidate.cards?.length)return {...flowReply(requiresConfirmedStock(limit)?candidate.text:visualText(l,
    'Близких совпадений по этим условиям нет. Что можно поменять: ноту, направление, объём или бюджет?',
    'Unter diesen Bedingungen habe ich keine ähnlichen Düfte gefunden. Was dürfen wir ändern?',
    'I couldn’t find similar fragrances under those conditions. Which note, size, budget or direction can we change?'),
    next,[l==='en'?'Try a different direction':optionDifferent]),replyPrompt:true};
   return {...candidate,text:visualText(l,
    'Вот похожие ароматы из нашего каталога. Под каждым указано совпадение. Можно сначала открыть описание.',
    'Hier sind ähnliche Düfte aus unserem Sortiment. Die Übereinstimmung steht bei jedem Duft. Sie können zuerst die Beschreibung öffnen.',
    'Here are similar fragrances from our catalog, with the matching traits. You can open the description first.'),
    followup:marker+JSON.stringify(next)};
 };
 const noBottle=question==='@reference-bottle:none'||/^(?:ни один(?: из этих)?|не мой|нет моего|(?:этого|такого|моего|данного) (?:флакона|аромата)(?: на фото| среди фото| на картинках)? нет|на фото (?:этого|моего)(?: аромата| флакона)? нет|keiner(?: davon)?|keins davon|mein duft ist nicht dabei|keiner der flakons passt|none(?: of these)?|my fragrance is not here|my bottle isn t here)$/u.test(spoken);
 const bottleChoice=question.match(/^@reference-bottle:(e[0-9]{1,3}|odg[a-z0-9]{5,24}|op[a-z0-9]{2,30}|si[a-f0-9]{12})$/u)?.[1];
 if(bottleChoice&&ctx?.stage==='reference-bottle'&&ctx.variantKeys?.includes(bottleChoice)){
  const ref=profile.find(item=>item.key===bottleChoice&&(item.key===online?.key||externalReferences[Number(bottleChoice.slice(1))]?.visual));
  if(ref){
   const l=ctx.bottleLanguage??lang;
   const identified=ref.name+(ref.variant?' · '+ref.variant:'');
   if(!ref.notes.length&&!ref.families.length)return flowReply(visualText(l,
    `Распознал аромат: ${identified}. Проверенного описания нот нет. Что вам в нём нравилось: свежесть, сладость или другая деталь?`,
    `Erkannt: ${identified}. Die Noten konnte ich nicht verifizieren. Was hat Ihnen am Duft gefallen?`,
    `That’s ${identified}. I couldn’t verify its notes. What did you like about the fragrance?`),{stage:'consult',limit,step:0});

   const questionText=visualText(l,
    `Беру за ориентир ${identified}. Что вам в нём нравилось? Можно назвать ноту или сказать, чего в новом аромате хочется меньше.`,
    `Als Ausgangspunkt nehme ich ${identified}. Was hat Ihnen daran gefallen, und was möchten Sie beim nächsten Duft weniger?`,
    `I’ll use ${identified} as the reference. What did you like about it, or what would you like less of in the next fragrance?`);
   const choices=l==='en'?['Show similar fragrances','Try a different direction']:[optionSame,optionDifferent];
   // A previous exclusion already tells us something concrete about their
   // taste; otherwise ask one useful question, with a shortcut to suggestions.
   if(!excluded)return {...flowReply(questionText,
     {stage:'direction',key:ref.key,limit,bottleLanguage:l,preferenceAsked:true},choices),replyPrompt:true};
   return referenceResults(ref);

  }
 }
 if(noBottle&&ctx?.stage==='reference-bottle'){
  const l=ctx.bottleLanguage??lang;
  return flowReply(visualText(l,
   'Не будем угадывать. Помните часть названия, форму флакона или слово с этикетки? Если марка была другая, назовите её.',
   'Wir müssen nicht raten. Erinnern Sie sich an einen Teil des Namens, die Flakonform oder ein Wort auf dem Etikett? Falls es eine andere Marke war, nennen Sie sie gern.',
   'Let’s not guess. Do you remember part of the name, the bottle shape, or a word on the label? You can also correct the brand.'),
   {stage:'recent',limit,bottleBrand:ctx.bottleBrand,bottleLanguage:l,retried:true});
 }
 // This is a consultation reference, never an availability answer or product.
 const shopRequest=shoppingIntent.test(spoken)||detailsIntent.test(spoken)||catalogIntent.test(spoken)
  ||/^(?:do you have|is .* available|can i buy|how much|what are the notes)/u.test(spoken);
 const mayUseBottle=!shopRequest&&!priceRequest.test(spoken)&&(!ctx||
  ['audience','pref','recent','clarify','reference-catalog','reference-bottle','consult','direction'].includes(ctx.stage));
 if(mayUseBottle){
  const found=bottleLookup(question,lang,ctx?.bottleBrand);
  if(found){
   const {brand,language:l,options}=found;
   if(options.length)return {...flowReply(visualText(l,
    `Узнаёте свой флакон ${brand}? Это варианты для опознания, не товары нашего магазина.`,
    `Welche Flasche von ${brand} erkennen Sie wieder? Diese Auswahl dient nur zur Orientierung und ist kein Shop-Angebot.`,
    `Which ${brand} bottle looks familiar? These are references, not shop listings.`),
    {stage:'reference-bottle',limit,bottleBrand:brand,bottleLanguage:l,variantKeys:options.map(item=>item.key)}),
    replyPrompt:false,bottleOptions:options,bottleLanguage:l};
   return flowReply(visualText(l,
    `Запомнил: ${brand}. У меня пока нет проверенного изображения для этого цвета. Помните форму или ещё слово с флакона?`,
    `Ich habe mir ${brand} gemerkt. Für diese Farbe habe ich noch kein geprüftes Bild. Erinnern Sie sich an die Form oder ein Wort auf dem Flakon?`,
    `I’ve noted ${brand}. I don’t have a verified visual reference for that color yet. Do you remember the shape or another word on the bottle?`),
    {stage:'recent',limit,bottleBrand:brand,bottleLanguage:l,retried:true});
  }
  const brand=bottleBrand(question);
  if(brand&&!bottleColor(question)&&['pref','recent','reference-bottle'].includes(ctx?.stage??'')&&
   !profile.some(ref=>ref.terms.some(term=>term.length>=4&&contains(norm(question),term)))&&
   !referenceMatches(referenceWords(question)).confident&&!explicitStyle.test(spoken)){
   const l=bottleLanguage(spoken,lang);
   return flowReply(visualText(l,`Запомнил: ${brand}. Какого цвета или формы был флакон?`,
    `Ich habe mir ${brand} gemerkt. Welche Farbe oder Form hatte der Flakon?`,
    `I’ve noted ${brand}. What color or shape was the bottle?`),
    {stage:'recent',limit,bottleBrand:brand,bottleLanguage:l});
  }
 }

 const picked=question.match(/^@catalog-item:(\d{1,10})$/u)?.[1];
 if(picked&&ctx?.stage==='reference-catalog'&&ctx.fragment){
  const found=referenceMatches(ctx.fragment).options.find(r=>r.id===Number(picked));
  const ref=found&&profile.find(r=>r.key==='p'+found.id);
  if(ref)return askDirection(ref);
 }
 if(picked){
  if(ctx?.optionIds?.includes(Number(picked))){
   const card=recommend(question,lang,data,limit?'@catalog-name:'+limit:undefined);
   return card.cards?.length?{...card,followup:marker+JSON.stringify({...ctx,limit,selectedId:Number(picked)})}:card;
  }
  return run();
 }
 if(refinement.test(fold(question))||question==='@consultation:refine')return askRefine();
 if(ctx?.selectedId&&barePrice.test(q)){
  const card=recommend('@catalog-item:'+ctx.selectedId,lang,data,'@catalog-name:'+[limit,question].filter(Boolean).join(' '));
  if(card.cards?.length)return {...card,followup:marker+JSON.stringify({...ctx,limit})};
 }
 if(priceRequest.test(q)){
  const directPrice=run();
  if(directPrice.cards?.some(c=>c.detail)||directPrice.catalogOptions?.length)return directPrice;
 }
 const clues=directionCluesFromText(question);
 const muskPhrase=muskRequest.test(spoken)||(catalogIntent.test(spoken)&&muskRequest.test(fold(trimIntent(question))));
 if((!ctx||['pref','pick','recent'].includes(ctx.stage))&&muskPhrase)
  return askConsult(0,t('Мускус хочется чистый и лёгкий, или ближе тёплый и обволакивающий?','Wie soll der Moschus wirken: eher sauber und leicht oder warm und weich?'),t('Мускус','Moschus'));
 const directTarget=detailsIntent.test(spoken)||/^(?:ноты|состав|детали|описание|noten|duftnoten|details|duftpyramide)$/u.test(spoken)?'details'
  :catalogIntent.test(spoken)||/^(?:наличие|каталог|в наличии|bestand|verfugbarkeit|katalog)$/u.test(spoken)?'catalog':undefined;
 if(directTarget){
  // Exact and fuzzy matching already report useful cards or hard stock limits.
  // Keep the original raw text (including €, decimals and explicit constraints).
  const direct=run(question);
  if(direct.cards?.length||direct.catalogOptions?.length||(!missingName(direct)&&direct.replyPrompt))return direct;
  const name=spoken.replace(detailsIntent,'').replace(catalogIntent,'').trim();
  if(!name||intentOnly.test(name)||filler.test(name))return nameQuestion(directTarget,ctx?.stage==='name'?ctx.fragment:undefined,ctx?.stage==='name'?(ctx.step===1?2:1):0);
  if(missingName(direct))return nameLookup(directTarget,question,ctx?.stage==='name'?ctx.fragment:undefined,ctx?.step===1?1:0);
 }
 if(shoppingIntent.test(q))return run();
 const shopConsult=ctx?.stage==='consult';
 if(ctx?.stage==='musk-approx'&&!newTopic.test(q)){
  if(/^(?:да|подойдет|можно|давай(?:те)?|да покажи(?:те)?|подойдет легкий|покажи(?:те)? варианты|ja|gerne|passt|ja gerne|bitte zeigen)$/u.test(spoken)){
   const result=consultResult(t('Мускус','Moschus'),t('Мускус','Moschus'));
   return result.cards?.length?{...result,text:t('Вот варианты мускусного направления. Белый мускус в их карточках не подтверждён.','Hier sind Düfte mit Moschuscharakter. Weißer Moschus ist in ihren Duftkarten nicht bestätigt.')}:result;
  }
  if(/^(?:нет|не подходит|только белый|nein|nur weiss(?:er)? moschus)$/u.test(spoken))
   return askConsult(1,t('Остаёмся в поиске именно белого мускуса. Есть другая любимая нота, по которой можно искать, или лучше остановиться?','Dann bleiben wir bei ausdrücklich weißem Moschus. Gibt es eine andere Lieblingsnote für die Suche, oder möchten Sie hier aufhören?'),'');
 }
 if(ctx&&['recent','clarify','reference-catalog'].includes(ctx.stage)&&(unsure.test(spoken)||noRecall.test(spoken))&&!clues.length&&!positiveTerms(spoken)){
  return askConsult(scentOccasion(spoken)?2:0);
 }
 if(shopConsult&&!newTopic.test(q)){
  const requested=positiveTerms(question);
  const known=positiveTerms([ctx.screen,excluded].filter(Boolean).join(' '));
  const combine=(known&&requested&&!contains(known,requested)?known+' '+requested:requested||known).trim().slice(-110);
  const quit=/^(?:без разницы|неважно|все равно|любые|egal|beliebig|keine pr[aä]ferenz)$/u.test(spoken);
  if(broaden.test(spoken)||(quit&&ctx.step===2&&!combine))return varied();
  if(known&&/мускус|moschus/u.test(known)&&whiteMusk.test(spoken)){
   const requestedWhite=t('белый мускус','weißer Moschus');
   const labelled=data.filter(item=>item.notes.some(note=>whiteMusk.test(fold(note[lang]||note.ru))));
   const exact=consultResult(requestedWhite,requestedWhite,labelled);
   if(exact.cards?.length)return exact;
   return flowReply(t('По этим условиям не нашёл аромат, где явно указан белый мускус. Подойдут варианты мускусного направления без этой точной ноты в описании?','Unter diesen Bedingungen finde ich keinen Duft mit ausdrücklich weißem Moschus. Wären Düfte mit Moschuscharakter ohne diese genaue Angabe eine Option?'),
    {...consultState({screen:known}),stage:'musk-approx'});
  }
  if(known&&/мускус|moschus/u.test(known)&&/(?:чист|тепл|мягк|обволак|бель[ея]|тепл|sauber|warm|weich|wasche)/u.test(spoken))
   return consultResult([combine,question].join(' '),combine);
  if(combine&&(requested||excluded||limit!==ctx.limit||scentIntensity(spoken)||scentOccasion(spoken)||quit||(unsure.test(spoken)&&ctx.step!==undefined)))
   return consultResult([combine,question].join(' '),combine);
  if(scentOccasion(spoken))return askConsult(2);
  if(scentIntensity(spoken))return askConsult(2,t('Понял. Если назовёте одну ноту, подберу точнее. Или скажите «покажи разные», чтобы сравнить три направления.','Verstanden. Mit einer Note kann ich genauer suchen. Oder sag „zeig verschiedene“, um drei Richtungen zu vergleichen.'));
  if(clues.length)return styleResults(clues);
  if(ctx.step===2)return askConsult(2,t('Можно выбрать одну знакомую ноту или попросить показать несколько разных вариантов.','Nennen Sie eine vertraute Duftnote oder lassen Sie sich einige verschiedene Vorschläge zeigen.'));
  return askConsult(ctx.step===1?2:1);
 }

 if(ctx?.stage==='name'&&ctx.target&&!start.test(q)&&!newTopic.test(q)){
  if((unsure.test(spoken)||filler.test(spoken))&&ctx.step===1)return nameQuestion(ctx.target,ctx.fragment,2);
  if(!clues.length||!perfumeSignal.test(spoken))return nameLookup(ctx.target,question,ctx.fragment,ctx.step===1?1:0);
 }
 const orderWord=/^(?:заказ|по заказу|bestellung|zur bestellung)$/u.test(spoken);
 const orderStatus=/^(?:статус|проверить статус|status|status prufen)$/u.test(spoken);
 if(ctx?.stage==='order'&&!start.test(q)&&!clues.length){
  if(orderStatus||orderWord||filler.test(spoken)||unsure.test(spoken))return {
   text:t('Если речь о статусе, его можно посмотреть в личном кабинете в разделе «Мои заказы». Номер заказа и email в чат вводить не нужно.','Falls es um den Status geht, findest du ihn unter „Meine Bestellungen“ in deinem Konto. Gib hier keine Bestellnummer oder E-Mail ein.'),link:'profile',
  };
 }
 if((ctx?.stage==='intent'&&orderWord)||(!ctx&&orderWord))return flowReply(
  t('Что нужно узнать о заказе: статус, оплату или условия возврата?','Geht es um den Status, die Zahlung oder die Rückgabe?'),
  {stage:'order',limit});
 if(ctx?.stage==='intent'){
  if(/^(?:подбор|подобрать|выбрать|подарок|duft finden|duftwahl|beratung|geschenk)$/u.test(spoken)||preferenceSignal.test(spoken))return intro();
  if(!start.test(q)&&!newTopic.test(q)){
   const specified=run();
   if(specified.cards?.some(c=>c.matches.length>0||c.pyramid?.length)||specified.catalogOptions?.length)return specified;
   if(clues.length)return styleResults(clues);
   return ctx.step===2?intro():askGoal(ctx.step===1?2:1);
  }
 }

 const bareDirection=/^(?:вроде |скорее |eher |etwas )?(?:кожан[а-я]*|кожа|замш[а-я]*|древесн[а-я]*|цветоч[а-я]*|ledrig[\p{L}]*|wildleder|holzig[\p{L}]*|blumig[\p{L}]*|zitrisch[\p{L}]*)$/u.test(q);
 const pastReference=clues.length&&(memoryClue.test(q)||bareDirection||['recent','clarify','pref','pick','contrast'].includes(ctx?.stage??''));
 if(pastReference&&!matchReference().length){
  const familiar=(memoryClue.test(q)||['recent','clarify'].includes(ctx?.stage??''))?t('Название не обязательно. ','Der Name ist nicht nötig. '):'';
  const leather=clues.length===1&&clues[0]==='leather';
  if(leather&&ctx?.stage==='styles'&&ctx.directions?.length===1&&ctx.directions[0]==='leather'&&limit===ctx.limit){
   const answer=styleResults(clues,ctx.screen);
   if(answer.cards?.length){
    const detail=!/\d+ ml/u.test(limit)
     ?t('Понял, ищем кожаные. Какой объём хотите попробовать?','Verstanden, wir suchen ledrige Düfte. Welche Größe möchten Sie probieren?')
     :!/(?:^| )bis /u.test(limit)
      ?t('Понял, ищем кожаные. Какой бюджет вам удобен?','Verstanden, wir suchen ledrige Düfte. Welches Budget passt für Sie?')
      :t('Понял, ищем кожаные. Можно уточнить любимую ноту, например замшу, или продолжить с этими вариантами.','Verstanden, wir suchen ledrige Düfte. Sie können etwa Wildleder als Vorliebe nennen oder mit diesen Vorschlägen weitermachen.');
    return {...answer,text:detail,replyPrompt:detail.endsWith('?')};
   }
  }
  const answer=styleResults(clues);
  return {...answer,text:familiar+(leather?t('Кожаный характер уже хороший ориентир. ','Ledrig ist bereits ein guter Hinweis. '):'')+answer.text};
 }
 if((start.test(q)||ctx?.stage==='recent')&&!clues.length&&!matchReference().length&&
   (excluded||limit!==(ctx?.limit??''))&&
   !explicitStyle.test(q.replace(/(?:^| )(?:без|ohne|не люблю|не хочу) (?:нот[уаы]? |note[ns]? )?[^ ]+/gu,' '))){
  if(start.test(q))return intro();
  return askRecent(t('Условия подбора учту. Если не помните название, просто опишите, чем пах аромат.','Ich berücksichtige Ihre Wünsche. Wenn Sie den Namen nicht wissen, beschreiben Sie einfach den Duft.'),ctx?.retried);
 }
 if(ctx?.stage==='gourmand'&&ctx.directions&&!start.test(q)){
  const explanation=gourmandExplanation(question,lang);
  if(explanation)return askGourmand(ctx.directions,ctx.screen,explanation+' '+t('Что вам ближе?','Was gefällt Ihnen eher?'));
  if(q===fold(skipFlavor)||unsure.test(q))return styleResults(ctx.directions,ctx.screen);
  const variants=selected?.every(isGourmandProfile)?selected:question.startsWith(directionMarker)?[]:gourmandProfilesFromText(question);
  if(variants.length){
   const dirs=replaceFlavor(ctx.directions,variants);
   const accent=readGourmandAccent(question);
   const flavor=selected?'':flavorText(question);
   return accent?styleResults(dirs,ctx.screen,accent==='any'?undefined:accent,flavor):askAccent(dirs,ctx.screen,flavor);
  }
  if(ctx.retried)return styleResults(ctx.directions,ctx.screen);
  return askGourmand(ctx.directions,question.startsWith(directionMarker)?ctx.screen:screen(question),
   t('Выберите десертное направление или назовите любимую ноту, например кофе. Можно и пропустить уточнение.','Wählen Sie eine Dessertrichtung oder nennen Sie eine Lieblingsnote, etwa Kaffee. Sie können die Frage auch überspringen.'),true);
 }
 if(ctx?.stage==='gourmand-accent'&&ctx.directions&&!start.test(q)){
  const accent=readGourmandAccent(question);
  const variants=gourmandProfilesFromText(question);
  if(variants.length&&!/^древесно прян|^holzig wurzig/u.test(q))return styleResults(replaceFlavor(ctx.directions,variants),ctx.screen,accent==='any'?undefined:accent,flavorText(question));
  const steady=accent||unsure.test(q)||excluded!==(ctx.exclusions??'');
  const filter=steady?ctx.screen:screen(question);
  if(steady||limit!==ctx.limit)return styleResults(ctx.directions,filter,accent==='any'?undefined:accent);
  if(ctx.retried)return styleResults(ctx.directions,ctx.screen);
  return askAccent(ctx.directions,ctx.screen,ctx.flavor,true);
 }
 if(question.startsWith(directionMarker)){
  if(!selected||!ctx||!['pref','pick','contrast'].includes(ctx.stage)||selected.some(isGourmandProfile))return askStyle('pick');
  return selected.includes('gourmand')&&getGourmandPicker(audienceCatalog,lang).all.length?askGourmand(selected):styleResults(selected);
 }
 if(ctx?.stage==='styles'&&ctx.directions&&!start.test(q)){
  const accent=readGourmandAccent(question);
  const allowedAgain=(excluded!==(ctx.exclusions??''))&&/(?: можно| подходит| не против| ist okay| geht auch| ist in ordnung| ist auch ok)/u.test(q);
  if(allowedAgain)return styleResults(ctx.directions,ctx.screen,ctx.accent);
  const variants=ctx.directions.some(isGourmandProfile)?gourmandProfilesFromText(question):[];
  if(variants.length&&!/^древесно прян|^holzig wurzig/u.test(q))return styleResults(replaceFlavor(ctx.directions,variants),ctx.screen,accent==='any'?undefined:accent??ctx.accent,flavorText(question));
  return styleResults(ctx.directions,accent?ctx.screen:screen(question),accent==='any'?undefined:accent??ctx.accent);
 }
 if(/(?:^| )(?:гурманск[а-я]*|gourmand(?:ig)?)(?: |$)/u.test(q)
  &&getGourmandPicker(audienceCatalog,lang).all.length){
  const variants=gourmandProfilesFromText(question);
  const explanation=gourmandExplanation(question,lang);
  if(explanation)return askGourmand(['gourmand'],undefined,explanation+' '+t('Что вам ближе?','Was gefällt Ihnen eher?'));
  if(!variants.length)return askGourmand(['gourmand']);
  const accent=readGourmandAccent(question);
  return accent?styleResults(variants,'',accent==='any'?undefined:accent,flavorText(question)):askAccent(variants,'',flavorText(question));
 }

 if(ctx?.stage==='direction') {
  const ref=profile.find(r=>r.key===ctx.key);
  if(contrast.test(q))return askStyle('contrast',t('Давайте попробуем другое направление. Что вам ближе? Можно выбрать несколько вариантов.','Probieren wir eine andere Richtung. Sie können mehrere Richtungen auswählen.'));
  const told=positiveTerms(question);
  const preference=(told&&(perfumeSignal.test(q)||!start.test(q)))?told:ctx.screen??'';
  const directed=clues.length&&excluded===(ctx.exclusions??'')?clues:ctx.directions;
  if(ref&&(told||clues.length||similar.test(q)||/^(?:да|ja|gern|gerne|yes|sure|неважно|egal)$/u.test(q)||
    excluded!==(ctx.exclusions??'')||limit!==ctx.limit||unsure.test(q)))
   return referenceResults(ref,preference,directed);
  if(ref&&ctx.preferenceAsked&&!shopRequest&&!newTopic.test(q)&&!bottleBrand(q)){
   if(ctx.step===1)return referenceResults(ref,preference,directed);
   const l=ctx.bottleLanguage??lang;
   return {...flowReply(visualText(l,
    'Понял. Если точную ноту не вспомнить, достаточно сказать, что хотелось бы сохранить или изменить. Можно сразу посмотреть похожие.',
    'Wenn Ihnen keine genaue Note einfällt, sagen Sie einfach, was ähnlich bleiben oder sich ändern soll. Sie können auch ähnliche Düfte ansehen.',
    'If you can’t name a note, tell me what should stay similar or change. You can also see similar fragrances now.'),
    {...ctx,limit,step:1},l==='en'?['Show similar fragrances','Try a different direction']:[optionSame,optionDifferent]),replyPrompt:true};
  }
 }
 if(ctx?.stage==='clarify') {
  const options=profile.filter(r=>ctx.variantKeys?.includes(r.key));
  const selected=options.find(r=>r.variant===variant(question)||norm(r.variant||r.name)===norm(question));
  if(selected)return askDirection(selected);
  if(unsure.test(q))return askStyle('pick',t('Без точной версии легко перепутать ноты. Давайте вместо этого выберем направление, которое вам ближе.','Ohne genaue Variante können sich die Noten unterscheiden. Wählen wir stattdessen eine Richtung, die Ihnen gefällt.'));
 }
 if(ctx?.stage==='reference-catalog'){
  const fragment=referenceWords(question).slice(0,90);
  const hits=referenceMatches(fragment);
  const exact=hits.confident&&profile.find(r=>r.key==='p'+hits.options[0]?.id);
  if(exact)return askDirection(exact);
  if(unsure.test(q))return askStyle('pick');
  if(hits.options.length>1)return askCatalogReference(fragment,hits.options);
  return askRecent(t('Можно назвать ещё одно слово с флакона или сказать, чем пах аромат.','Sie können ein weiteres Wort vom Flakon nennen oder beschreiben, wie der Duft riecht.'),true);
 }
 if(ctx?.stage==='recent'||ctx?.stage==='clarify'||(ctx?.stage==='pref'&&!start.test(q))||wears.test(q)||similar.test(q)) {
  if(unsure.test(q))return ctx?.stage==='pref'?askRecent():askStyle('pick');
  const reference=matchReference();
  if(reference.length)return presentReference(reference);
  const fragment=referenceWords(question).slice(0,90);
  if(!start.test(q)&&!explicitStyle.test(q)&&!filler.test(fragment)){
   const hits=referenceMatches(fragment);
   const type=variant(question);
   const options=hits.options.filter(item=>!type||profile.some(r=>r.key==='p'+item.id&&r.variant===type));
   const exact=hits.confident&&options[0]?.id===hits.options[0]?.id&&profile.find(r=>r.key==='p'+options[0].id);
   if(exact)return askDirection(exact);
   if(options.length>1)return askCatalogReference(fragment,options);
  }
  if(ctx?.stage==='recent'||ctx?.stage==='clarify'||wears.test(q)) {
   if(!explicitStyle.test(q)){
    if(ctx?.retried)return askStyle('pick',t('Оставим название. Начнём с того, что нравится вам сейчас: выберите направление или назовите одну ноту.','Den Namen lassen wir offen. Wählen Sie eine Richtung, die Ihnen gefällt, oder nennen Sie eine Lieblingsnote.'));
    return askRecent(t('Не удалось надёжно определить этот аромат. Если помните бренд, подскажите. Но достаточно и одной детали: может быть, он пах кожей, цветами или деревом?','Diesen Duft kann ich nicht sicher zuordnen. Falls Sie die Marke kennen, nennen Sie sie. Ansonsten genügt eine Erinnerung: roch er eher nach Leder, Blüten oder Holz?'),true);
   }
  }
 }
 if(ctx?.stage==='pref'&&unsure.test(q))return askRecent();
 if(ctx||start.test(q)||wears.test(q)) {
  if(explicitStyle.test(q)||(!unsure.test(q)&&!start.test(q))) {
   const result=style();
   if(result.cards?.length&&(explicitStyle.test(q)||result.cards.some(c=>c.matches.length>0)))return result;
   if(explicitStyle.test(q)&&!result.support&&!result.cards?.length)return askStyle('pick',result.text);
  }
  if(ctx?.stage==='pick'||ctx?.stage==='contrast')return askStyle('pick',t('Можем начать с небольшого пробника. Какое направление выбрать?','Wir können mit einer kleinen Probe beginnen. Welche Duftrichtung passt?'));
  if(ctx?.stage==='pref'&&!start.test(q))return askRecent();
  return intro();
 }
 if(!clues.length&&preferenceSignal.test(spoken)&&!explicitStyle.test(spoken))return intro();
 const answer=run();
 if(answer.cards?.length||answer.catalogOptions?.length||answer.replyPrompt||!answer.support)return answer;
 if(preferenceSignal.test(spoken)||(perfumeSignal.test(spoken)&&/(?:хочу|ищу|посовет|помог|suche|mochte|empfehl|hilf)/u.test(spoken)))return intro();
 if(filler.test(spoken)||unsure.test(spoken)||spoken.split(' ').length<=7||perfumeSignal.test(spoken))return askGoal();
 return answer;
}
