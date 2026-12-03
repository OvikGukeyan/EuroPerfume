'use client';
import {useCallback,useEffect,useRef,useState} from 'react';

export type DictationField='main'|'inline';
export type DictationStatus='starting'|'listening'|'finishing'|'unsupported'|'permission'|'no-speech'|'unavailable';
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

export function combineSpeechResults(base:string,event:ResultEvent,max=350):string{
  const speech=Array.from(event.results,result=>result[0]?.transcript?.trim()??'').filter(Boolean).join(' ');
  return [base.trimEnd(),speech].filter(Boolean).join(' ').slice(0,max);
}

export function dictationFailure(reason:string):DictationStatus{
  if(reason==='not-allowed'||reason==='service-not-allowed')return 'permission';
  if(reason==='no-speech'||reason==='nomatch')return 'no-speech';
  return 'unavailable';
}

type VisibleState={field:DictationField;status:DictationStatus};
type Active={engine:SpeechEngine;field:DictationField;heard:boolean;deadline:number;finishTimeout:number};
export function useDictation(language:'ru'|'de'){
  const [state,setState]=useState<VisibleState|null>(null);
  const active=useRef<Active|null>(null);
  const detach=useCallback((session:Active,abort:boolean)=>{
    if(active.current===session)active.current=null;
    window.clearTimeout(session.deadline);window.clearTimeout(session.finishTimeout);
    const engine=session.engine;
    engine.onstart=null;engine.onend=null;engine.onresult=null;engine.onerror=null;
    if(abort)try{engine.abort();}catch{/* Already ended. */}
  },[]);
  const cancel=useCallback(()=>{
    if(active.current)detach(active.current,true);
    setState(null);
  },[detach]);
  useEffect(()=>()=>{if(active.current)detach(active.current,true);},[detach]);
  function stop(){
    const session=active.current;
    if(!session)return;
    if(session.finishTimeout)return;
    setState({field:session.field,status:'finishing'});
    window.clearTimeout(session.deadline);
    session.finishTimeout=window.setTimeout(()=>{
      if(active.current!==session)return;
      detach(session,true);
      setState(session.heard?null:{field:session.field,status:'no-speech'});
    },2200);
    try{session.engine.stop();}catch{detach(session,true);setState({field:session.field,status:'unavailable'});}
  }
  function toggle(field:DictationField,base:string,onText:(value:string)=>void){
    if(active.current?.field===field){stop();return;}
    if(active.current)detach(active.current,true);
    const Engine=browserSpeechEngine(window);
    if(!Engine){setState({field,status:'unsupported'});return;}
    try{
      const engine=new Engine();
      // Safari's WebKit implementation favors a single utterance.
      engine.lang=language==='ru'?'ru-RU':'de-DE';
      engine.continuous=false;
      engine.interimResults=true;
      engine.maxAlternatives=1;
      const session:Active={engine,field,heard:false,deadline:0,finishTimeout:0};
      active.current=session;
      const watchdog=(ms:number)=>{
        window.clearTimeout(session.deadline);
        if(session.finishTimeout)return;
        session.deadline=window.setTimeout(()=>{
          if(active.current!==session)return;
          if(session.heard){stop();return;}
          // Some mobile implementations stall without sending an error or end.
          detach(session,true);
          setState({field,status:'no-speech'});
        },ms);
      };
      engine.onstart=()=>{
        if(active.current!==session||session.finishTimeout)return;
        setState({field,status:'listening'});
        watchdog(16_000);
      };
      engine.onresult=event=>{
        if(active.current!==session)return;
        const transcript=combineSpeechResults('',event);
        if(transcript){session.heard=true;watchdog(12_000);onText(combineSpeechResults(base,event));}
      };
      engine.onerror=event=>{
        if(active.current!==session)return;
        detach(session,true);
        setState({field,status:dictationFailure(event.error)});
      };
      engine.onend=()=>{
        if(active.current!==session)return;
        detach(session,false);
        setState(session.heard?null:{field,status:'no-speech'});
      };
      setState({field,status:'starting'});
      watchdog(10_000);
      engine.start();
    }catch{
      if(active.current)detach(active.current,true);
      setState({field,status:'unavailable'});
    }
  }
  return {state,activeField:state&&['starting','listening','finishing'].includes(state.status)?state.field:null,cancel,stop,toggle};
}
