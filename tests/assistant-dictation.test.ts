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
  a.equal(combineSpeechResults('A'.repeat(349),{results:[segment('abc')]}) .length,350);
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
