import {test} from 'node:test';
import {strict as a} from 'node:assert';
import {keepChatElementVisible,positionChatAboveKeyboard} from '../src/app/[locale]/assistant-preview/chat-viewport';

const base={layoutHeight:770,visibleHeight:770,top:0,scale:1,beforeEditing:770,editing:true};

test('iOS chat stays above the keyboard, including when Safari offsets its viewport',()=>{
 a.deepEqual(positionChatAboveKeyboard({...base,visibleHeight:438}),{height:438,bottom:332});
 a.deepEqual(positionChatAboveKeyboard({...base,visibleHeight:438,top:47}),{height:438,bottom:285});
 a.deepEqual(positionChatAboveKeyboard({...base,visibleHeight:438,top:380}),{height:438,bottom:0});
});

test('layout resizing requires no extra bottom offset and toolbars or zoom do not emulate the keyboard',()=>{
 a.deepEqual(positionChatAboveKeyboard({...base,layoutHeight:438,visibleHeight:438}),{height:438,bottom:0});
 a.equal(positionChatAboveKeyboard({...base,visibleHeight:720}),null);
 a.equal(positionChatAboveKeyboard({...base,visibleHeight:435,editing:false}),null);
 a.equal(positionChatAboveKeyboard({...base,visibleHeight:435,scale:1.2}),null);
 a.equal(positionChatAboveKeyboard(base),null);
});

test('focus visibility scrolls only the chat container',()=>{
 const scroll={scrollTop:100,getBoundingClientRect:()=>({top:200,bottom:430})};
 const node=(top:number,bottom:number)=>({getBoundingClientRect:()=>({top,bottom})}) as HTMLElement;
 const parent=scroll as unknown as HTMLElement;
 keepChatElementVisible(parent,node(406,448),6);
 a.equal(scroll.scrollTop,124);
 keepChatElementVisible(parent,node(162,185),6);
 a.equal(scroll.scrollTop,80);
 keepChatElementVisible(parent,node(255,320),6);
 a.equal(scroll.scrollTop,80);
});
