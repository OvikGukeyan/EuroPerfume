const assetPath='/assistant-ocr/v7.0.0';
type OcrProgress={status?:string;progress?:number};
type WorkerPayload={jobId:string;action:string;status:'resolve'|'reject'|'progress';data?:unknown};
const abortError=()=>new DOMException('Photo recognition cancelled','AbortError');

export function canReadPhotoLabel(){
  return typeof Worker!=='undefined'&&typeof WebAssembly!=='undefined';
}

async function contrastPass(photo:Blob,crop:boolean):Promise<Blob|null>{
  const url=URL.createObjectURL(photo);
  const canvas=document.createElement('canvas');
  try{
    const img=new Image();
    const loaded=new Promise<void>((resolve,reject)=>{
      img.onload=()=>resolve();
      img.onerror=()=>reject(new Error('Cannot open OCR snapshot'));
    });
    img.src=url;
    await loaded;
    const source=img.naturalWidth;
    const full=img.naturalHeight;
    const x=crop?Math.floor(source*.25):0;
    const y=crop?Math.floor(full*.55):0;
    const width=crop?Math.ceil(source*.5):source;
    const height=crop?Math.ceil(full*.15):full;
    canvas.width=width+24;
    canvas.height=height+24;
    const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true});
    if(!ctx)return null;
    ctx.fillStyle='#fff';
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(img,x,y,width,height,12,12,width,height);
    const pixels=ctx.getImageData(0,0,canvas.width,canvas.height);
    const colors=pixels.data;
    for(let i=0;i<colors.length;i+=4){
      const bright=colors[i]*.299+colors[i+1]*.587+colors[i+2]*.114>=106?255:0;
      colors[i]=colors[i+1]=colors[i+2]=bright;
    }
    ctx.putImageData(pixels,0,0);
    return await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
  }catch{return null;}
  finally{
    URL.revokeObjectURL(url);
    canvas.width=0;
    canvas.height=0;
  }
}

export async function recognizePhotoLabel(
  photo:Blob,
  signal:AbortSignal,
  onProgress:(value:number)=>void,
  hasCatalogMatch:(text:string)=>boolean,
):Promise<string>{
  if(!canReadPhotoLabel())throw new Error('Photo recognition is not supported');
  if(signal.aborted)throw abortError();
  const bytes=new Uint8Array(await photo.arrayBuffer());
  if(signal.aborted)throw abortError();

  // A dedicated same-origin worker can be terminated immediately, including
  // during model loading. It uses the protocol of pinned Tesseract.js 7.0.0.
  // Apart from static assets neither the browser nor worker sends a request.
  const path=new URL(assetPath,location.origin).href;
  const worker=new Worker(`${path}/worker.min.js`);
  let pending:{jobId:string; resolve:(value:unknown)=>void;reject:(reason:Error)=>void}|undefined;
  let sequence=0;
  let stopped:Error|undefined;
  const stop=(reason:Error)=>{
    stopped=reason;
    pending?.reject(reason);
    pending=undefined;
    worker.terminate();
  };
  const cancel=()=>stop(abortError());
  const timeout=window.setTimeout(()=>stop(new Error('Photo recognition timed out')),60_000);
  signal.addEventListener('abort',cancel,{once:true});
  worker.onerror=()=>stop(new Error('Photo recognition worker failed'));
  worker.onmessageerror=()=>stop(new Error('Photo recognition worker sent an invalid response'));
  worker.onmessage=(event:MessageEvent<WorkerPayload>)=>{
    const packet=event.data;
    const job=pending;
    if(!job||packet?.jobId!==job.jobId)return;
    if(packet.status==='progress'){
      const d=packet.data as OcrProgress|undefined;
      if(d?.status==='recognizing text'&&typeof d.progress==='number'&&Number.isFinite(d.progress))
        onProgress(Math.max(0,Math.min(1,d.progress)));
      return;
    }
    pending=undefined;
    if(packet.status==='resolve')job.resolve(packet.data);
    else job.reject(new Error('Photo recognition worker job failed'));
  };
  const run=(action:string,payload:object,transfer:Transferable[]=[])=>
    new Promise<unknown>((resolve,reject)=>{
      if(stopped){reject(stopped);return;}
      const jobId=`photo-ocr-${++sequence}`;
      pending={jobId,resolve,reject};
      worker.postMessage({workerId:'assistant-photo',jobId,action,payload},transfer);
    });
  const langs='eng+rus';
  try {
    await run('load',{options:{lstmOnly:true,corePath:`${path}/tesseract-core-lstm.wasm.js`,logging:false}});
    await run('loadLanguage',{langs,options:{langPath:path,gzip:true,lstmOnly:true}});
    await run('initialize',{langs,oem:1,config:{}});
    await run('setParameters',{params:{tessedit_pageseg_mode:'11',user_defined_dpi:'150'}});
    const recognize=async(image:Uint8Array<ArrayBuffer>)=>{
      const result=await run('recognize',{image,options:{},output:{text:true}},[image.buffer]) as {text?:unknown}|undefined;
      return (typeof result?.text==='string'?result.text:'').trim().slice(0,400);
    };
    const first=await recognize(bytes);
    if(hasCatalogMatch(first))return first;
    let fallback=first;
    // Try reducing reflections on metal labels, then isolate the center
    // of a full-bottle picture. No extra models or network requests.
    for(const crop of [false,true]){
      if(signal.aborted)throw abortError();
      const boosted=await contrastPass(photo,crop);
      if(!boosted)continue;
      if(crop){
        // A narrow lower-center title often sits under a logo on a bottle.
        // On this last pass use the already-loaded Latin model for short words.
        await run('initialize',{langs:'eng',oem:1,config:{}});
        await run('setParameters',{params:{tessedit_pageseg_mode:'7',user_defined_dpi:'150'}});
      }
      const text=await recognize(new Uint8Array(await boosted.arrayBuffer()));
      if(hasCatalogMatch(text))return text;
      fallback ||= text;
    }
    return fallback;
  }finally{
    window.clearTimeout(timeout);
    signal.removeEventListener('abort',cancel);
    worker.terminate();
  }
}
