import {test} from 'node:test';
import {strict as a} from 'node:assert';
import {browserSpeechEngine,combineSpeechResults,dictationFailure} from '../src/app/[locale]/assistant-preview/use-dictation';

const segment=(transcript:string,isFinal=false)=>Object.assign([{transcript}],{isFinal});
test('uses browser speech recognition or WebKit prefix, without a remote app dependency',()=>{
  class Standard {}
  class WebKit {}
  a.equal(browserSpeechEngine({SpeechRecognition:Standard,webkitSpeechRecognition:WebKit}),Standard);
  a.equal(browserSpeechEngine({webkitSpeechRecognition:WebKit}),WebKit);
  a.equal(browserSpeechEngine({}),undefined);
});
test('combines results once and allows the browser to revise interim words',()=>{
  const base='Ноты у';
  const event=(transcript:string)=>({results:[segment('флер',true),segment(transcript)]});
  a.equal(combineSpeechResults(base,event('нарко')),'Ноты у флер нарко');
  a.equal(combineSpeechResults(base,event('наркотик')),'Ноты у флер наркотик');
  a.equal(combineSpeechResults('',{results:[segment('  ')]}),'');
  a.equal(combineSpeechResults('A'.repeat(349),{results:[segment('abc')]}) .length,353);
});
test('handles permission, no-speech and network failure without clearing typed text',()=>{
  a.equal(dictationFailure('not-allowed'),'permission');
  a.equal(dictationFailure('service-not-allowed'),'permission');
  a.equal(dictationFailure('no-speech'),'no-speech');
  a.equal(dictationFailure('network'),'unavailable');
  a.equal(combineSpeechResults('Мой текст',{results:[]}),'Мой текст');
});

test('voice draft keeps original typing separate and paused time does not accumulate',async()=>{
 const {voiceDraftText,dictationSeconds}=await import('../src/app/[locale]/assistant-preview/use-dictation');
 a.equal(voiceDraftText('По нотам ', 'мускус без ванили'),'По нотам мускус без ванили');
 a.equal(dictationSeconds(2200,null,18000),2);
 a.equal(dictationSeconds(2200,18000,20000),4);
});

import {DictationCapture,type DictationClock,type SpeechEngine,type VoiceView} from '../src/app/[locale]/assistant-preview/dictation-engine';
function mockSpeech() {
  let time=0,id=0;
  const timers=new Map<number,{at:number;fn:()=>void;repeat:number}>();
  const register=(fn:()=>void,delay:number,repeat=0)=>{
    timers.set(++id,{at:time+delay,fn,repeat});return id;
  };
  const clock:DictationClock={now:()=>time,timeout:register,clearTimeout:i=>void timers.delete(i),
    interval:(fn,delay)=>register(fn,delay,delay),clearInterval:i=>void timers.delete(i)};
  function advance(ms:number){
    const until=time+ms;
    for(;;){
      const next=[...timers].filter(([,timer])=>timer.at<=until).sort(([,a],[,b])=>a.at-b.at)[0];
      if(!next)break;
      const [id,timer]=next;
      time=timer.at;
      if(timer.repeat)timer.at+=timer.repeat;
      else timers.delete(id);
      timer.fn();
    }
    time=until;
  }
  const engines:Engine[]=[];
  class Engine implements SpeechEngine{
    lang='';continuous=false;interimResults=false;maxAlternatives=0;
    onstart:SpeechEngine['onstart']=null;onend:SpeechEngine['onend']=null;
    onresult:SpeechEngine['onresult']=null;onerror:SpeechEngine['onerror']=null;
    stops=0;aborts=0;
    constructor(){engines.push(this);}
    start(){this.onstart?.();}
    stop(){this.stops++;}
    abort(){this.aborts++;}
    hear(results:Parameters<NonNullable<SpeechEngine['onresult']>>[0]['results'],resultIndex=0){
      this.onresult?.({results,resultIndex});
    }
    end(){this.onend?.();}
    fail(error:string){this.onerror?.({error});}
  }
  let view:VoiceView|null=null;
  const machine=new DictationCapture('ru',Engine,clock,next=>{view=next;});
  return {advance,engines,machine,view:()=>view};
}

test('joins separate recognizer rounds and awaits a delayed final before the explicit send',()=>{
  const {advance,engines,machine,view}=mockSpeech();
  machine.start('main','Раньше');
  const first=engines[0];
  a.equal(first.continuous,true);
  first.hear([segment('я не знаю')]);first.end();
  advance(350);
  first.hear([segment('я не знаю точное название',true)]);
  advance(550);
  a.equal(engines.length,2);
  a.equal(view()?.status,'listening');
  a.equal(view()?.transcript,'я не знаю точное название');
  const second=engines[1];
  second.hear([segment('я пользовался вроде бы')]);
  const sent:string[]=[];
  machine.send(text=>sent.push(text));
  a.equal(second.stops,1);
  a.deepEqual(sent,[]);
  second.end();
  advance(400);
  second.hear([segment('я пользовался вроде бы синим Versace',true)]);
  advance(550);
  a.deepEqual(sent,['Раньше я не знаю точное название я пользовался вроде бы синим Versace']);
  a.equal(view(),null);
  a.equal(engines.length,2);
});

test('final segments survive interim revisions and missing entries; a pause never sends automatically',()=>{
  const {advance,engines,machine,view}=mockSpeech();
  machine.start('inline','');
  const first=engines[0];
  first.hear([segment('я не знаю',true),segment('но я помню')]);
  first.hear([segment('я не знаю',true),segment('но я пользовался')],1);
  a.equal(view()?.transcript,'я не знаю но я пользовался');
  first.hear([]);
  a.equal(view()?.transcript,'я не знаю');
  first.hear([segment('я не знаю',true),segment('но я пользовался',true)],1);
  machine.pause();first.end();advance(600);
  a.equal(view()?.status,'paused');
  a.equal(view()?.transcript,'я не знаю но я пользовался');
  a.equal(engines.length,1);
  machine.resume();
  engines[1].hear([segment('синим ароматом',true)]);
  machine.pause();engines[1].end();advance(600);
  a.equal(view()?.transcript,'я не знаю но я пользовался синим ароматом');
  a.equal(view()?.field,'inline');
});

test('recovers once from empty automatic ends and preserves the draft if a restart fails',()=>{
  const {advance,engines,machine,view}=mockSpeech();
  machine.start('main','');
  engines[0].hear([segment('синий флакон',true)]);
  engines[0].end();advance(550);
  engines[1].fail('no-speech');advance(550);
  a.equal(engines.length,3);
  engines[2].fail('not-allowed');advance(4000);
  a.equal(engines.length,3);
  a.equal(view()?.status,'paused');
  a.equal(view()?.transcript,'синий флакон');
  machine.start('main','');
  engines[3].end();advance(550);
  engines[4].end();advance(550);
  a.equal(view()?.status,'no-speech');
  a.equal(engines.length,5);
});

test('cancel aborts capture and drops a queued explicit send without affecting a new draft',()=>{
  const {advance,engines,machine,view}=mockSpeech();
  machine.start('main','existing text');
  const first=engines[0];
  first.hear([segment('discard me')]);
  let sent=false;
  machine.send(()=>{sent=true;});
  machine.cancel();
  first.end();advance(5000);
  a.equal(sent,false);
  a.equal(first.aborts,1);
  machine.start('inline','new');
  engines[1].hear([segment('draft')]);
  let stashed='';
  machine.stash((field,text)=>{a.equal(field,'inline');stashed=text;});
  a.equal(stashed,'new draft');
  a.equal(view(),null);
});

test('does not drop the name at the end of a long spoken draft',()=>{
 const {advance,engines,machine,view}=mockSpeech();
 machine.start('main','');
 const long='Я пока не могу точно описать то, что мне подходило. '.repeat(8)+'Это был синий Versace Dylan Blue.';
 engines[0].hear([segment(long,true)]);
 a.equal(view()?.transcript,long);
 const sent:string[]=[];
 machine.send(v=>sent.push(v));engines[0].end();advance(600);
 a.deepEqual(sent,[long]);
});

test('overlong spoken drafts pause without being sent, preserve the ending, and can be shortened',()=>{
 const {advance,engines,machine,view}=mockSpeech();
 machine.start('inline','');
 const long='Фрагмент '.repeat(120)+'Versace Dylan Blue';
 engines[0].hear([segment(long,true)]);
 engines[0].end();advance(600);
 a.equal(view()?.status,'paused');
 a.equal(view()?.tooLong,true);
 a.equal(view()?.canSend,false);
 a.equal(view()?.transcript,long);
 const sent:string[]=[];
 machine.send(text=>sent.push(text));a.equal(sent.length,0);
 machine.edit('Versace Dylan Blue');machine.send(text=>sent.push(text));
 a.deepEqual(sent,['Versace Dylan Blue']);
});

test('iPhone and desktop-mode iPad use keyboard dictation; desktop computers keep the voice panel',async()=>{
 const {prefersSystemDictation}=await import('../src/app/[locale]/assistant-preview/dictation-engine');
 a.equal(prefersSystemDictation({userAgent:'Mozilla/5.0 (iPhone) CriOS',platform:'iPhone',maxTouchPoints:5}),true);
 a.equal(prefersSystemDictation({userAgent:'Mozilla/5.0 (Macintosh) Safari',platform:'MacIntel',maxTouchPoints:5}),true);
 a.equal(prefersSystemDictation({userAgent:'Mozilla/5.0 (Macintosh) Safari',platform:'MacIntel',maxTouchPoints:0}),false);
 a.equal(prefersSystemDictation({userAgent:'Mozilla/5.0 (Linux; Android) Chrome',platform:'Linux',maxTouchPoints:5}),false);
});

test('interruption is distinguishable from a manual pause, and keeps the text',()=>{
 const {advance,engines,machine,view}=mockSpeech();
 machine.start('main','');
 engines[0].hear([segment('я помню Versace',true)]);
 engines[0].fail('network');
 a.equal(view()?.status,'paused');
 a.equal(view()?.interrupted,true);
 a.equal(view()?.transcript,'я помню Versace');
 machine.resume();
 machine.pause();engines[1].end();advance(600);
 a.equal(view()?.status,'paused');
 a.equal(view()?.interrupted,undefined);
});
