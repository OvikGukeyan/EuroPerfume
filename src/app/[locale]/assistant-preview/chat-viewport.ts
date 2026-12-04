type ViewportInput={
  layoutHeight:number; visibleHeight:number; top:number; scale:number;
  beforeEditing:number; editing:boolean;
};

export function positionChatAboveKeyboard({layoutHeight,visibleHeight,top,scale,beforeEditing,editing}:ViewportInput){
  // Browser chrome changes are smaller. In Android's resize-both mode,
  // the pre-focus height still reveals the keyboard when the layout shrinks too.
  if(!editing||Math.abs(scale-1)>0.05||!Number.isFinite(visibleHeight)||visibleHeight<=0
    ||Math.max(layoutHeight,beforeEditing)-visibleHeight<100)return null;
  return {height:Math.floor(visibleHeight),bottom:Math.ceil(Math.max(0,layoutHeight-visibleHeight-Math.max(0,top)))};
}

export function keepChatElementVisible(parent:HTMLElement,child:HTMLElement,padding=6){
  const bounds=parent.getBoundingClientRect();
  const inner=child.getBoundingClientRect();
  if(inner.bottom>bounds.bottom-padding)parent.scrollTop+=inner.bottom-bounds.bottom+padding;
  else if(inner.top<bounds.top+padding)parent.scrollTop+=inner.top-bounds.top-padding;
}

export const mobileChatMedia='(max-width: 760px), (max-width: 1024px) and (pointer: coarse)';

const lockedStyles=['position','top','left','width','overflow'] as const;
// WebKit can pan the document underneath a modal even with root overflow
// hidden. Fixing the body preserves the page position without preventing
// native scrolling or text entry inside the dialog's top layer.
export function lockChatBackground(body:HTMLElement,viewport:Pick<Window,'scrollX'|'scrollY'|'scrollTo'>){
  const scrollX=viewport.scrollX,scrollY=viewport.scrollY;
  const previous=lockedStyles.map(name=>[name,body.style.getPropertyValue(name),body.style.getPropertyPriority(name)] as const);
  body.style.setProperty('position','fixed');
  body.style.setProperty('top',`-${scrollY}px`);
  body.style.setProperty('left',`-${scrollX}px`);
  body.style.setProperty('width','100%');
  body.style.setProperty('overflow','hidden');
  let locked=true;
  return ()=>{
    if(!locked)return;
    locked=false;
    for(const [name,value,priority] of previous){
      if(value)body.style.setProperty(name,value,priority);
      else body.style.removeProperty(name);
    }
    viewport.scrollTo({left:scrollX,top:scrollY,behavior:'instant'});
  };
}

export function scrollTopForPhotoPicker(scrollTop:number,scrollHeight:number,clientHeight:number,viewportTop:number,pickerTop:number){
  return Math.max(0,Math.min(scrollHeight-clientHeight,scrollTop+pickerTop-viewportTop-6));
}
