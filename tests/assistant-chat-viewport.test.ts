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

test('mobile modal locks the body at the current storefront position and restores inline styles and scroll',async()=>{
 const {lockChatBackground}=await import('../src/app/[locale]/assistant-preview/chat-viewport');
 const values=new Map<string,[string,string]>([['position',['relative','important']],['overflow',['auto','']],['color',['black','']]]);
 const scrolls:ScrollToOptions[]=[];
 const body={style:{
  getPropertyValue:(k:string)=>values.get(k)?.[0]??'',
  getPropertyPriority:(k:string)=>values.get(k)?.[1]??'',
  setProperty:(k:string,v:string,p='')=>values.set(k,[v,p]),
  removeProperty:(k:string)=>values.delete(k),
 }} as unknown as HTMLElement;
 const restore=lockChatBackground(body,{scrollX:22,scrollY:670,scrollTo:((p:ScrollToOptions)=>scrolls.push(p)) as Window['scrollTo']});
 a.deepEqual(values.get('position'),['fixed','']);
 a.deepEqual(values.get('top'),['-670px','']);
 a.deepEqual(values.get('left'),['-22px','']);
 a.deepEqual(values.get('overflow'),['hidden','']);
 restore();restore();
 a.deepEqual(values.get('position'),['relative','important']);
 a.deepEqual(values.get('overflow'),['auto','']);
 a.deepEqual(values.get('color'),['black','']);
 a.equal(values.has('top'),false);
 a.equal(values.has('width'),false);
 a.deepEqual(scrolls,[{left:22,top:670,behavior:'instant'}]);
});

test('latest photo picker is anchored at its heading instead of clipping the tops of the photos',async()=>{
 const {scrollTopForPhotoPicker}=await import('../src/app/[locale]/assistant-preview/chat-viewport');
 a.equal(scrollTopForPhotoPicker(240,600,200,250,205),189);
 a.equal(scrollTopForPhotoPicker(0,170,200,250,270),0);
 a.equal(scrollTopForPhotoPicker(0,600,200,250,730),400);
});
