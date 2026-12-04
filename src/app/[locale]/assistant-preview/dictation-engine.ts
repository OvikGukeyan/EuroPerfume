import {assistantMessageLimit,dictationDraftLimit} from '@/src/shared/lib/assistant-input-limits';

export type DictationField='main'|'inline';
export type DictationStatus='starting'|'listening'|'finishing'|'paused'|'unsupported'|'permission'|'no-speech'|'unavailable';
type SpeechCandidate={transcript:string};
type SpeechSegment=ArrayLike<SpeechCandidate>&{isFinal:boolean};
type ResultEvent={results:ArrayLike<SpeechSegment>;resultIndex?:number};
export type SpeechEngine={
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
// Browsers on Apple mobile devices can suspend Web Speech independently of
// the page, including desktop-mode iPad and alternate browsers on iOS.
export function prefersSystemDictation(device:{userAgent:string;platform:string;maxTouchPoints:number}):boolean{
  return /iPhone|iPad|iPod/iu.test(device.userAgent)||/^(?:iPhone|iPad|iPod)$/iu.test(device.platform)
    ||(device.platform==='MacIntel'&&device.maxTouchPoints>1);
}
const join=(a:string,b:string,max=dictationDraftLimit)=>[a.trimEnd(),b.trimStart()].filter(Boolean).join(' ').slice(0,max);
export function combineSpeechResults(base:string,event:ResultEvent,max=dictationDraftLimit):string{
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

export type VoiceView={field:DictationField;status:DictationStatus;elapsed:number;transcript:string;canSend:boolean;tooLong:boolean;interrupted?:boolean};
type Draft={field:DictationField;base:string;done:string;elapsed:number;started:number|null};
type Round={engine:SpeechEngine;finals:Map<number,string>;partial:string;started:boolean;ended:boolean;
  idle:number;finish:number;settle:number;closing:boolean};
export type DictationClock={
  now:()=>number;timeout:(fn:()=>void,ms:number)=>number;clearTimeout:(id:number)=>void;
  interval:(fn:()=>void,ms:number)=>number;clearInterval:(id:number)=>void;
};
const finalGraceMs=550;
const stopLimitMs=2200;
const maxListeningMs=90_000;
const maxRounds=48;

// Wrap individual recognizer sessions in one user-started dictation. WebKit
// can end a session at a brief speech pause even with continuous=true.
export class DictationCapture{
  private draft:Draft|null=null;
  private round:Round|null=null;
  private ticker=0;
  private running=false;
  private attempt=0;
  private emptyRounds=0;
  private limit=0;
  private interrupted=false;
  private sendAfterStop:((text:string)=>void)|undefined;
  constructor(private readonly language:'ru'|'de',private readonly Engine:SpeechEngineConstructor|undefined,
    private readonly clock:DictationClock,private readonly publish:(view:VoiceView|null)=>void){}

  private text(r=this.round){
    const committed=r?[...r.finals].sort(([a],[b])=>a-b).map(([,s])=>s).join(' '):'';
    return join(join(this.draft?.done??'',committed),r?.partial??'');
  }
  private elapsed(){
    const d=this.draft;
    return !d?0:d.elapsed+(d.started===null?0:Math.max(0,this.clock.now()-d.started));
  }
  private view(status:DictationStatus){
    if(!this.draft)return;
    const transcript=this.text(),tooLong=voiceDraftText(this.draft.base,transcript).length>assistantMessageLimit;
    this.publish({field:this.draft.field,status,elapsed:Math.floor(this.elapsed()/1000),transcript,
      canSend:Boolean(transcript.trim())&&!tooLong,tooLong,...this.interrupted&&{interrupted:true}});
  }
  private clearClock(){
    const d=this.draft;
    this.clock.clearInterval(this.ticker);
    if(d){d.elapsed=this.elapsed();d.started=null;}
  }
  private detach(r:Round,abort=false){
    if(this.round===r)this.round=null;
    this.clock.clearTimeout(r.idle);this.clock.clearTimeout(r.finish);this.clock.clearTimeout(r.settle);
    r.engine.onstart=null;r.engine.onend=null;r.engine.onresult=null;r.engine.onerror=null;
    if(abort)try{r.engine.abort();}catch{/* Already ended. */}
  }
  private pauseOrSend(error?:DictationStatus){
    if(error)this.interrupted=true;
    this.running=false;this.clearClock();
    const d=this.draft;
    if(!d)return;
    const callback=this.sendAfterStop;
    this.sendAfterStop=undefined;
    if(callback&&d.done.trim()&&voiceDraftText(d.base,d.done).length<=assistantMessageLimit){
      const text=voiceDraftText(d.base,d.done);
      this.draft=null;this.publish(null);callback(text);return;
    }
    if(error&&!d.done.trim()){
      this.view(error);this.draft=null;return;
    }
    this.view('paused');
  }
  private complete(r:Round,continueListening:boolean,{abort=false,error}: {abort?:boolean;error?:DictationStatus}={}){
    const d=this.draft;
    if(this.round!==r||!d)return;
    const gotWords=Boolean(r.finals.size||r.partial.trim());
    this.emptyRounds=gotWords?0:this.emptyRounds+1;
    d.done=this.text(r);
    this.detach(r,abort);
    if(continueListening&&this.running&&!r.closing&&this.elapsed()<this.limit&&this.attempt<maxRounds&&this.emptyRounds<2){
      this.openRound();return;
    }
    if(!r.closing)this.interrupted=true;
    this.pauseOrSend(error??(!d.done&&!r.closing?'no-speech':undefined));
  }
  private arm(r:Round,ms:number){
    this.clock.clearTimeout(r.idle);
    if(r.closing||r.ended)return;
    r.idle=this.clock.timeout(()=>{
      if(this.round!==r)return;
      if(this.text().trim())this.stop(true);
      else this.complete(r,false,{abort:true,error:'no-speech'});
    },ms);
  }
  private openRound(){
    if(!this.draft||!this.Engine)return;
    let r:Round|undefined;
    try{
      const engine=new this.Engine();
      r={engine,finals:new Map(),partial:'',started:false,ended:false,idle:0,finish:0,settle:0,closing:false};
      const current=r;
      this.round=current;this.attempt+=1;
      engine.lang=this.language==='ru'?'ru-RU':'de-DE';
      engine.continuous=true;engine.interimResults=true;engine.maxAlternatives=1;
      engine.onstart=()=>{
        if(this.round!==current||current.closing||current.ended)return;
        current.started=true;this.view('listening');this.arm(current,16_000);
      };
      engine.onresult=(event)=>{
        if(this.round!==current)return;
        // Final results remain immutable in the Web Speech API. A shorter
        // interim array must not erase a prefix that was already finalized.
        current.started=true;
        const heard=Array.from(event.results);
        const first=Number.isInteger(event.resultIndex)?Math.max(0,event.resultIndex!):0;
        heard.forEach((result,index)=>{
          const text=result[0]?.transcript?.trim();
          if(index>=first&&result.isFinal&&text)current.finals.set(index,text);
        });
        current.partial=heard.flatMap((result,index)=>result.isFinal||current.finals.has(index)
          ?[]:[result[0]?.transcript?.trim()??'']).filter(Boolean).join(' ');
        this.arm(current,12_000);
        this.view(current.closing?'finishing':'listening');
        // On Safari a final result can arrive just after the end event.
        if(current.ended)this.settle(current);
        if(!current.closing&&voiceDraftText(this.draft?.base??'',this.text()).length>assistantMessageLimit)this.stop();
      };
      engine.onend=()=>{
        if(this.round!==current)return;
        current.ended=true;this.clock.clearTimeout(current.idle);this.settle(current);
      };
      engine.onerror=({error})=>{
        if(this.round!==current)return;
        if(current.closing&&(error==='aborted'||error==='no-speech')){
          current.ended=true;this.settle(current);return;
        }
        // A brief silence is a recoverable boundary after recognized text.
        if((error==='no-speech'||error==='nomatch')&&(current.started||this.text().trim())){
          current.ended=true;this.clock.clearTimeout(current.idle);this.settle(current);return;
        }
        this.complete(current,false,{abort:true,error:dictationFailure(error)});
      };
      this.view('starting');this.arm(current,10_000);engine.start();
    }catch{
      if(r&&this.round===r)this.complete(r,false,{abort:true,error:'unavailable'});
      else if(this.running)this.pauseOrSend('unavailable');
    }
  }
  private settle(r:Round){
    this.clock.clearTimeout(r.settle);
    r.settle=this.clock.timeout(()=>this.complete(r,true,{abort:!r.ended}),finalGraceMs);
  }
  private stop(interrupted=false){
    if(interrupted)this.interrupted=true;
    this.running=false;this.clearClock();
    const r=this.round;
    if(!r){this.pauseOrSend();return;}
    if(r.closing)return;
    r.closing=true;
    this.clock.clearTimeout(r.idle);
    this.view('finishing');
    r.finish=this.clock.timeout(()=>this.complete(r,false,{abort:!r.ended}),stopLimitMs);
    if(r.ended){this.settle(r);return;}
    try{r.engine.stop();}catch{
      // Stop can throw while WebKit is between recognition sessions. Keep
      // any transcript already delivered and give pending callbacks time.
      this.settle(r);
    }
  }
  private begin(){
    const d=this.draft;
    if(!d)return;
    if(!this.Engine){this.view('unsupported');this.draft=null;return;}
    this.running=true;this.interrupted=false;this.attempt=0;this.emptyRounds=0;this.limit=d.elapsed+maxListeningMs;d.started=this.clock.now();
    this.ticker=this.clock.interval(()=>{
      if(!this.running)return;
      if(this.elapsed()>=this.limit){this.stop(true);return;}
      this.view(this.round?.started?'listening':'starting');
    },250);
    this.openRound();
  }
  start(field:DictationField,base:string){
    this.dispose();
    this.draft={field,base,done:'',elapsed:0,started:null};
    this.begin();
  }
  pause(){if(this.round)this.stop();}
  resume(){if(this.draft&&!this.round)this.begin();}
  edit(value:string){
    if(!this.draft)return;
    if(this.round)this.detach(this.round,true);
    this.running=false;this.clearClock();
    this.sendAfterStop=undefined;
    this.interrupted=false;this.draft.done=value.slice(0,dictationDraftLimit);this.view('paused');
  }
  send(callback:(text:string)=>void){
    if(!this.draft||!this.text().trim()||voiceDraftText(this.draft.base,this.text()).length>assistantMessageLimit)return;
    this.sendAfterStop=callback;
    if(this.round)this.stop();
    else this.pauseOrSend();
  }
  stash(onDraft:(field:DictationField,value:string)=>void){
    if(this.draft&&this.text().trim())onDraft(this.draft.field,voiceDraftText(this.draft.base,this.text()));
    this.cancel();
  }
  dispose(){
    if(this.round)this.detach(this.round,true);
    this.running=false;this.clearClock();this.draft=null;this.interrupted=false;this.sendAfterStop=undefined;
  }
  cancel(){this.dispose();this.publish(null);}
}
