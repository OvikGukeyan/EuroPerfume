import 'server-only';
import {prisma} from '@/prisma/prisma-client';
import {volumes} from '../constants/perfume';
import {offerPrices} from '../lib/day-offer';
import {catalogDraftProductIds, fragranceName, fullBottleInclude} from '../lib/full-bottle';
import type {Fragrance, Format} from '../lib/store-assistant';

export function storeAssistantPreviewAllowed() {
  return process.env.VERCEL_ENV === 'preview' &&
    process.env.VERCEL_GIT_COMMIT_REF === 'dot/europerfume-assistant-preview';
}

export async function storeAssistantCatalog():Promise<Fragrance[]> {
  const rows=await prisma.product.findMany({
    where:{categoryId:1,bottleParentId:null,id:{notIn:catalogDraftProductIds},
      productGroupId:{in:[1,2,3,31]},
      OR:[{available:true},{fullBottles:{some:{available:true,stockPieces:{gt:0},id:{notIn:catalogDraftProductIds}}}}]},
    orderBy:{id:'asc'},
    select:{id:true,name:true,perfumer:true,concentration:true,gender:true,available:true,
      productGroupId:true,stockMl:true,stockPieces:true,volume:true,price:true,discountPrice:true,
      dayOfferStartsAt:true,dayOfferEndsAt:true,
      productGroup:{select:{onTap:true,labelRu:true,labelDe:true}},
      brand:{select:{name:true}}, aromas:{select:{labelRu:true,labelDe:true}},
      classification:{select:{labelRu:true,labelDe:true}},
      productNotes:{select:{noteType:true,note:{select:{labelRu:true,labelDe:true}}}},
      fullBottles:fullBottleInclude,
    },
  });
  const now=Date.now();
  const labels=(x:{labelRu:string;labelDe:string})=>({ru:x.labelRu,de:x.labelDe});
  return rows.map(p=>{
    const formats:Format[]=[];
    const append=(kind:Format['kind'], ml:number, source: Parameters<typeof offerPrices>[0], quantity:number, physicalStock:boolean)=>{
      if(!Number.isInteger(ml)||ml<=0 || !Number.isFinite(Number(source.price)) || Number(source.price)<=0)return;
      const cents=Math.round(offerPrices(source,quantity,kind==='decant',now).effective*100);
      if(cents>0) formats.push({kind,ml,cents,physicalStock});
    };
    // The storefront authorizes decants by published availability, not stockMl.
    // In particular, zero here is not a reliable out-of-stock signal for decants.
    if(p.available&&p.productGroup.onTap) for(const ml of volumes) append('decant',ml,p,ml,p.stockMl>=ml);
    for(const bottle of [...(p.productGroupId===31?[p]:[]),...p.fullBottles]) {
      if(bottle.available && bottle.stockPieces>0) append('bottle',Number(bottle.volume),bottle,1,true);
    }
    return {id:p.id,name:fragranceName(p.name),brand:p.brand.name,perfumer:p.perfumer,
      concentration:p.concentration,gender:p.gender,formats,
      tags:[labels(p.productGroup),...p.classification.map(labels)],families:p.aromas.map(labels),
      notes:p.productNotes.map(n=>({...labels(n.note),stage:n.noteType})),
    };
  });
}
