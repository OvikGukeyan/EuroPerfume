/**
 * Flood-fill only the near-white connected background on a catalogue packshot.
 * Preserve non-white bottle pixels and enclosed white details/labels. Existing
 * transparency is respected by the caller and never processed by this method.
 *
 * Operates on RGBA pixels, including anti-alias edge softening. No network or DOM.
 */
export function removeConnectedLightBackground(pixels:Uint8Array,width:number,height:number):Uint8Array{
 if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||pixels.length!==width*height*4)throw new Error("INVALID_IMAGE");
 const total=width*height;
 const output=new Uint8Array(pixels);
 const corners:number[][]=[];
 const radius=Math.max(1,Math.min(8,Math.round(Math.min(width,height)*.015)));
 for(const [cx,cy] of [[0,0],[width-1,0],[0,height-1],[width-1,height-1]]){
  let rs=0,gs=0,bs=0,count=0;
  for(let dy=0;dy<radius;dy++)for(let dx=0;dx<radius;dx++){
   const x=cx===0?dx:cx-dx,y=cy===0?dy:cy-dy,i=(y*width+x)*4;
   if(pixels[i+3]<230)continue;
   rs+=pixels[i];gs+=pixels[i+1];bs+=pixels[i+2];count++;
  }
  if(count){const c=[rs/count,gs/count,bs/count];if(Math.min(...c)>=190&&Math.max(...c)-Math.min(...c)<60)corners.push(c);}
 }
 if(corners.length<2)return output; // Non-light or ambiguous photo: do not destructively guess.
 const avg=[0,1,2].map(ch=>corners.reduce((s,c)=>s+c[ch],0)/corners.length);
 const seen=new Uint8Array(total),queue=new Int32Array(total);
 let head=0,tail=0;
 const distance=(index:number)=>{
  const i=index*4,r=pixels[i],g=pixels[i+1],b=pixels[i+2];
  const brightness=Math.min(r,g,b),chroma=Math.max(r,g,b)-brightness;
  const delta=Math.max(Math.abs(r-avg[0]),Math.abs(g-avg[1]),Math.abs(b-avg[2]));
  return {brightness,chroma,delta};
 };
 // Interior pixels of a white bottle must not be removed: only pixels connected
 // from an exterior edge are eligible.
 const qualifies=(index:number)=>{
  if(pixels[index*4+3]<20)return true;
  const {brightness,chroma,delta}=distance(index);
  return brightness>=180&&chroma<=65&&delta<=83;
 };
 const push=(index:number)=>{
  if(seen[index]||!qualifies(index))return;
  seen[index]=1;queue[tail++]=index;
 };
 for(let x=0;x<width;x++){push(x);push((height-1)*width+x);}
 for(let y=1;y<height-1;y++){push(y*width);push(y*width+width-1);}
 while(head<tail){
  const index=queue[head++],x=index%width,y=Math.floor(index/width);
  if(x>0)push(index-1);
  if(x<width-1)push(index+1);
  if(y>0)push(index-width);
  if(y<height-1)push(index+width);
 }
 // A large connected light region means a genuine studio background.
 // A handful of edge pixels could instead be highlights/white glass.
 if(tail<total*.055)return output;
 for(let index=0;index<total;index++){
  if(!seen[index])continue;
  const {brightness,delta}=distance(index);
  const i=index*4,originalAlpha=output[i+3];
  // Fully eliminate bright background. Feather only its less-bright edge/shadow.
  // This produces a transparent image rather than a rectangular patch.
  const opacity=brightness>=225&&delta<42?0:Math.min(0.42,Math.max(0,(225-brightness)/110));
  output[i+3]=Math.min(originalAlpha,Math.round(opacity*255));
 }
 return output;
}

/**
 * Also remove flat dark/black studio backgrounds. Avoid treating detailed
 * lifestyle photos as cutouts: only near-neutral, consistent corners qualify.
 * All output pixels are copied; source is never mutated.
 */
export function removeConnectedStudioBackground(pixels:Uint8Array,width:number,height:number):Uint8Array {
 if(pixels.length!==width*height*4||width<1||height<1)throw new Error("INVALID_IMAGE");
 const corners=[[0,0],[width-1,0],[0,height-1],[width-1,height-1]].map(([x,y])=>{
  const i=(y*width+x)*4;return [pixels[i],pixels[i+1],pixels[i+2],pixels[i+3]];
 }).filter(c=>c[3]>=220);
 if(corners.length<3)return new Uint8Array(pixels);
 const neutral=corners.filter(c=>Math.max(c[0],c[1],c[2])-Math.min(c[0],c[1],c[2])<65);
 if(neutral.length<3)return new Uint8Array(pixels);
 const avg=[0,1,2].map(ch=>neutral.reduce((s,c)=>s+c[ch],0)/neutral.length);
 const brightness=avg.reduce((s,v)=>s+v,0)/3;
 if(brightness>=165)return removeConnectedLightBackground(pixels,width,height);
 if(brightness>105||brightness<0)return new Uint8Array(pixels);
 if(neutral.some(c=>Math.max(...c.slice(0,3).map((v,ch)=>Math.abs(v-avg[ch])))>30))return new Uint8Array(pixels);
 const count=width*height,out=new Uint8Array(pixels),visited=new Uint8Array(count),queue=new Int32Array(count);
 let head=0,tail=0;
 const diff=(i:number)=>Math.max(Math.abs(pixels[i*4]-avg[0]),Math.abs(pixels[i*4+1]-avg[1]),Math.abs(pixels[i*4+2]-avg[2]));
 const qualifies=(i:number)=>pixels[i*4+3]<25 || (diff(i)<55 && Math.max(pixels[i*4],pixels[i*4+1],pixels[i*4+2])<175);
 const push=(i:number)=>{if(!visited[i]&&qualifies(i)){visited[i]=1;queue[tail++]=i;}};
 for(let x=0;x<width;x++){push(x);push((height-1)*width+x);}
 for(let y=1;y<height-1;y++){push(y*width);push(y*width+width-1);}
 while(head<tail){
  const i=queue[head++],x=i%width,y=(i-x)/width;
  if(x)push(i-1);if(x+1<width)push(i+1);
  if(y)push(i-width);if(y+1<height)push(i+width);
 }
 if(tail<count*.07 || tail>count*.985)return new Uint8Array(pixels);
 for(let i=0;i<count;i++)if(visited[i]){
  // A soft edge avoids abrupt dark halos around glass and fine detail.
  const delta=diff(i),alpha=delta<30?0:Math.min(140,Math.round((delta-30)*5));
  out[i*4+3]=Math.min(out[i*4+3],alpha);
 }
 return out;
}
