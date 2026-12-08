'use client';
import Link from 'next/link';
import Image from 'next/image';
import {useSession} from 'next-auth/react';
import {AuthModal} from '@/src/shared/components/shared/modals/auth-modal';
import {useLocale} from 'next-intl';
import {assistantCartSelection,assistantLauncherLabel} from '@/src/shared/lib/assistant-cart';
import {AssistantCartFormats} from './assistant-cart-formats';
import {AssistantDirections} from './directions';
import {isDictationPanelStatus,useDictation,type DictationStatus} from './use-dictation';
import {DictationPanel} from './dictation-panel';
import {AssistantPhotoLookup} from './assistant-photo-lookup';
import {FormEvent,type KeyboardEvent,useEffect,useId,useRef,useState} from 'react';
import {flushSync} from 'react-dom';
import {keepChatElementVisible,lockChatBackground,mobileChatMedia,positionChatAboveKeyboard,scrollTopForPhotoPicker} from './chat-viewport';
import {ArrowUp,ArrowUpRight,Camera,Check,ChevronLeft,ChevronRight,ChevronsDown,Clock3,History,Maximize2,MessageCircle,Mic,Minimize2,Minus,Package,Search,Sparkles,SquarePen,ThumbsDown,ThumbsUp,Truck,UsersRound,X} from 'lucide-react';
import {findCatalogNames,type CatalogName} from '@/src/shared/lib/assistant-name-search';
import {fragranceNoteBackground,fragranceNoteVisual} from '@/src/shared/lib/fragrance-note-visual';
import {bottlePackshot} from '@/src/shared/lib/assistant-bottle-photos';
import type {Answer,Card,Language} from '@/src/shared/lib/store-assistant';
import {prefersSystemDictation} from './dictation-engine';
import {assistantMessageLimit,assistantQuestionLimit} from '@/src/shared/lib/assistant-input-limits';
import {archiveConversation,fixtureEmail,guidedQuestion,previewTracking,type Conversation,type Entry,type Mode,type TrackResult} from '@/src/shared/lib/assistant-conversation';

// The latest bubble can be taller than a phone’s message area. Anchor
// the beginning of the photo picker rather than clipping bottle caps above
// the viewport by scrolling all the way to the feedback buttons.
function scrollChatToLatest(log:HTMLDivElement) {
  const visual=log.querySelector<HTMLElement>('[data-ep-active-bottle-strip]');
  if(visual?.getBoundingClientRect().height){
    const picker=visual.closest<HTMLElement>('.ep-bottle-reference')??visual;
    log.scrollTop=scrollTopForPhotoPicker(log.scrollTop,log.scrollHeight,log.clientHeight,
      log.getBoundingClientRect().top,picker.getBoundingClientRect().top);
    return;
  }
  log.scrollTop=log.scrollHeight;
}

const store='https://euro-perfume-inky.vercel.app';
const demoKey='europ-assistant-preview-v2';
const reviewKey='europ-assistant-review-v1';
const accountHistory='/api/store-assistant/history';
const accountHeader='X-Europerfume-History-Account';
type Access='choose'|'guest'|'account';
type AccountHistory={history:Conversation[];account:string};

type ReviewItem={question:string;answer:string;reason:string;date:number};
function saveReview(question:string,answer:string,reason:string){
  // Owner-only synthetic preview; never send raw chat messages to third parties.
  if(!question || /@|\d{5,}|https?:|(?:адрес|adresse|телефон|telefon|email|e-mail)/iu.test(question))return;
  try {
    const old:ReviewItem[]=JSON.parse(localStorage.getItem(reviewKey)??'[]');
    const fresh={question:question.slice(0,350),answer:answer.slice(0,500),reason,date:Date.now()};
    localStorage.setItem(reviewKey,JSON.stringify([fresh,...old.filter(x=>x.question!==fresh.question||x.reason!==reason)].slice(0,200)));
  }catch{/* local storage may be unavailable */}
}
const concentrations:Record<string,string>={EXTRAIT:'Extrait de Parfum',PERFUME:'Parfum',EAU_DE_PARFUM:'Eau de Parfum',EAU_DE_TOILETTE:'Eau de Toilette',EAU_DE_COLOGNE:'Eau de Cologne',ELIXIR:'Elixir'};
const catalogDetail=(item:CatalogName)=>[item.brand,item.concentration&&(concentrations[item.concentration]??item.concentration)].filter(Boolean).join(' · ');
function useNameSuggestions(value:string,names:CatalogName[],enabled:boolean,onSelect:(item:CatalogName)=>void){
  const id=useId();
  const [focused,setFocused]=useState(false);
  const [closed,setClosed]=useState(false);
  const [index,setIndex]=useState(-1);
  const listRef=useRef<HTMLUListElement>(null);
  const text=value.trim();
  const options=focused&&enabled&&!closed&&text.length<=65&&/^[\p{L}\p{M}\p{N} .’'&+\-]+$/u.test(text)&&
    (text.match(/\p{L}/gu)?.length??0)>=2&&text.split(/\s+/u).length<=5
    ?findCatalogNames(text,names,{typeahead:true,max:5}):[];
  const active=index>=0&&index<options.length?index:-1;
  const dismiss=()=>{setClosed(true);setIndex(-1);};
  const select=(item:CatalogName)=>{dismiss();onSelect(item);};
  useEffect(()=>{
    if(active<0)return;
    const node=listRef.current?.children.item(active);
    if(node instanceof HTMLElement&&listRef.current)keepChatElementVisible(listRef.current,node);
  },[active]);
  const handleKey=(event:KeyboardEvent<HTMLInputElement>)=>{
    if(event.nativeEvent.isComposing||!options.length)return false;
    if(event.key==='ArrowDown'||event.key==='ArrowUp'){
      event.preventDefault();
      const last=options.length-1;
      setIndex(event.key==='ArrowDown'?(active>=last?0:active+1):(active<=0?last:active-1));
    }else if(event.key==='Enter'&&active>=0){
      event.preventDefault();select(options[active]);
    }else if(event.key==='Escape'){
      event.preventDefault();dismiss();
    }else return false;
    return true;
  };
  return {id,listRef,options,active,select,handleKey,
    input:{
      role:'combobox','aria-autocomplete':'list' as const,'aria-expanded':Boolean(options.length),
      'aria-controls':options.length?id:undefined,'aria-activedescendant':active>=0?`${id}-${active}`:undefined,
      autoComplete:'off',onFocus:()=>{setFocused(true);setClosed(false);setIndex(-1);},
      onBlur:()=>{setFocused(false);setIndex(-1);},
    },
    changed:()=>{setClosed(false);setIndex(-1);},
  };
}
function NameOptions({suggestions,label}:{suggestions:ReturnType<typeof useNameSuggestions>;label:string}){
  if(!suggestions.options.length)return null;
  return <ul ref={suggestions.listRef} id={suggestions.id} className="ep-name-options" role="listbox" aria-label={label}>
    {suggestions.options.map((item,i)=><li key={item.id} id={`${suggestions.id}-${i}`} role="option" aria-selected={i===suggestions.active}
      onMouseDown={event=>event.preventDefault()} onClick={()=>suggestions.select(item)}>
      <strong>{item.name}</strong><small>{catalogDetail(item)}</small>
    </li>)}
  </ul>;
}
const dictationMessages:Partial<Record<DictationStatus,[string,string]>>={
  unsupported:['Здесь голосовой ввод недоступен. Попробуйте микрофон на клавиатуре телефона.','Hier wird die Spracheingabe nicht unterstützt. Nutze das Mikrofon deiner Smartphone-Tastatur.'],
  permission:['Нет доступа к микрофону. Разрешите его в браузере или воспользуйтесь диктовкой на клавиатуре.','Kein Zugriff auf das Mikrofon. Erlaube ihn im Browser oder nutze die Diktierfunktion der Tastatur.'],
  'no-speech':['Не расслышал. Можно попробовать ещё раз или использовать микрофон на клавиатуре.','Ich habe nichts verstanden. Versuch es erneut oder nutze das Mikrofon deiner Tastatur.'],
  unavailable:['Не получилось распознать речь. Попробуйте ещё раз или воспользуйтесь микрофоном на клавиатуре.','Die Sprache konnte nicht erkannt werden. Versuch es erneut oder nutze das Mikrofon deiner Tastatur.'],
};
function DictationButton({label,onClick,keepFocus=false}:{label:string;onClick:()=>void;keepFocus?:boolean}){
  return <button className="ep-dictation-button" type="button" aria-label={label} title={label} onMouseDown={event=>{if(keepFocus)event.preventDefault();}} onClick={onClick}>
    <Mic size={17} aria-hidden="true"/>
  </button>;
}
function CatalogChoices({options,language,onSelect,disabled,label}:{options:CatalogName[];language:Language;onSelect:(item:CatalogName)=>void;disabled:boolean;label:string}){
  const [limit,setLimit]=useState(7);
  const more=options.length-limit;
  return <div className="ep-catalog-options" role="group" aria-label={label}>
    {options.slice(0,limit).map(item=><button type="button" key={item.id} onClick={()=>onSelect(item)} disabled={disabled}>
      <strong>{item.name}</strong><small>{catalogDetail(item)}</small>{item.match&&<small className="ep-catalog-match">{language==='ru'?'Совпало':'Passt zu'}: {item.match}</small>}
    </button>)}
    {more>0&&<button type="button" className="ep-catalog-more" onClick={()=>setLimit(n=>n+7)} disabled={disabled}>
      {language==='ru'?'Показать ещё':'Mehr anzeigen'} ({more})
    </button>}
  </div>;
}
function BottlePicker({options,language,busy,onChoose,onNone}:{
  options:NonNullable<Answer['bottleOptions']>;language:NonNullable<Answer['bottleLanguage']>;busy:boolean;
  onChoose:(item:NonNullable<Answer['bottleOptions']>[number])=>void;onNone:(label:string)=>void;
}){
  const strip=useRef<HTMLDivElement>(null);
  const titleId=useId();
  const labels=language==='en'?['Bottle options','Previous bottles','Next bottles','My fragrance isn’t here']:
    language==='de'?['Flakons zur Auswahl','Vorherige Flakons','Weitere Flakons','Mein Duft ist nicht dabei']:
    ['Варианты флаконов','Предыдущие флаконы','Следующие флаконы','Моего аромата нет'];
  const pictured=options.flatMap(item=>{
    const view=bottlePackshot(item.image);
    return view&&item.image?[{item,view,image:item.image}]:[];
  });
  function move(direction:number){
    const row=strip.current;
    if(!row)return;
    const card=row.querySelector('.ep-bottle-tile')?.getBoundingClientRect().width??row.clientWidth;
    const amount=Math.max(1,Math.floor(row.clientWidth/(card+6))-1)*(card+6);
    row.scrollBy({left:direction*amount,behavior:'auto'});
  }
  return <section className="ep-bottle-reference" aria-labelledby={titleId}>
    <div className="ep-bottle-toolbar">
      <small id={titleId} className="ep-bottle-guide-label">{labels[0]} · {pictured.length}</small>
      {pictured.length>2&&<div className="ep-bottle-controls">
        <button type="button" onClick={()=>move(-1)} aria-label={labels[1]} disabled={busy}><ChevronLeft size={16}/></button>
        <button type="button" onClick={()=>move(1)} aria-label={labels[2]} disabled={busy}><ChevronRight size={16}/></button>
      </div>}
    </div>
    <div ref={strip} className="ep-bottle-strip" data-ep-active-bottle-strip>
      {pictured.map(({item,view,image})=><div className="ep-bottle-tile" key={item.key}>
        <button type="button" className="ep-bottle-option" disabled={busy} onClick={()=>onChoose(item)}>
          <span className="ep-bottle-packshot" aria-hidden="true">
            <Image src={image} alt="" width={view.width} height={view.height} style={{clipPath:view.clipPath,transform:view.transform}} unoptimized/>
          </span>
          <strong>{item.name}</strong><small>{item.variant}</small>
        </button>
        {item.photoCredit&&<span className="ep-bottle-photo-credit">{item.photoCredit}</span>}
      </div>)}
    </div>
    <button className="ep-bottle-none" type="button" disabled={busy} onClick={()=>onNone(labels[3])}>{labels[3]}</button>
  </section>;
}

function NotePictures({notes,language}:{notes:NonNullable<Card['pyramid']>;language:Language}){
  const available=notes.map(note=>{
    const visual=fragranceNoteVisual({labelRu:note.name,labelDe:note.name});
    return {...note,visual};
  });
  const featured=Array.from(new Set([
    ...['TOP','HEART','BASE'].flatMap(stage=>available.find(n=>n.stage===stage&&n.visual)??[]),
    ...available.filter(n=>n.visual),...available,
  ])).slice(0,4);
  return <ul className="ep-detail-notes" aria-label={language==='ru'?'Ноты аромата':'Duftnoten'}>
    {featured.map((note,i)=><li className="ep-detail-note" key={note.name+'-'+i}>
      {note.visual&&<span className="ep-detail-note-photo" aria-hidden="true" style={fragranceNoteBackground(note.visual)}/>}
      <span>{note.name}</span>
    </li>)}
  </ul>;
}
const demoSessionKey='europ-assistant-test-account';
const newId=()=>crypto.randomUUID();
const empty=():Conversation=>({id:newId(),date:Date.now(),entries:[],query:''});

export function AssistantPreview({language,live=false}:{language:Language;live?:boolean}) {
  const storefrontLocale=useLocale();
  const {data:session,status:sessionStatus}=useSession();
  const userId=session?.user?.id;
  const [dialog,setDialog]=useState(!live);
  const [photoFor,setPhotoFor]=useState<'main'|'inline'|null>(null);
  const [access,setAccess]=useState<Access>('choose');
  const [login,setLogin]=useState(false);
  const [loginRequested,setLoginRequested]=useState(false);
  const [account,setAccount]=useState<{userId:string;token:string}|null>(null);
  const [loadingHistory,setLoadingHistory]=useState(false);
  const [historyError,setHistoryError]=useState(false);
  const [saveError,setSaveError]=useState(false);
  const [saving,setSaving]=useState(false);
  const [clearConfirm,setClearConfirm]=useState(false);
  const [attempt,setAttempt]=useState(0);
  const scope=useRef(0);
  const browseRequest=useRef<{id:string;question:string;previous?:string}|null>(null);
  const [browseNote,setBrowseNote]=useState('');
  const feedbackLock=useRef(new Set<string>());
  const feedbackRecorded=useRef(new Map<string,'up'|'down'>());
  const [votePending,setVotePending]=useState<string|null>(null);
  const [voteFailed,setVoteFailed]=useState<string|null>(null);
  const pendingRequest=useRef<AbortController|null>(null);
  const writeTail=useRef<Promise<void>>(Promise.resolve());
  const writeVersion=useRef(0);
  const launcher=useRef<HTMLButtonElement>(null);

  const [expanded,setExpanded]=useState(false);
  const [entries,setEntries]=useState<Entry[]>([]);
  const [historyOpen,setHistoryOpen]=useState(false);
  const [testAccount,setTestAccount]=useState(false);
  const [hist,setHist]=useState<Conversation[]>([]);
  const [mode,setMode]=useState<Mode>('chat');
  const [question,setQuestion]=useState('');
  const [replyFor,setReplyFor]=useState<string|null>(null);
  const [inlineReply,setInlineReply]=useState('');
  const [keyboardDictation,setKeyboardDictation]=useState<'main'|'inline'|null>(null);
  const [busy,setBusy]=useState(false);
  const [catalogNames,setCatalogNames]=useState<CatalogName[]|null>(null);
  const [orderNo,setOrderNo]=useState('');
  const [email,setEmail]=useState('');
  const [trackError,setTrackError]=useState(false);
  const [supportNote,setSupportNote]=useState('');
  const [simulated,setSimulated]=useState(false);
  const [helpDone,setHelpDone]=useState<string|null>(null);
  const shell=useRef<HTMLElement|null>(null);
  const chatLog=useRef<HTMLDivElement>(null);
  const voiceDock=useRef<HTMLDivElement>(null);
  const inputRef=useRef<HTMLInputElement>(null);
  const inlineInput=useRef<HTMLInputElement>(null);
  const replyButton=useRef<HTMLButtonElement>(null);
  const current=useRef<Conversation|null>(null);
  const pending=useRef(false);
  const t=(ru:string,de:string)=>language==='ru'?ru:de;
  const dictation=useDictation(language);
  const cancelDictation=dictation.cancel;
  const dictationLabel=t('Надиктовать сообщение','Nachricht diktieren');
  function startDictating(field:'main'|'inline'){
    if(prefersSystemDictation(navigator)){
      // Focus from the original click, not a delayed effect: iOS can then
      // present its own keyboard and dictation without starting a second mic.
      cancelDictation();
      (field==='inline'?inlineInput:inputRef).current?.focus({preventScroll:true});
      setKeyboardDictation(field);
      return;
    }
    setKeyboardDictation(null);
    dictation.start(field,field==='inline'?inlineReply:question);
  }
  const photoLabel=t('Найти аромат по фото','Duft per Foto finden');
  const photoButton=(field:'main'|'inline')=><button type="button" className="ep-photo-button" aria-label={photoLabel}
    title={photoLabel} onMouseDown={event=>event.preventDefault()} onClick={()=>{cancelDictation();setKeyboardDictation(null);setPhotoFor(field);}}>
    <Camera size={17} aria-hidden="true"/>
  </button>;
  const micStatus=(field:'main'|'inline')=>{
    if(keyboardDictation===field)return <small className="ep-dictation-status" role="status">{t('Нажмите микрофон 🎙 на клавиатуре. Диктовка появится в этом поле. Проверьте текст и отправьте.',
      'Tippe auf das Mikrofon 🎙 der Tastatur. Prüfe den diktierten Text und sende ihn dann.')}</small>;
    const v=dictation.state;
    const label=v?.field===field?dictationMessages[v.status]?.[language==='ru'?0:1]:undefined;
    return label?<small className="ep-dictation-status" role="status">{label}</small>:null;
  };
  const voicePanel=(field:'main'|'inline')=>{
    const v=dictation.state;
    return v?.field===field&&isDictationPanelStatus(v.status)?<DictationPanel language={language} status={v.status}
      elapsed={v.elapsed} transcript={v.transcript} canSend={v.canSend&&!busy} tooLong={v.tooLong} interrupted={v.interrupted} onPause={dictation.pause}
      onResume={dictation.resume} onDelete={dictation.cancel} onEdit={dictation.edit} onSend={()=>dictation.send(text=>void ask(text))}/>:null;
  };
  const readyAccount=access==='account'&&account?.userId===userId&&Boolean(userId);
  const needsAccess=live&&access!=='guest'&&!readyAccount;
  useEffect(()=>{
    if(!dialog||needsAccess||historyOpen||mode==='team'||mode==='tracking'){cancelDictation();setPhotoFor(null);}
  },[cancelDictation,dialog,needsAccess,historyOpen,mode]);
  const namesLabel=t('Варианты из каталога','Vorschläge aus dem Katalog');
  const selectName=(item:CatalogName)=>void ask([item.name,catalogDetail(item)].filter(Boolean).join(' · '),'chat','@catalog-item:'+item.id);
  const inlineSuggestions=useNameSuggestions(inlineReply,catalogNames??[],Boolean(replyFor)&&!busy&&!dictation.panelField&&!photoFor,selectName);
  const mainSuggestions=useNameSuggestions(question,catalogNames??[],!replyFor&&!busy&&!dictation.panelField&&!photoFor,selectName);
  const photoPanel=<AssistantPhotoLookup language={language} names={catalogNames??[]} onSelect={selectName} onClose={()=>setPhotoFor(null)}/>;
  useEffect(()=>{
    if(!dialog||catalogNames)return;
    const controller=new AbortController();
    void fetch('/api/store-assistant',{signal:controller.signal}).then(async res=>{
      if(!res.ok)return;
      const result:{names?:CatalogName[]}=await res.json();
      if(Array.isArray(result.names)&&!controller.signal.aborted)setCatalogNames(result.names);
    }).catch(()=>{/* Manual chat still works if suggestions are unavailable. */});
    return ()=>controller.abort();
  },[dialog,catalogNames]);
  useEffect(()=>{
    if(!inlineSuggestions.options.length)return;
    const list=inlineSuggestions.listRef.current;
    const log=chatLog.current;
    if(list&&log&&list.getBoundingClientRect().bottom>log.getBoundingClientRect().bottom)keepChatElementVisible(log,list);

  },[inlineSuggestions.options.length,inlineSuggestions.listRef]);
  useEffect(()=>{
    const log=chatLog.current;
    const panel=log?.querySelector<HTMLElement>('.ep-inline-reply');
    if(photoFor==='inline'&&log&&panel)keepChatElementVisible(log,panel);
  },[photoFor]);
  useEffect(()=>{
    if(dictation.panelField)voiceDock.current?.focus({preventScroll:true});
  },[dictation.panelField]);
  const href=(path:string)=>path.startsWith('/')?(live?'':store)+path:`${live?'':store}/${language}/${path}`;
  const persist=(next:Conversation[])=>{
    setHist(next);
    try{localStorage.setItem(demoKey,JSON.stringify(next));}catch{/* optional demo history */}
  };
  useEffect(()=>{
    if(!live||!dialog||login)return;
    const panel=shell.current;
    if(!(panel instanceof HTMLDialogElement))return;
    const media=window.matchMedia(mobileChatMedia);
    let unlock:(()=>void)|undefined;
    let wasMobile:boolean|undefined;
    const sync=()=>{
      const mobile=media.matches;
      if(wasMobile===mobile&&panel.open)return;
      if(panel.open)panel.close();
      unlock?.();unlock=undefined;
      wasMobile=mobile;
      if(mobile){
        unlock=lockChatBackground(document.body,window);
        panel.showModal();
      }else panel.show();
    };
    sync();
    media.addEventListener('change',sync);
    return ()=>{
      media.removeEventListener('change',sync);
      if(panel.open)panel.close();
      unlock?.();
    };
  },[dialog,live,login]);
  useEffect(()=>{
    if(!live||!dialog||login)return;
    const panel=shell.current;
    const viewport=window.visualViewport;
    if(!panel||!viewport)return;
    const touch=window.matchMedia('(max-width: 760px), (pointer: coarse)');
    let beforeEditing=Math.max(window.innerHeight,viewport.height);
    let wasEditing=false;
    let frame=0;
    const update=()=>{
      const active=document.activeElement;
      const focused=Boolean(touch.matches&&active instanceof HTMLElement&&panel.contains(active)&&active.matches('input:not([type=checkbox]),textarea,[contenteditable=true]'));
      const position=positionChatAboveKeyboard({layoutHeight:window.innerHeight,visibleHeight:viewport.height,
        top:viewport.offsetTop,scale:viewport.scale,beforeEditing,editing:focused||wasEditing});
      if(!position&&!focused){beforeEditing=Math.max(window.innerHeight,viewport.height);wasEditing=false;}
      else if(focused)wasEditing=true;
      const log=chatLog.current;
      const atEnd=log&&log.scrollHeight-log.scrollTop-log.clientHeight<45;
      if(position){
        panel.style.setProperty('--ep-chat-visible-height',position.height+'px');
        panel.style.setProperty('--ep-chat-keyboard-inset',position.bottom+'px');
        panel.dataset.epKeyboard='open';
      }else{
        panel.style.removeProperty('--ep-chat-visible-height');
        panel.style.removeProperty('--ep-chat-keyboard-inset');
        delete panel.dataset.epKeyboard;
      }
      if(log&&inlineInput.current&&active===inlineInput.current)keepChatElementVisible(log,inlineInput.current);
      else if(log&&(atEnd||log.querySelector('[data-ep-active-bottle-strip]')))scrollChatToLatest(log);
    };
    const schedule=()=>{window.cancelAnimationFrame(frame);frame=window.requestAnimationFrame(update);};
    viewport.addEventListener('resize',schedule);viewport.addEventListener('scroll',schedule);
    window.addEventListener('resize',schedule);panel.addEventListener('focusin',schedule);panel.addEventListener('focusout',schedule);
    update();
    return ()=>{
      window.cancelAnimationFrame(frame);
      viewport.removeEventListener('resize',schedule);viewport.removeEventListener('scroll',schedule);
      window.removeEventListener('resize',schedule);panel.removeEventListener('focusin',schedule);panel.removeEventListener('focusout',schedule);
    };
  },[dialog,live,login]);
  useEffect(()=>{
    if(live)return;
    try{
      setTestAccount(sessionStorage.getItem(demoSessionKey)==='1');
      const history=JSON.parse(localStorage.getItem(demoKey)??'[]');
      if(Array.isArray(history))setHist(history.filter(x=>x&&Array.isArray(x.entries)&&typeof x.id==='string').slice(0,12));
    }catch{/* reset malformed demo data */}
  },[live]);
  useEffect(()=>{
    if(!current.current)current.current=empty();
    current.current={...current.current,entries};
    if(entries.length&&chatLog.current)scrollChatToLatest(chatLog.current);
  },[entries,busy,dialog,mode,historyOpen]);
  useEffect(()=>{
    if(testAccount && current.current?.entries.length)
      setHist(old=>{
        const next=archiveConversation(old,current.current!);
        try{localStorage.setItem(demoKey,JSON.stringify(next));}catch{/* optional demo history */}
        return next;
      });
  },[entries,testAccount]);
  function changeAccount(on:boolean){
    setTestAccount(on);
    try{on?sessionStorage.setItem(demoSessionKey,'1'):sessionStorage.removeItem(demoSessionKey);}catch{/* optional demo session */}
  }
  function add(entry:Omit<Entry,'id'>){
    const c=current.current??empty();
    const next={...c,entries:[...c.entries,{...entry,id:newId()}].slice(-30)};
    current.current=next;
    setEntries(next.entries);
    return next;
  }
  function resetLive(){
    scope.current+=1;pendingRequest.current?.abort();pendingRequest.current=null;pending.current=false;
    current.current=empty();setEntries([]);setMode('chat');setQuestion('');setHistoryOpen(false);
    setBusy(false);setHelpDone(null);setClearConfirm(false);closeInline();
  }
  function selectAccess(next:Access){
    resetLive();setHistoryError(false);setSaveError(false);setSaving(false);setHist([]);setAccount(null);setLoginRequested(false);
    setAccess(next);
  }
  function hideChat(){
    dictation.stash((field,text)=>field==='inline'?setInlineReply(text):setQuestion(text));
    setDialog(false);
    requestAnimationFrame(()=>launcher.current?.focus({preventScroll:true}));
  }
  function closeChat(){
    if(live&&access!=='account')selectAccess('choose');
    else resetLive();
    setExpanded(false);hideChat();
  }
  function openInline(id:string){
    cancelDictation();setPhotoFor(null);
    // Keeping focus in the tap handler lets iOS open its keyboard without
    // scrolling the entire storefront to the field.
    flushSync(()=>setReplyFor(id));
    inlineInput.current?.focus({preventScroll:true});
    if(chatLog.current&&inlineInput.current)keepChatElementVisible(chatLog.current,inlineInput.current);
  }
  function enterAccount(){
    if(userId){selectAccess('account');return;}
    setLoginRequested(true);setLogin(true);
  }
  useEffect(()=>{
    if(!live||!loginRequested||!userId)return;
    setLogin(false);setLoginRequested(false);setAccess('account');
  },[live,loginRequested,userId]);
  useEffect(()=>{
    if(!live||access!=='account'||sessionStatus==='loading'||userId)return;
    pendingRequest.current?.abort();scope.current+=1;pending.current=false;
    current.current=null;setEntries([]);setBusy(false);setQuestion('');setReplyFor(null);setInlineReply('');
    setHist([]);setAccount(null);setHistoryOpen(false);setAccess('choose');setSaving(false);setMode('chat');
  },[live,access,sessionStatus,userId]);
  useEffect(()=>{
    if(!live||access!=='account'||!userId||account?.userId===userId)return;
    const controller=new AbortController();
    const epoch=++scope.current;
    pendingRequest.current?.abort();pending.current=false;
    current.current=null;setEntries([]);setBusy(false);setQuestion('');setReplyFor(null);setInlineReply('');
    setAccount(null);setHist([]);setHistoryOpen(false);setSaving(false);setSaveError(false);setMode('chat');
    setLoadingHistory(true);setHistoryError(false);
    void fetch(accountHistory,{cache:'no-store',signal:controller.signal}).then(async res=>{
      if(!res.ok)throw Error();
      const result:AccountHistory=await res.json();
      if(!Array.isArray(result.history)||typeof result.account!=='string')throw Error();
      if(controller.signal.aborted||epoch!==scope.current)return;
      setAccount({userId,token:result.account});setHist(result.history);
      const last=result.history[0];
      if(last){current.current=last;setEntries(last.entries);}
    }).catch(()=>{if(!controller.signal.aborted&&epoch===scope.current)setHistoryError(true);})
      .finally(()=>{if(!controller.signal.aborted&&epoch===scope.current)setLoadingHistory(false);});
    return ()=>controller.abort();
  },[live,access,userId,account?.userId,attempt]);
  function saveConversation(conversation:Conversation){
    if(!readyAccount||!account)return;
    const epoch=scope.current;
    const version=++writeVersion.current;
    const token=account.token;
    const entries=conversation.entries.flatMap<Entry>(e=> e.user
      ?[{id:e.id,user:e.user.slice(0,350)}]
      :e.answer?[{id:e.id,answer:{text:e.answer.text.slice(0,2500),replyPrompt:e.answer.replyPrompt}}]:[]);
    if(!entries.length)return;
    const payload={conversation:{...conversation,entries}};
    setSaving(true);setSaveError(false);
    writeTail.current=writeTail.current.then(async()=>{
      if(epoch!==scope.current)return;
      try{
        const res=await fetch(accountHistory,{method:'PUT',headers:{'Content-Type':'application/json',[accountHeader]:token},body:JSON.stringify(payload)});
        if(!res.ok)throw Error();
        const result:{conversation?:Conversation}=await res.json();
        if(epoch!==scope.current||!result.conversation)return;
        setHist(old=>archiveConversation(old,result.conversation!));
      }catch{if(epoch===scope.current&&version===writeVersion.current)setSaveError(true);}
      finally{if(epoch===scope.current&&version===writeVersion.current)setSaving(false);}
    });
  }
  async function clearHistory(){
    if(!readyAccount||!account||saving||pending.current)return;
    const epoch=scope.current;
    setSaving(true);setSaveError(false);
    try{
      const res=await fetch(accountHistory,{method:'DELETE',headers:{[accountHeader]:account.token}});
      if(!res.ok)throw Error();
      const token=res.headers.get(accountHeader);
      if(!token)throw Error();
      if(epoch!==scope.current)return;
      setAccount({...account,token});setHist([]);newChat();setHistoryOpen(true);
    }catch{if(epoch===scope.current)setSaveError(true);}
    finally{if(epoch===scope.current){setSaving(false);setClearConfirm(false);}}
  }
  function closeInline(restoreFocus=false){
    cancelDictation();setKeyboardDictation(null);setPhotoFor(null);
    setReplyFor(null);setInlineReply('');
    if(restoreFocus)requestAnimationFrame(()=>replyButton.current?.focus({preventScroll:true}));
  }
  function choose(tab:Mode){
    closeInline();
    setMode(tab);setQuestion('');setHistoryOpen(false);setTrackError(false);setSimulated(false);
    if(tab==='lookup') {
      add({user:t('Найти аромат','Duft nachschlagen')});
      add({answer:{text:t('Напишите название или часть названия с флакона. Покажу карточку аромата: ноты, доступные объёмы и цену. Можно сразу спросить о наличии.',
        'Schreiben Sie den Namen oder einen Teil davon. Ich zeige die Duftkarte mit Noten, Größen und Preisen. Sie können auch direkt nach dem Bestand fragen.'),replyPrompt:true}});
      requestAnimationFrame(()=>inputRef.current?.focus());
    }
  }
  function newChat(){
    cancelDictation();
    if(pending.current)return;
    closeInline();setClearConfirm(false);
    current.current=empty();setEntries([]);setMode('chat');setHistoryOpen(false);setQuestion('');setOrderNo('');setEmail('');setSupportNote('');setHelpDone(null);setTrackError(false);setSimulated(false);
  }
  function openConversation(item:Conversation){
    if(pending.current)return;
    closeInline();
    current.current=item;setEntries(item.entries);setMode('chat');setHistoryOpen(false);setHelpDone(null);
  }
  async function ask(raw:string,channel:Mode=mode,wire?:string) {
    const value=raw.trim(); if(!value||pending.current||needsAccess)return;
    const q=wire??guidedQuestion(value,channel,language);
    if(q.length>assistantQuestionLimit)return;
    if(!current.current)current.current=empty();
    const previous=channel==='chat'?current.current.query:'';
    pending.current=true;
    const epoch=scope.current;
    const controller=new AbortController();pendingRequest.current=controller;
    closeInline();browseRequest.current=null;setBrowseNote('');
    add({user:value});setQuestion('');setBusy(true);setMode('chat');setHelpDone(null);
    try {
      const r=await fetch(live?'/api/store-assistant':'/api/assistant-preview',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question:q,language,previous:previous||undefined,bottlePicker:'photos'}),signal:controller.signal});
      const a:Answer=await r.json();
      if(epoch!==scope.current||controller.signal.aborted)return;
      if(typeof a.text!=='string')throw Error();
      if(!live && (a.support || (!a.cards?.length && /не удалось надёжно определить|nicht sicher zuordnen|не нашлось|nicht[s]? Ähnliches|не нашёл|не удалось получить|Keine Antwort/iu.test(a.text))))saveReview(value,a.text,'unresolved');
      if(a.followup&&current.current)current.current.query=a.followup.slice(-450);
      const next=add({answer:a,poll:Boolean(a.text.trim())});
      if(r.ok&&a.moreRecommendationIds?.length)browseRequest.current={id:next.entries.at(-1)!.id,question:q,previous:previous||undefined};
      if(r.ok)saveConversation(next);
    } catch {if(epoch!==scope.current||controller.signal.aborted)return;if(!live)saveReview(value,'','request_error');add({answer:{text:t('Не удалось получить ответ. Можно задать вопрос ещё раз или обратиться в команду.','Keine Antwort. Versuch es erneut oder wende dich an unser Team.'),support:true},poll:true});}
    finally {if(epoch===scope.current){pendingRequest.current=null;pending.current=false;setBusy(false);}}
  }
  async function showMore(entry:Entry) {
    const plan=browseRequest.current, seenIds=entry.answer?.moreRecommendationIds;
    if(!plan||plan.id!==entry.id||!seenIds?.length||pending.current||needsAccess||current.current?.entries.at(-1)?.id!==entry.id)return;
    const epoch=scope.current;
    const controller=new AbortController();pendingRequest.current=controller;pending.current=true;
    closeInline();setBusy(true);setBrowseNote('');
    try {
      const r=await fetch(live?'/api/store-assistant':'/api/assistant-preview',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({question:plan.question,previous:plan.previous,language,seenIds,bottlePicker:'photos'}),signal:controller.signal});
      if(!r.ok)throw Error();
      const a:Answer=await r.json();
      const c=current.current;
      if(epoch!==scope.current||controller.signal.aborted||!c||c.entries.at(-1)?.id!==entry.id)return;
      if(typeof a.text!=='string')throw Error();
      const pageOptions=a.catalogOptions?.filter(item=>!seenIds.includes(item.id));
      const hasPage=Boolean(pageOptions?.length&&a.consultationChoices);
      const answer=hasPage?{...a,catalogOptions:pageOptions,text:t('Другие варианты по тем же условиям.','Weitere Düfte unter denselben Bedingungen.')}:
        {...entry.answer!,moreRecommendationIds:undefined};
      const next={...c,query:hasPage?a.followup??c.query:c.query,entries:c.entries.map(item=>item.id===entry.id?{...item,answer}:item)};
      current.current=next;setEntries(next.entries);
      if(!answer.moreRecommendationIds?.length)browseRequest.current=null;
      setBrowseNote(hasPage?t('Показаны другие варианты.','Weitere Düfte angezeigt.'):
        t('Других совпадений по этим условиям сейчас нет.','Derzeit gibt es keine weiteren Treffer unter diesen Bedingungen.'));
      if(hasPage)saveConversation(next);
    }catch{if(epoch===scope.current&&!controller.signal.aborted)setBrowseNote(t('Не удалось загрузить варианты. Попробуйте ещё раз.','Weitere Düfte konnten nicht geladen werden. Versuchen Sie es erneut.'));}
    finally{if(epoch===scope.current){pendingRequest.current=null;pending.current=false;setBusy(false);}}
  }
  async function submitVote(id:string,vote:'up'|'down'){
    if(feedbackLock.current.size||feedbackRecorded.current.has(id))return;
    feedbackLock.current.add(id);setVotePending(id);setVoteFailed(null);
    const epoch=scope.current;
    try{
      if(live){
        const result=await fetch('/api/store-assistant',{method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({feedback:vote==='up'?'positive':'negative',language})});
        if(!result.ok)throw Error();
      }
      feedbackRecorded.current.set(id,vote);
      if(feedbackRecorded.current.size>160)feedbackRecorded.current.delete(feedbackRecorded.current.keys().next().value!);
      if(epoch===scope.current)setEntries(old=>old.map(e=>e.id===id?{...e,vote}:e));
    }catch{if(epoch===scope.current)setVoteFailed(id);}
    finally{feedbackLock.current.delete(id);setVotePending(null);}
  }
  function track(e:FormEvent){
    e.preventDefault();
    const result=previewTracking(orderNo,email);
    setTrackError(!result);
    if(!result)return;
    // Do not put the entered email or failed lookup values into chat history.
    add({user:t('Отследить заказ','Bestellung verfolgen')+' #'+result.number});
    add({tracking:result,poll:true});
    setMode('chat');setOrderNo('');setEmail('');setHelpDone(null);
  }
  const stages:Record<string,string>={TOP:t('Верхние','Kopf'),HEART:t('Сердце','Herz'),BASE:t('База','Basis')};
  const lastEntry=entries.at(-1);
  const completedAnswer=lastEntry?.poll&&lastEntry?.answer&&!lastEntry.answer.replyPrompt&&!lastEntry.answer.choices?.length&&
    !lastEntry.answer.catalogOptions?.length&&!lastEntry.answer.bottleOptions?.length?lastEntry.id:undefined;
  const notePyramid=(c:Card,open:boolean)=>c.pyramid?.length?<details open={open||undefined} className={c.detail?'ep-detail-all-notes':undefined}>
    <summary>{c.detail?t('Все ноты','Alle Duftnoten'):t('Пирамида нот','Duftpyramide')}</summary>
    {Object.entries(stages).map(([stage,label])=>{
      const names=c.pyramid?.filter(x=>x.stage===stage).map(x=>x.name);
      return names?.length?<p key={stage}>{label}: {names.join(', ')}</p>:null;
    })}
  </details>:null;

  function trackingCard(tracking:TrackResult){
    const steps=[t('Этикетка создана','Etikett erstellt'),t('В пути с DHL','Mit DHL unterwegs'),t('Доставлено','Zugestellt')];
    const active=tracking.stage==='label'?0:tracking.stage==='transit'?1:2;
    return <section className="ep-tracking-card"><div className="ep-track-line"><Package size={18}/><div><small>{t('Тестовый заказ','Testbestellung')} #{tracking.number}</small><strong>{steps[active]}</strong></div></div>
      {active===0&&<p>{t('Посылку ещё не передали DHL.','Das Paket wurde noch nicht an DHL übergeben.')}</p>}
      <ol aria-label={t('Этапы доставки','Versandstatus')}>{steps.map((s,i)=><li className={i<=active?'ep-step-on':''} key={s} aria-current={i===active?'step':undefined}><span>{i<active?<Check size={10}/>:i+1}</span>{s}</li>)}</ol>
    </section>;
  }
  const Wrapper=live?'div':'main';
  const ChatShell=live?'dialog':'article';
  const compactDetail=live&&(mode==='tracking'||mode==='team')&&!historyOpen;
  const renderedExpanded=expanded&&!compactDetail&&!needsAccess;
  const assistantName='Bazhena';
  const assistantRole=t('Виртуальный помощник','Virtueller Duftassistent');
  const chatLabel=assistantName+' · '+assistantRole;
  const launcherLabel=assistantLauncherLabel(live?storefrontLocale:language);
  const openCart=()=>{
    hideChat();
    requestAnimationFrame(()=>document.dispatchEvent(new CustomEvent('europerfume:open-cart')));
  };
  return <Wrapper className={live?'ep-assistant ep-assistant-live':'ep-assistant'}>
    {!live&&<div aria-hidden="true" className="ep-preview-backdrop">
      <div className="ep-store-nav"><div><span className="ep-store-logo">EP</span><strong>EURO PERFUME</strong></div><div className="ep-store-navlinks"><span>{t('Главная','Startseite')}</span><span>{t('Новинки','Neu')}</span><span>{t('Парфюмерия','Parfümerie')}</span></div></div>
      <section className="ep-store-hero"><div className="ep-decor"><div className="ep-decor-frame"><Sparkles size={58}/><span>EURO PERFUME</span></div></div><div><p>EURO PERFUME STUDIO</p><h2>{t('Нишевая парфюмерия','Nischenparfümerie')}</h2><p>{t('Знакомьтесь, сравнивайте и находите свой аромат.','Entdecken, vergleichen und den eigenen Duft finden.')}</p></div></section>
    </div>}
    {live&&login&&<AuthModal open onClose={()=>setLogin(false)}/>}
    {!dialog&&!login&&<button ref={launcher} type="button" className="ep-reopen" aria-label={launcherLabel} onClick={()=>setDialog(true)}><MessageCircle size={18} aria-hidden="true"/>{launcherLabel}</button>}
    {dialog&&!login&&<ChatShell ref={node=>{shell.current=node;}} onCancel={event=>{event.preventDefault();hideChat();}} data-ep-voice={dictation.panelField??undefined} className={`ep-assistant-shell ${renderedExpanded?'ep-assistant-expanded':''} ${compactDetail?'ep-assistant-service':''}`} aria-label={chatLabel}>
      <header className="ep-assistant-header">
        <div className="ep-head-name"><span className="ep-avatar ep-avatar-photo"><Image src="/assets/bazhena-assistant-avatar.webp" alt="" width={36} height={36} unoptimized/></span><div><strong>{assistantName}</strong><small>{assistantRole} · EURO PERFUME</small></div></div>
        <div className="ep-head-actions">
          {(!live||readyAccount)&&<button type="button" disabled={busy} className="ep-icon" title={t('История чата','Chatverlauf')} aria-label={t('История чата','Chatverlauf')} aria-pressed={historyOpen} onClick={()=>setHistoryOpen(!historyOpen)}><History size={17}/></button>}
          {!needsAccess&&(Boolean(entries.length)||historyOpen||mode!=='chat')&&<button type="button" disabled={busy} className="ep-icon" title={t('Новый чат','Neuer Chat')} aria-label={t('Новый чат','Neuer Chat')} onClick={newChat}><SquarePen size={17}/></button>}
          {!needsAccess&&!compactDetail&&<button type="button" className="ep-icon ep-expand" title={renderedExpanded?t('Уменьшить окно','Fenster verkleinern'):t('Развернуть окно','Fenster vergrößern')} aria-label={renderedExpanded?t('Уменьшить окно','Fenster verkleinern'):t('Развернуть окно','Fenster vergrößern')} aria-pressed={renderedExpanded} onClick={()=>setExpanded(!expanded)}>{renderedExpanded?<Minimize2 size={16}/>:<Maximize2 size={16}/>}</button>}
          <button type="button" className="ep-icon ep-chat-minimize" title={t('Свернуть чат, не удаляя переписку','Chat minimieren, Verlauf behalten')} aria-label={t('Свернуть чат','Chat minimieren')} onClick={hideChat}><Minus size={17}/></button>
          <button type="button" className="ep-icon ep-close-chat" title={access==='guest'?t('Закрыть и очистить гостевой чат','Gastchat schließen und leeren'):t('Закрыть чат','Chat schließen')} aria-label={t('Закрыть чат','Chat schließen')} onClick={closeChat}><X size={19}/></button>
        </div>
      </header>
      {needsAccess?<section className="ep-start" aria-label={t('Начать разговор','Chat starten')}>
        <div className="ep-start-eyebrow"><Sparkles size={15}/>{t('Персональный подбор','Persönliche Duftberatung')}</div>
        <h2>{t('Здравствуйте!','Hallo!')}</h2>
        <p>{t('Помогу найти аромат, разобрать его ноты и подобрать что-то новое.','Ich helfe dir, einen Duft zu finden, seine Noten zu entdecken und Neues auszuprobieren.')}</p>
        <div className="ep-start-actions">
          <button className="ep-primary" type="button" disabled={sessionStatus==='loading'||(access==='account'&&loadingHistory&&!historyError)} onClick={()=>access==='account'?setAttempt(x=>x+1):enterAccount()}>
            {access==='account'&&loadingHistory&&!historyError?t('Загружаю историю…','Verlauf wird geladen…'):
              historyError?t('Повторить загрузку','Erneut versuchen'):userId?t('Продолжить с аккаунтом','Mit Konto fortfahren'):t('Войти или зарегистрироваться','Anmelden oder registrieren')}
          </button>
          <button className="ep-start-guest" type="button" onClick={()=>selectAccess('guest')}>{t('Продолжить как гость','Als Gast fortfahren')}</button>
        </div>
        {historyError&&<p role="status">{t('История сейчас недоступна. Можно повторить или продолжить без сохранения.','Der Verlauf ist gerade nicht verfügbar. Versuch es erneut oder fahre ohne Speicherung fort.')}</p>}
        <small>{t('История в аккаунте доступна до 30 дней. Крестик очищает гостевой чат, а при сворачивании он остаётся до выхода с сайта.','Im Konto bleibt der Verlauf bis zu 30 Tage verfügbar. Das Kreuz löscht den Gastchat. Beim Minimieren bleibt er bis zum Verlassen der Seite erhalten.')}</small>
      </section> : historyOpen?<section className="ep-history">
        <div className="ep-pane-title"><button type="button" className="ep-icon" aria-label={t('Назад','Zurück')} onClick={()=>setHistoryOpen(false)}><ChevronLeft size={17}/></button><h2>{t('История чата','Chatverlauf')}</h2></div>
        {live?<><div className="ep-history-head"><span>{t('Видно только в вашем аккаунте','Nur in deinem Konto sichtbar')}</span></div>
          {hist.length?<ul>{hist.map(item=><li key={item.id}><button type="button" className="ep-history-item" onClick={()=>openConversation(item)}><MessageCircle size={15}/><span>{item.entries.find(e=>e.user)?.user??t('Беседа','Gespräch')}</span><small>{new Date(item.date).toLocaleDateString(language==='ru'?'ru-RU':'de-DE')}</small></button></li>)}</ul>:
            <p>{t('Здесь будут ваши разговоры с помощником.','Hier erscheinen deine Gespräche mit dem Assistenten.')}</p>}
          {hist.length>0&&(clearConfirm?<div className="ep-history-clear"><p>{t('Удалить все сохранённые разговоры?','Alle gespeicherten Gespräche löschen?')}</p>
            <button type="button" className="ep-primary" disabled={saving} onClick={()=>void clearHistory()}>{t('Да, удалить','Ja, löschen')}</button>
            <button type="button" className="ep-text-button" disabled={saving} onClick={()=>setClearConfirm(false)}>{t('Отмена','Abbrechen')}</button></div>:
            <button type="button" className="ep-text-button" disabled={saving} onClick={()=>setClearConfirm(true)}>{t('Удалить историю','Verlauf löschen')}</button>)}
          <button type="button" className="ep-text-button ep-history-guest" disabled={saving||busy} onClick={()=>selectAccess('guest')}>{t('Открыть гостевой чат','Gastchat öffnen')}</button>
        </>:!testAccount ? <><p>{t('Проверь, как зарегистрированный клиент увидит свои беседы. В тесте история хранится только в этом браузере.','Teste, wie angemeldete Kunden ihre Gespräche sehen. Die Vorschau speichert nur in diesem Browser.')}</p><button className="ep-primary" type="button" onClick={()=>changeAccount(true)}>{t('Войти как тестовый клиент','Als Testkunde anmelden')}</button></> :
          <><div className="ep-history-head"><span>{t('Тестовый клиент','Testkunde')}</span><button type="button" className="ep-text-button" onClick={()=>{changeAccount(false);newChat();setHistoryOpen(true);}}>{t('Выйти','Abmelden')}</button></div>
          {hist.length ? <ul>{hist.map(item=><li key={item.id}><button type="button" className="ep-history-item" onClick={()=>openConversation(item)}><MessageCircle size={15}/><span>{item.entries.find(e=>e.user)?.user??t('Беседа','Gespräch')}</span><small>{new Date(item.date).toLocaleDateString(language==='ru'?'ru-RU':'de-DE')}</small></button></li>)}</ul> : <p>{t('История пуста. Начни беседу, и она появится здесь.','Noch keine Unterhaltungen. Beginne einen Chat.')}</p>}
          {hist.length>0&&<button type="button" className="ep-text-button" onClick={()=>{persist([]);newChat();setHistoryOpen(true);}}>{t('Очистить тестовую историю','Testverlauf löschen')}</button>}</>}
      </section> : <>
        <nav className="ep-channels" aria-label={t('Канал помощи','Support-Kanal')}><button type="button" aria-pressed={mode!=='team'} onClick={()=>setMode('chat')}><Sparkles size={14}/>{t('Ассистент','Assistent')}</button><button type="button" aria-pressed={mode==='team'} onClick={()=>choose('team')}><UsersRound size={15}/>{t('Наша команда','Unser Team')}</button></nav>
        {!compactDetail&&<div ref={chatLog} className="ep-assistant-log" role="log" aria-label={t('Переписка','Unterhaltung')} aria-live="polite">
          {!entries.length&&mode==='chat'&&<div className="ep-assistant-welcome">
            <h2>{t('Здравствуйте!','Hallo!')}</h2>
            <p>{t('Помогу найти аромат в каталоге, посмотреть ноты или отследить заказ. С чего начнём?','Ich helfe bei der Duftsuche, mit Duftnoten und beim Bestellstatus. Womit beginnen wir?')}</p>
            <div className="ep-starter-grid" role="group" aria-label={t('Быстрые вопросы','Schnelle Fragen')}>
              <button type="button" disabled={busy} onClick={()=>void ask(t('Помогите подобрать аромат','Hilfe bei der Duftwahl'),'chat','@consultation:audience')}><Sparkles size={14}/>{t('Подобрать аромат','Duft finden')}</button>
              <button type="button" disabled={busy} onClick={()=>choose('lookup')}><Search size={14}/>{t('Найти аромат','Duft nachschlagen')}</button>
              <button type="button" disabled={busy} onClick={()=>choose('tracking')}><Truck size={14}/>{t('Отследить заказ','Bestellung verfolgen')}</button>
            </div>
            <div className="ep-entry-note"><small>{live?t('Ответы автоматические. Не вводите личные данные или номера заказов.','Automatische Antworten. Bitte keine persönlichen Daten oder Bestellnummern eingeben.'):t('Подбор по живому каталогу. Заказы, история аккаунта и почта в тестовом режиме.','Live-Katalog. Bestellungen, Kontoverlauf und Support laufen im Testmodus.')}</small></div>
          </div>}
          {entries.map(e=>e.user?<div key={e.id} className="ep-msg-user">{e.user}</div>:<div key={e.id} className={e.answer?.bottleOptions?.length&&entries.at(-1)?.id===e.id&&mode==='chat'?'ep-answer-wrap ep-answer-bottles':'ep-answer-wrap'}>
            <div className="ep-msg-bot">
              {e.tracking&&trackingCard(e.tracking)}
              {e.answer&&<>{e.answer.text&&!(e.answer.cards?.length===1&&e.answer.cards[0].detail?.description===e.answer.text)&&<p>{e.answer.text}</p>}
              {e.answer.cards?.filter(c=>c.detail).map(c=><article key={c.id} className={c.detail?'ep-duft ep-duft-detail':'ep-duft'}>
                <div className={c.detail?'ep-detail-heading':undefined}>
                  <div>
                    <small>{c.brand}{c.concentration?` · ${concentrations[c.concentration]??c.concentration}`:''}</small>
                    <a href={href('product/'+c.id)} target="_blank" rel="noreferrer">{c.name} <ArrowUpRight size={14}/></a>
                    {c.perfumer&&<p>{t('Парфюмер','Parfümeur')}: {c.perfumer}</p>}
                  </div>
                  {c.detail?.image&&<Image className="ep-detail-bottle" src={c.detail.image} alt="" width={58} height={72}/>}
                </div>
                {c.detail?<>
                  {c.detail.description&&<p className="ep-detail-description">{c.detail.description}</p>}
                  {Boolean(c.pyramid?.length)&&<NotePictures notes={c.pyramid!} language={language}/>}
                  {notePyramid(c,false)}
                  {Boolean(c.formats.length)&&<details className="ep-detail-price" open={c.detail.priceOpen||undefined}>
                    <summary><span className="ep-price-closed">{t('Узнать цену','Preis ansehen')}</span><span className="ep-price-open">{t('Скрыть цены','Preise ausblenden')}</span></summary>
                    <AssistantCartFormats card={c} language={language} live={live} openCart={openCart}/>
                    {(!live||!c.formats.some(assistantCartSelection))&&<a className="ep-text-button" href={href('product/'+c.id)} target="_blank" rel="noopener noreferrer">{t('Выбрать объём на сайте','Größe im Shop wählen')} <ArrowUpRight size={13}/></a>}
                  </details>}
                </>:<>
                  {c.group?.length?<p>{t('Семейство','Duftfamilie')}: {c.group.join(', ')}</p>:null}
                  {c.matches.length>0&&<p>{t('Совпало','Passt zu')}: {c.matches.join(', ')}</p>}
                  {notePyramid(c,true)}
                  <AssistantCartFormats card={c} language={language} live={live} openCart={openCart}/>
                </>}
              </article>)}
              {entries.at(-1)?.id===e.id&&mode==='chat'&&Boolean(e.answer.bottleOptions?.length)&&
                <BottlePicker options={e.answer.bottleOptions!} language={e.answer.bottleLanguage??language} busy={busy}
                  onChoose={item=>void ask(item.name+' · '+item.variant,'chat','@reference-bottle:'+item.key)}
                  onNone={label=>void ask(label,'chat','@reference-bottle:none')}/>}
              {!e.answer.bottleOptions?.length&&e.answer.referenceSource==='https://www.scento.com/perfume-database'&&<a className="ep-text-button" href={e.answer.referenceSource} target="_blank" rel="noreferrer">{t('Источник названий: Scento','Namensquelle: Scento')} <ArrowUpRight size={13}/></a>}
              {e.answer.directionPicker&&entries.at(-1)?.id===e.id&&mode==='chat'&&
                <AssistantDirections picker={e.answer.directionPicker} language={language} disabled={busy}
                  unknown={e.answer.choices?.find(x=>[t('Пока не знаю','Weiß ich noch nicht'),t('Любой гурманский','Jede Gourmand-Richtung')].includes(x))}
                  onChoose={(label,wire)=>void ask(label,'chat',wire)} onUnknown={label=>void ask(label,'chat')}/>}
              {!e.answer.directionPicker&&e.answer.choices?.length&&entries.at(-1)?.id===e.id&&mode==='chat'&&<div className="ep-help-next">{e.answer.choices.map(choice=><button type="button" key={choice} disabled={busy} onClick={()=>void ask(choice)}>{choice}</button>)}</div>}
              {entries.at(-1)?.id===e.id&&mode==='chat'&&(
                e.answer.catalogOptions?.length
                  ?<CatalogChoices options={e.answer.catalogOptions} language={language} onSelect={selectName} disabled={busy} label={namesLabel}/>
                  :e.answer.cards?.some(c=>!c.detail)
                    ?<CatalogChoices options={e.answer.cards.filter(c=>!c.detail)} language={language} onSelect={selectName} disabled={busy} label={namesLabel}/>:null)}
              {entries.at(-1)?.id===e.id&&mode==='chat'&&browseRequest.current?.id===e.id&&e.answer.moreRecommendationIds?.length?
                <button className="ep-recommend-more" type="button" disabled={busy} onClick={()=>void showMore(e)}>
                  <ChevronsDown size={16} aria-hidden="true"/>{t('Показать ещё','Weitere Düfte')}
                </button>:null}
              {entries.at(-1)?.id===e.id&&browseNote&&<p className="ep-recommend-more-status" role="status">{browseNote}</p>}
              {e.answer.link&&<a className="ep-text-button" href={href(e.answer.link)} target="_blank" rel="noreferrer">{t('Открыть на сайте','Im Shop ansehen')} <ArrowUpRight size={13}/></a>}
              {(e.answer.consultationChoices||(e.answer.replyPrompt&&!e.answer.catalogOptions?.length&&!e.answer.directionPicker&&!e.answer.bottleOptions?.length))&&entries.at(-1)?.id===e.id&&
                mode!=='tracking'&&mode!=='team'&&!busy&&(
                replyFor===e.id
                  ?dictation.panelField==='inline'?null:<form className="ep-inline-reply" onSubmit={event=>{event.preventDefault();if(!dictation.panelField&&!photoFor)void ask(inlineReply);}}>
                    {photoFor==='inline'?photoPanel:<div className="ep-inline-reply-field">
                      <input ref={inlineInput} {...inlineSuggestions.input} aria-label={t('Ответ на вопрос','Antwort auf die Frage')}
                        placeholder={e.answer.consultationChoices?t('Что изменить в подборе?','Was soll sich ändern?'):t('Напишите ответ…','Antwort eingeben…')} value={inlineReply}
                        onChange={event=>{cancelDictation();setInlineReply(event.target.value);inlineSuggestions.changed();}} maxLength={assistantMessageLimit}
                        onKeyDown={event=>{if(!inlineSuggestions.handleKey(event)&&event.key==='Escape'){event.preventDefault();closeInline(true);}}}/>
                      {photoButton('inline')}
                      <DictationButton keepFocus={Boolean(inlineSuggestions.options.length)} label={dictationLabel} onClick={()=>startDictating('inline')}/>
                      <button type="submit" className="ep-primary" aria-label={t('Отправить ответ','Antwort senden')} onMouseDown={event=>{if(inlineSuggestions.options.length)event.preventDefault();}} disabled={!inlineReply.trim()}><ArrowUp size={16}/></button>
                    </div>}
                    {micStatus('inline')}
                    <NameOptions suggestions={inlineSuggestions} label={namesLabel}/>
                    <button type="button" className="ep-text-button" onClick={()=>closeInline(true)}>{t('Отмена','Abbrechen')}</button>
                  </form>
                  :<button ref={replyButton} type="button" className="ep-inline-reply-trigger" onClick={()=>openInline(e.id)}>
                    <MessageCircle size={13} aria-hidden="true"/>{e.answer.consultationChoices?t('Уточнить подбор','Auswahl verfeinern'):t('Ответить','Antworten')}
                  </button>
              )}
              {e.answer.support&&<button className="ep-text-button" type="button" onClick={()=>choose('team')}>{t('Обратиться в команду','Team kontaktieren')} <ArrowUpRight size={13}/></button>}</>}
            </div>
            {e.poll&&(()=>{const vote=e.vote??feedbackRecorded.current.get(e.id);return <div className="ep-votes" role="group" aria-label={t('Оценить ответ','Antwort bewerten')}>
              <small>{t('Ответ помог?','War die Antwort hilfreich?')}</small>
              <button type="button" className="ep-icon" aria-label={t('Полезно','Hilfreich')} aria-pressed={vote==='up'} disabled={Boolean(vote)||Boolean(votePending)} onClick={()=>void submitVote(e.id,'up')}><ThumbsUp size={14}/></button>
              <button type="button" className="ep-icon" aria-label={t('Не помогло','Nicht hilfreich')} aria-pressed={vote==='down'} disabled={Boolean(vote)||Boolean(votePending)} onClick={()=>void submitVote(e.id,'down')}><ThumbsDown size={14}/></button>
              {vote==='up'&&<small role="status">{t('Спасибо!','Danke!')}</small>}
              {vote==='down'&&<button className="ep-text-button" type="button" onClick={()=>choose('team')}>{t('Написать команде','Dem Team schreiben')}</button>}
              {voteFailed===e.id&&<small role="status">{t('Не удалось сохранить оценку. Попробуйте ещё раз.','Bewertung nicht gespeichert. Bitte erneut versuchen.')}</small>}
            </div>;})()}
            {completedAnswer===e.id&&mode==='chat'&&!busy&&<div className="ep-help-next">
              {helpDone===e.id?<small>{t('Хорошо. Если появится вопрос, я здесь.','Alles klar. Ich bin da, wenn du noch Fragen hast.')}</small>:<><small>{t('Нужна ещё помощь?','Brauchst du noch Hilfe?')}</small><button type="button" onClick={()=>inputRef.current?.focus({preventScroll:true})}>{t('Да, задать вопрос','Ja, eine Frage stellen')}</button><button type="button" onClick={()=>setHelpDone(e.id)}>{t('Нет, спасибо','Nein, danke')}</button></>}
            </div>}
          </div>)}
          {busy&&<div className="ep-msg-bot" role="status">{t('Проверяю…','Ich prüfe…')}</div>}
        </div>}
        {live&&mode==='tracking'&&<section className="ep-flow-form ep-order-overview"><div className="ep-pane-title"><Truck size={18}/><h2>{t('Отследить заказ','Bestellung verfolgen')}</h2></div><p>{t('Войди в личный кабинет и открой «Мои заказы». Данные заказа в чат вводить не нужно.','Melde dich an und öffne „Meine Bestellungen“. Gib keine Bestelldaten im Chat ein.')}</p><div className="ep-order-overview-actions"><a className="ep-text-button" href={href('profile')}>{t('Открыть личный кабинет','Mein Konto öffnen')} <ArrowUpRight size={13}/></a><button type="button" className="ep-text-button" onClick={()=>setMode('chat')}>{t('Назад к чату','Zurück zum Chat')}</button></div></section>}
        {!live&&mode==='tracking'&&<form className="ep-flow-form" onSubmit={track}>
          <div className="ep-pane-title"><Truck size={18}/><h2>{t('Отследить заказ','Bestellung verfolgen')}</h2><button className="ep-icon ep-close-flow" type="button" aria-label={t('Закрыть форму','Formular schließen')} onClick={()=>setMode('chat')}><X size={15}/></button></div>
          <p>{t('Введите номер и email, указанный при оформлении. Для теста используйте #10026, #10027 или #10028 и demo@example.com. Реальные данные не нужны.','Bestellnummer und Bestell-E-Mail eingeben. Testdaten: #10026, #10027 oder #10028 und demo@example.com. Keine echten Daten nötig.')}</p>
          <div className="ep-track-fields"><label>{t('Номер заказа','Bestellnummer')}<input value={orderNo} maxLength={14} onChange={e=>{setOrderNo(e.target.value);setTrackError(false);}} placeholder="#10026" required/></label><label>Email<input type="email" inputMode="email" autoComplete="off" maxLength={120} value={email} onChange={e=>{setEmail(e.target.value);setTrackError(false);}} placeholder={fixtureEmail} required/></label></div>
          <div className="ep-flow-actions"><button type="button" className="ep-text-button" onClick={()=>{setOrderNo('10026');setEmail(fixtureEmail);setTrackError(false);}}>{t('Подставить тестовые данные','Testdaten einsetzen')}</button><button type="submit" className="ep-primary">{t('Отследить','Verfolgen')}</button></div>
          {trackError&&<p role="alert">{t('Не нашли заказ с такой парой номера и email. Проверьте тестовые данные.','Für diese Kombination wurde keine Bestellung gefunden. Prüfe die Testdaten.')}</p>}
        </form>}
        {live&&mode==='team'&&<section className="ep-flow-form"><div className="ep-pane-title"><UsersRound size={18}/><h2>{t('Поддержка магазина','Shop-Support')}</h2></div><p>{t('Напиши нашей команде по почте. Чат не отправляет переписку автоматически.','Schreib unserem Team per E-Mail. Der Chat leitet keine Unterhaltung automatisch weiter.')}</p><a className="ep-text-button" href="mailto:europerfumeshop@gmail.com">{t('Открыть почту','E-Mail öffnen')} <ArrowUpRight size={13}/></a></section>}
        {!live&&mode==='team'&&<form className="ep-flow-form" onSubmit={e=>{e.preventDefault();if(supportNote.trim())setSimulated(true);}}>
          <div className="ep-pane-title"><UsersRound size={18}/><h2>{t('Чат с нашей командой','Chat mit unserem Team')}</h2><button className="ep-icon ep-close-flow" type="button" aria-label={t('Закрыть форму','Formular schließen')} onClick={()=>setMode('chat')}><X size={15}/></button></div>
          <p>{t('Опиши вопрос, который не решил ассистент. Это тест: сообщение не уйдёт, реальные данные не вводи.','Beschreibe, wobei der Assistent nicht helfen konnte. Dies ist ein Test; es wird nichts versendet. Keine echten Daten eingeben.')}</p>
          <textarea aria-label={t('Сообщение команде','Nachricht an das Team')} placeholder={t('Напишите сообщение…','Nachricht schreiben…')} rows={2} maxLength={400} value={supportNote} onChange={e=>{setSupportNote(e.target.value);setSimulated(false);}} required/>
          <div className="ep-flow-actions"><button type="submit" className="ep-primary" disabled={!supportNote.trim()}>{t('Проверить отправку','Senden simulieren')}</button></div>
          {simulated&&<p role="status">{t('Проверка пройдена. Письмо не отправлено.','Test abgeschlossen. Keine E-Mail gesendet.')}</p>}
        </form>}
        {mode!=='tracking'&&mode!=='team'&&<>
          {(entries.length>0||mode!=='chat')&&<div className="ep-assistant-ideas">
            <button type="button" disabled={busy} onClick={()=>void ask(t('Помогите подобрать аромат','Hilfe bei der Duftwahl'),'chat','@consultation:audience')}><Sparkles size={14}/>{t('Подобрать аромат','Duft finden')}</button>
            <button type="button" disabled={busy} onClick={()=>choose('lookup')}><Search size={14}/>{t('Найти аромат','Duft nachschlagen')}</button>
            <button type="button" disabled={busy} onClick={()=>choose('tracking')}><Truck size={14}/>{t('Отследить заказ','Bestellung verfolgen')}</button>
          </div>}
          {dictation.panelField&&<div ref={voiceDock} className="ep-voice-dock" tabIndex={-1}>{voicePanel(dictation.panelField)}</div>}
          {!replyFor&&!dictation.panelField&&<>{photoFor==='main'?<div className="ep-voice-main">{photoPanel}</div>:<form className="ep-assistant-input" onSubmit={e=>{e.preventDefault();void ask(question);}}>
            <input ref={inputRef} {...mainSuggestions.input} onKeyDown={mainSuggestions.handleKey} aria-label={t('Твой вопрос','Deine Frage')} placeholder={mode==='lookup'?t('Название или часть названия…','Duftname oder Namensfragment…'):t('Задайте любой вопрос…','Stelle deine Frage…')} value={question} onChange={e=>{cancelDictation();setQuestion(e.target.value);mainSuggestions.changed();}} maxLength={assistantMessageLimit}/>
            {!busy&&<>{photoButton('main')}<DictationButton keepFocus={Boolean(mainSuggestions.options.length)} label={dictationLabel} onClick={()=>startDictating('main')}/></>}
            <button aria-label={t('Отправить','Senden')} type="submit" onMouseDown={event=>{if(mainSuggestions.options.length)event.preventDefault();}} disabled={!question.trim()||busy}><ArrowUp size={18}/></button>
            <NameOptions suggestions={mainSuggestions} label={namesLabel}/>
          </form>}{micStatus('main')}</>}
        </>}
      </>}
      {live&&saveError&&!needsAccess&&<p className="ep-history-error" role="status">{t('Не удалось обновить историю.','Der Verlauf konnte nicht aktualisiert werden.')}</p>}
      {live?<footer className="ep-live-footer"><span>{t('Вопросы без ответа: в отчёт может попасть обезличенный фрагмент.','Unbeantwortete Fragen: Ein bereinigter Ausschnitt kann im internen Bericht erscheinen.')}</span><a href={href('data-protection')+'#duftassistent'}>{t('Конфиденциальность','Datenschutz')}</a></footer>:<footer><button type="button" className="ep-text-button" onClick={()=>{const blob=new Blob([localStorage.getItem(reviewKey)??'[]'],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='assistant-review.json';a.click();URL.revokeObjectURL(url);}}>{t('Скачать вопросы теста','Testfragen exportieren')}</button><span><Clock3 size={11}/>{t('Тест. На витрине не опубликовано.','Test. Nicht im Shop veröffentlicht.')}</span>
        <div className="ep-assistant-lang" aria-label="Language"><Link href="/ru/assistant-preview" aria-current={language==='ru'?'page':undefined}>RU</Link><Link href="/de/assistant-preview" aria-current={language==='de'?'page':undefined}>DE</Link></div>
      </footer>}
    </ChatShell>}
  </Wrapper>;
}
