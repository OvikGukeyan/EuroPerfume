export type PreviewLine={styleId:string;sku:string;qty:number};
export type PreviewVariant={sku:string;retailBaseCents:number};
export const MAX_PREVIEW_QTY=10;

export function selectedPreviewVariant<T extends PreviewVariant>(variants:readonly T[],sku:string):T|undefined {
 return variants.find(variant=>variant.sku===sku);
}

export function setPreviewQty(lines:PreviewLine[],styleId:string,sku:string,qty:number):PreviewLine[] {
 if(!Number.isSafeInteger(qty)||qty<0)return lines;
 const target=lines.findIndex(line=>line.styleId===styleId&&line.sku===sku);
 if(qty===0)return lines.filter((_,i)=>i!==target);
 const next={styleId,sku,qty:Math.min(qty,MAX_PREVIEW_QTY)};
 return target===-1?[...lines,next]:lines.map((line,i)=>i===target?next:line);
}

export function addPreviewQty(lines:PreviewLine[],styleId:string,variants:readonly PreviewVariant[],sku:string,qty:number){
 if(!Number.isSafeInteger(qty)||qty<1||!selectedPreviewVariant(variants,sku))return lines;
 const current=lines.find(line=>line.styleId===styleId&&line.sku===sku)?.qty??0;
 return setPreviewQty(lines,styleId,sku,current+qty);
}
