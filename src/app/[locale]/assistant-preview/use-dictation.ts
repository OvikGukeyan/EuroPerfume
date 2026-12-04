'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {browserSpeechEngine,DictationCapture,isDictationPanelStatus,type DictationField,type VoiceView} from './dictation-engine';

export {browserSpeechEngine,combineSpeechResults,dictationFailure,dictationSeconds,isDictationPanelStatus,voiceDraftText} from './dictation-engine';
export type {DictationField,DictationStatus} from './dictation-engine';

export function useDictation(language:'ru'|'de'){
  const [state,setState]=useState<VoiceView|null>(null);
  const capture=useRef<DictationCapture|null>(null);
  const cancel=useCallback(()=>capture.current?.cancel(),[]);
  useEffect(()=>()=>{capture.current?.dispose();},[]);

  function start(field:DictationField,base:string){
    capture.current?.dispose();
    capture.current=new DictationCapture(language,browserSpeechEngine(window),{
      now:()=>performance.now(),
      timeout:(fn,delay)=>window.setTimeout(fn,delay),
      clearTimeout:id=>window.clearTimeout(id),
      interval:(fn,delay)=>window.setInterval(fn,delay),
      clearInterval:id=>window.clearInterval(id),
    },setState);
    capture.current.start(field,base);
  }
  const panelField=state&&isDictationPanelStatus(state.status)?state.field:null;
  return {state,panelField,cancel,start,
    pause:()=>capture.current?.pause(),
    resume:()=>capture.current?.resume(),
    edit:(value:string)=>capture.current?.edit(value),
    send:(callback:(text:string)=>void)=>capture.current?.send(callback),
    stash:(onDraft:(field:DictationField,value:string)=>void)=>capture.current?.stash(onDraft),
  };
}
