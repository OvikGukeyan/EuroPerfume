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
