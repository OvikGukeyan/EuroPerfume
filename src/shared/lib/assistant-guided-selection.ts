import {directionCluesFromText,directionMarker,getDirectionPicker,getGourmandPicker,gourmandExplanation,gourmandProfilesFromText,isGourmandProfile,parseDirectionSelection,readGourmandAccent,validDirectionIds,type GourmandAccent} from './assistant-directions';
import {aliases,contains,fold,norm,recommend,rememberScentExclusions,requiresConfirmedStock,scentAliases,type Answer,type Fragrance,type Label,type Language} from './store-assistant';
import {externalReferences} from './assistant-fragrance-references';

type Ref={name:string; notes:Label[]; families:Label[]; ids:number[]; source?:string; key:string; variant:string};
type Stage='pref'|'recent'|'direction'|'contrast'|'clarify'|'pick'|'styles'|'gourmand'|'gourmand-accent';
type Context={stage:Stage; limit:string; key?:string; variantKeys?:string[]; directions?:string[]; screen?:string; flavor?:string; accent?:GourmandAccent; exclusions?:string; retried?:boolean};
const marker='@duft:';
const invalid=(x:unknown)=>typeof x!=='string'||x.length>70;
function decode(value?:string):Context|undefined {
 if(!value?.startsWith(marker))return;
 try {
  const x=JSON.parse(value.slice(marker.length));
  if(['pref','recent','direction','contrast','clarify','pick','styles','gourmand','gourmand-accent'].includes(x?.stage) &&
   !invalid(x.limit) && (x.exclusions===undefined||(typeof x.exclusions==='string'&&x.exclusions.length<=90)) &&
   (x.retried===undefined||typeof x.retried==='boolean') && (x.accent===undefined||['sweet','wood-spice','less-sweet'].includes(x.accent)) && (x.directions===undefined||validDirectionIds(x.directions)) &&
   (x.flavor===undefined||(typeof x.flavor==='string'&&x.flavor.length<=110)) && (x.screen===undefined||(typeof x.screen==='string'&&x.screen.length<=120)) && (x.key===undefined||!invalid(x.key)) &&
   (x.variantKeys===undefined||(Array.isArray(x.variantKeys)&&x.variantKeys.length<=6&&x.variantKeys.every((k:unknown)=>!invalid(k))))) return x as Context;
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
function readLimit(previous:string,q:string){
 const s=previous+' '+q;
 const volume=[...s.matchAll(/(?:^|\s)(\d{1,3})\s*(?:мл|ml)(?![\p{L}\p{N}])/giu)].at(-1)?.[1];
 const budget=[...s.matchAll(/(?:до\s*|bis(?: zu)?\s*|не дороже\s*|unter\s*|\b)(\d{1,4}(?:[,.]\d{1,2})?)\s*(?:€|евро|eur\b|euro\b)/giu)].at(-1)?.[1];
 const bottle=[...fold(s).matchAll(/оригинальн\S* флакон|originalflakon|полноразмер\S*|отливант\S*|abfullung\S*/gu)].at(-1)?.[0];
 return [volume&&volume+' ml',budget&&'bis '+budget+' €',bottle,requiresConfirmedStock(s)&&'sofort lieferbar'].filter(Boolean).join(' ');
}
const unsure=/^(?:(?:я )?(?:пока не знаю|не знаю|не помню(?: название)?|не уверен[а]?|без понятия|затрудняюсь|нет предпочтений|нет любимого)(?: что (?:хочу|люблю))?|(?:ich )?weiss nicht(?: genau)?|weiss ich noch nicht|keine ahnung|name vergessen|ich weiss den namen nicht|ich erinnere mich nicht|keine vorlieben|weiss ich nicht|нет|nein|keins)$/u;
const start=/(?:хочу.{0,12}(?:аромат|духи|парфюм)|подбери(?:те)?.{0,12}(?:аромат|духи|парфюм)|помо(?:ги|гите).{0,30}(?:выбра|подобра)|не знаю.{0,22}(?:аромат|какой|что выбрать)|ищу.{0,10}(?:аромат|духи|парфюм)|(?:suche|mochte|will).{0,18}(?:duft|parfum)|(?:hilf|hilfe).{0,30}(?:duft|wahl))/u;
const similar=/(?:в том же|похож|в этом же|приближен|ahnlich|gleiche.{0,6}richt|derselben richt|ahnlichen richt|wie der|такой же)/u;
const contrast=/(?:друг(?:ой|ом|ое)|отличающ|совсем нов|anders|andere.{0,5}richt|etwas neues)/u;
const wears=/(?:пользу(?:юсь|юсь сейчас|юсь обычно|юсь парфюмом)|пользовался|пользовалась|нравится|люблю|любимый|trage|benutze|mein lieblingsduft|mag|люблю носить)/u;
const shoppingIntent=/^(?:есть(?: ли)? |у вас есть|gibt es|habt ihr|какие ноты|какой парфюмер|welche noten)/u;
const restart=/^(?:помогите подобрать аромат|помоги подобрать аромат|подобрать аромат|hilfe bei der duftwahl|duft finden)$/u;
const memoryClue=/(?:не помн|не вспомн|не знаю назван|забыл|вроде |пахл[а-я]* |нравил[а-я]*|name[ns]? .*nicht|weiss .*nicht|vergessen|erinnere .*nicht|roch nach|hat nach|mochte |gefiel|erinnert an)/u;
const explicitStyle=/(?:инжир|роза|тубероз|ванил|ирис|легк|свеж|сладк|цветоч|древесн|гурман|цитрус|цитрусов|без |feige|frisch|suss|blum|holzig|zitr|vanille|ohne )/u;

export function guideFragrance(question:string,lang:Language,data:Fragrance[],previous?:string):Answer {
 const q=fold(question), ctx=decode(previous), t=(ru:string,de:string)=>say(lang,ru,de);
 const limit=readLimit(ctx?.limit??'',question);
 const excluded=rememberScentExclusions(ctx?.exclusions??'',question,data,lang);
 const flowReply=(text:string,next:Context,choices?:string[],source?:string)=>reply(text,{...next,...excluded&&{exclusions:excluded}},choices,source);
 const run=(value=question)=>recommend(value,lang,data,ctx?undefined:previous);
 const profile=(ctx||start.test(q)||wears.test(q)||similar.test(q))?refs(data):[];
 const optionSame=t('В том же направлении','In derselben Richtung');
 const optionDifferent=t('В другом направлении','In eine andere Richtung');
 const openPicker=(stage:'pref'|'contrast'|'pick',msg:string)=>{
  const picker=getDirectionPicker(data,lang);
  const unknown=stage==='pref'?[t('Пока не знаю','Weiß ich noch nicht')]:[];
  return {...flowReply(msg,{stage,limit},[...picker.quick.map(d=>d.label),...unknown]),...(picker.all.length?{directionPicker:picker}:{})};
 };
 const intro=()=>openPicker('pref',t('Давайте подберём аромат. Что вам обычно нравится? Можно выбрать несколько направлений или описать их своими словами.','Finden wir einen Duft für Sie. Was mögen Sie? Sie können mehrere Duftrichtungen auswählen oder eigene Vorlieben beschreiben.'));
 const askStyle=(stage:'contrast'|'pick',msg?:string)=>openPicker(stage,msg??t('Какое направление хочется попробовать? Можно выбрать несколько или назвать любимую ноту.','Welche Richtung möchten Sie probieren? Sie können mehrere auswählen oder eine Lieblingsnote nennen.'));
 const askRecent=(msg?:string,retried=false)=>flowReply(msg??t('Тогда начнём с того, что вы уже знаете. Каким ароматом вы пользуетесь сейчас или пользовались раньше? Достаточно названия с флакона.','Dann fangen wir mit einem bekannten Duft an. Welchen Duft tragen Sie gerade oder haben Sie früher gerne getragen? Der Name auf dem Flakon genügt.'),{stage:'recent',limit,...retried&&{retried}});
 const askDirection=(ref:Ref)=> {
  const notes=ref.notes.slice(0,3).map(n=>n[lang]||n.ru).join(', ');
  const families=ref.families.slice(0,2).map(n=>n[lang]||n.ru).join(', ');
  const basis=notes||families;
  return flowReply(t(`Могу взять за ориентир этот профиль: ${basis}. Хотите аромат в том же направлении или попробовать что-то другое?`,`Dieses Duftprofil kann als Orientierung dienen: ${basis}. Möchten Sie etwas in derselben Richtung oder lieber etwas anderes?`),
   {stage:'direction',key:ref.key,limit},[optionSame,optionDifferent],ref.source);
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
  return recommend([excluded,limit,normalized].filter(Boolean).join(' '),lang,data);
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
 const askGourmand=(dirs:string[],filter='',message?:string):Answer=>{
  const picker=getGourmandPicker(data,lang);
  return {...flowReply(message??t('Какой гурманский аромат вам ближе? Например, ваниль и крем, кофе с шоколадом или что-то ореховое. Можно выбрать несколько или написать, какие ноты вам нравятся.','Welche Gourmand-Richtung mögen Sie: etwa Vanille und Creme, Kaffee und Schokolade oder etwas Nussiges? Wählen Sie gerne mehrere oder nennen Sie Ihre Lieblingsnoten.'),{stage:'gourmand',limit,directions:dirs,screen:filter},[skipFlavor]),...(picker.all.length?{directionPicker:picker}:{})};
 };
 const askAccent=(dirs:string[],filter='',flavor='')=>flowReply(t('А какой акцент хочется: более сладкий, как десерт, или с древесными и пряными нотами? Можно пропустить или сразу уточнить объём и бюджет.','Welchen Akzent möchten Sie: eher süß wie ein Dessert oder holzig-würzig? Sie können auch überspringen oder Größe und Budget angeben.'),{stage:'gourmand-accent',limit,directions:dirs,screen:filter,flavor},[t('Более сладкий','Eher süß'),t('Древесно-пряный акцент','Holzig-würzig'),t('Без разницы','Egal')]);
 const styleResults=(dirs:string[],filter='',accent?:GourmandAccent,flavor=ctx?.flavor??''):Answer=>{
  const answer=recommend([filter,flavor,excluded,limit].filter(Boolean).join(' '),lang,data,undefined,undefined,dirs,accent);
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
 if(restart.test(q))return intro();
 if(shoppingIntent.test(q)||/^@catalog-item:\d{1,10}$/u.test(question))return run();
 const clues=directionCluesFromText(question);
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
  return askGourmand(ctx.directions,question.startsWith(directionMarker)?ctx.screen:screen(question),
   t('Выберите десертное направление или назовите любимую ноту, например кофе. Можно и пропустить уточнение.','Wählen Sie eine Dessertrichtung oder nennen Sie eine Lieblingsnote, etwa Kaffee. Sie können die Frage auch überspringen.'));
 }
 if(ctx?.stage==='gourmand-accent'&&ctx.directions&&!start.test(q)){
  const accent=readGourmandAccent(question);
  const variants=gourmandProfilesFromText(question);
  if(variants.length&&!/^древесно прян|^holzig wurzig/u.test(q))return styleResults(replaceFlavor(ctx.directions,variants),ctx.screen,accent==='any'?undefined:accent,flavorText(question));
  const steady=accent||unsure.test(q)||excluded!==(ctx.exclusions??'');
  const filter=steady?ctx.screen:screen(question);
  if(steady||limit!==ctx.limit)return styleResults(ctx.directions,filter,accent==='any'?undefined:accent);
  return askAccent(ctx.directions,filter);
 }
 if(question.startsWith(directionMarker)){
  if(!selected||!ctx||!['pref','pick','contrast'].includes(ctx.stage)||selected.some(isGourmandProfile))return askStyle('pick');
  return selected.includes('gourmand')&&getGourmandPicker(data,lang).all.length?askGourmand(selected):styleResults(selected);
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
  &&getGourmandPicker(data,lang).all.length){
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
  if(ref&&(similar.test(q)||/^(?:да|ja|gern|gerne)$/u.test(q)||/(?:^| )(?:без|ohne) /u.test(q)||limit!==(ctx.limit??''))) {
   const screen=/(?:^| )(?:без|ohne) /u.test(q)?question:'';
   const result=recommend([excluded,limit,screen].filter(Boolean).join(' '),lang,data,undefined,{notes:ref.notes,families:ref.families,excludeIds:ref.ids});
   if(!result.cards?.length)return askStyle('pick',requiresConfirmedStock(limit)?result.text:t('Близких совпадений по этим условиям не нашлось. Можем сменить направление или попробовать другой объём и бюджет. Что предпочтёте?','Unter diesen Bedingungen finde ich nichts Ähnliches. Wir können die Duftrichtung, Größe oder das Budget ändern. Was möchten Sie versuchen?'));
   return {...result,text:t('Из нашего каталога я бы начал с этих вариантов. Под каждым указано, что совпадает с вашим ориентиром.','Ich würde diese Düfte aus unserem Sortiment zuerst probieren. Unter jedem sehen Sie, was mit Ihrem Referenzduft übereinstimmt.'),followup:marker+JSON.stringify({stage:'direction',key:ref.key,limit,...excluded&&{exclusions:excluded}})};
  }
  if(unsure.test(q))return askStyle('pick');
 }
 if(ctx?.stage==='clarify') {
  const options=profile.filter(r=>ctx.variantKeys?.includes(r.key));
  const selected=options.find(r=>r.variant===variant(question)||norm(r.variant||r.name)===norm(question));
  if(selected)return askDirection(selected);
  if(unsure.test(q))return askStyle('pick',t('Без точной версии легко перепутать ноты. Давайте вместо этого выберем направление, которое вам ближе.','Ohne genaue Variante können sich die Noten unterscheiden. Wählen wir stattdessen eine Richtung, die Ihnen gefällt.'));
 }
 if(ctx?.stage==='recent'||ctx?.stage==='clarify'||(ctx?.stage==='pref'&&!start.test(q))||wears.test(q)||similar.test(q)) {
  if(unsure.test(q))return ctx?.stage==='pref'?askRecent():askStyle('pick');
  const reference=matchReference();
  if(reference.length)return presentReference(reference);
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
 return run();
}
