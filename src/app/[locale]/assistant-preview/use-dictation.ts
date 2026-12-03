'use client';
import {useCallback,useEffect,useRef,useState} from 'react';

export type DictationField='main'|'inline';
export type DictationStatus='starting'|'listening'|'finishing'|'paused'|'unsupported'|'permission'|'no-speech'|'unavailable';
type SpeechCandidate={transcript:string};
type SpeechSegment=ArrayLike<SpeechCandidate>&{isFinal:boolean};
type ResultEvent={results:ArrayLike<SpeechSegment>};
type SpeechEngine={
  lang:string; continuous:boolean; interimResults:boolean; maxAlternatives:number;
  onstart:(()=>void)|null; onend:(()=>void)|null;
  onresult:((event:ResultEvent)=>void)|null; onerror:((event:{error:string})=>void)|null;
  start:()=>void; stop:()=>void; abort:()=>void;
};
type SpeechEngineConstructor=new()=>SpeechEngine;

export function browserSpeechEngine(scope:unknown):SpeechEngineConstructor|undefined{
  const w=scope as {SpeechRecognition?:SpeechEngineConstructor;webkitSpeechRecognition?:SpeechEngineConstructor}|null;
  return w?.SpeechRecognition??w?.webkitSpeechRecognition;
}
const join=(a:string,b:string,max=350)=>[a.trimEnd(),b.trimStart()].filter(Boolean).join(' ').slice(0,max);
export function combineSpeechResults(base:string,event:ResultEvent,max=350):string{
  return join(base,Array.from(event.results,result=>result[0]?.transcript?.trim()??'').filter(Boolean).join(' '),max);
}
export function dictationFailure(reason:string):DictationStatus{
  if(reason==='not-allowed'||reason==='service-not-allowed')return 'permission';
  if(reason==='no-speech'||reason==='nomatch')return 'no-speech';
  return 'unavailable';
}
export const isDictationPanelStatus=(status:DictationStatus):status is 'starting'|'listening'|'finishing'|'paused'=>
  status==='starting'||status==='listening'||status==='finishing'||status==='paused';
export const voiceDraftText=(base:string,transcript:string)=>join(base,transcript);
export const dictationSeconds=(elapsed:number,started:number|null,now:number)=>Math.floor((elapsed+(started===null?0:Math.max(0,now-started)))/1000);

type VoiceView={field:DictationField;status:DictationStatus;elapsed:number;transcript:string;canSend:boolean};
type Draft={field:DictationField;base:string;done:string;partial:string;elapsed:number;started:number|null};
type Active={engine:SpeechEngine;draft:Draft;deadline:number;finishTimeout:number;ticker:number;send?: (text:string)=>void};
const transcriptOf=(draft:Draft)=>join(draft.done,draft.partial);
const viewOf=(draft:Draft,status:DictationStatus):VoiceView=>{
  const transcript=transcriptOf(draft);
  return {field:draft.field,status,elapsed:dictationSeconds(draft.elapsed,draft.started,performance.now()),transcript,canSend:Boolean(transcript.trim())};
};

export function useDictation(language:'ru'|'de'){
  const [state,setState]=useState<VoiceView|null>(null);
  const draftRef=useRef<Draft|null>(null);
  const active=useRef<Active|null>(null);
  const detach=useCallback((session:Active,abort:boolean)=>{
    if(active.current===session)active.current=null;
    const d=session.draft;
    if(d.started!==null){d.elapsed+=Math.max(0,performance.now()-d.started);d.started=null;}
    window.clearTimeout(session.deadline);window.clearTimeout(session.finishTimeout);window.clearInterval(session.ticker);
    const engine=session.engine;
    engine.onstart=null;engine.onend=null;engine.onresult=null;engine.onerror=null;
    if(abort)try{engine.abort();}catch{/* Already ended. */}
  },[]);
  const cancel=useCallback(()=>{
    if(active.current)detach(active.current,true);
    draftRef.current=null;setState(null);
  },[detach]);
  useEffect(()=>()=>{if(active.current)detach(active.current,true);},[detach]);

  function finish(session:Active,{abort=false,error}: {abort?:boolean;error?:DictationStatus}={}){
    if(active.current!==session)return;
    const d=session.draft;
    detach(session,abort);
    d.done=transcriptOf(d);d.partial='';
    if(session.send&&d.done.trim()){
      const text=voiceDraftText(d.base,d.done);
      draftRef.current=null;setState(null);session.send(text);return;
    }
    if(error&&!d.done.trim()&&!session.finishTimeout){draftRef.current=null;setState(viewOf(d,error));return;}
    setState(viewOf(d,'paused'));
  }
  function stop(session:Active){
    if(session.finishTimeout)return;
    window.clearTimeout(session.deadline);window.clearInterval(session.ticker);
    if(session.draft.started!==null){
      session.draft.elapsed+=Math.max(0,performance.now()-session.draft.started);
      session.draft.started=null;
    }
    setState(viewOf(session.draft,'finishing'));
    session.finishTimeout=window.setTimeout(()=>finish(session,{abort:true}),2200);
    try{session.engine.stop();}catch{finish(session,{abort:true});}
  }
  function begin(draft:Draft){
    const Engine=browserSpeechEngine(window);
    if(!Engine){draftRef.current=null;setState(viewOf(draft,'unsupported'));return;}
    try{
      const engine=new Engine();
      engine.lang=language==='ru'?'ru-RU':'de-DE';
      engine.continuous=false;
      engine.interimResults=true;
      engine.maxAlternatives=1;
      const session:Active={engine,draft,deadline:0,finishTimeout:0,ticker:0};
      draftRef.current=draft;active.current=session;
      const watchdog=(ms:number)=>{
        window.clearTimeout(session.deadline);
        if(session.finishTimeout)return;
        session.deadline=window.setTimeout(()=>{
          if(active.current!==session)return;
          if(draft.partial.trim()){stop(session);return;}
          // Some mobile implementations stall without sending any events.
          finish(session,{abort:true,error:'no-speech'});
        },ms);
      };
      engine.onstart=()=>{
        if(active.current!==session||session.finishTimeout)return;
        draft.started=performance.now();
        setState(viewOf(draft,'listening'));watchdog(16_000);
        session.ticker=window.setInterval(()=>{
          if(active.current!==session||session.finishTimeout)return;
          const view=viewOf(draft,'listening');setState(view);
          if(view.elapsed>=90)stop(session);
        },250);
      };
      engine.onresult=event=>{
        if(active.current!==session)return;
        const text=combineSpeechResults('',event);
        if(!text)return;
        draft.partial=text;watchdog(12_000);
        setState(viewOf(draft,session.finishTimeout?'finishing':'listening'));
      };
      engine.onerror=event=>finish(session,{abort:true,error:dictationFailure(event.error)});
      engine.onend=()=>finish(session,{error:!draft.partial&&!session.finishTimeout?'no-speech':undefined});
      setState(viewOf(draft,'starting'));watchdog(10_000);engine.start();
    }catch{
      if(active.current)finish(active.current,{abort:true,error:'unavailable'});
      else {draftRef.current=null;setState(viewOf(draft,'unavailable'));}
    }
  }
  function start(field:DictationField,base:string){
    if(active.current)detach(active.current,true);
    begin({field,base,done:'',partial:'',elapsed:0,started:null});
  }
  function pause(){if(active.current)stop(active.current);}
  function resume(){if(draftRef.current&&!active.current)begin(draftRef.current);}
  function edit(value:string){
    const d=draftRef.current;
    if(!d)return;
    if(active.current)detach(active.current,true);
    d.done=value.slice(0,350);d.partial='';setState(viewOf(d,'paused'));
  }
  function send(callback:(text:string)=>void){
    const d=draftRef.current;
    if(!d||!transcriptOf(d).trim())return;
    if(active.current){active.current.send=callback;stop(active.current);return;}
    const text=voiceDraftText(d.base,d.done);
    cancel();callback(text);
  }
  function stash(onDraft:(field:DictationField,value:string)=>void){
    const d=draftRef.current;
    if(d&&transcriptOf(d).trim())onDraft(d.field,voiceDraftText(d.base,transcriptOf(d)));
    cancel();
  }
  const panelField=state&&isDictationPanelStatus(state.status)?state.field:null;
  return {state,panelField,cancel,start,pause,resume,edit,send,stash};
}
