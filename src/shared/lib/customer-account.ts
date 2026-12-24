export type AccountAddress = {id:string;fullName:string;street:string;houseNumber:string;city:string;postalCode:string;country:string;phone:string};
export type AccountOrder = {
 id:number;date:string;status:string;tracking:string|null;carrier:string;shipmentStatus:string|null;shippedAt:string|null;paymentConfirmed:boolean;handoverConfirmed:boolean;
 total:number;subtotal:number|null;shipping:number|null;discount:number|null;loyaltyDiscount:number|null;invoice:boolean;
 address:string;gifts:{name:string;ml:number}[];items:{id:number;name:string;image:string;amount:string;total:number|null}[];
};
// Only the saved promotion snapshot is used; current product or campaign data is irrelevant.
export function accountGiftLines(records:readonly {snapshot:unknown}[]):AccountOrder['gifts'] {
 return records.flatMap(({snapshot})=>{
  if(!snapshot||typeof snapshot!=='object')return [];
  const {giftName,giftMl}=snapshot as {giftName?:unknown;giftMl?:unknown};
  return typeof giftName==='string'&&giftName.trim()&&typeof giftMl==='number'&&Number.isFinite(giftMl)&&giftMl>0
   ? [{name:giftName,ml:giftMl}]:[];
 });
}
export type AccountData = {fullName:string;email:string;provider:boolean;newsletter?:{requested:boolean;confirmed:boolean;withdrawn:boolean};bonus?:{balancePoints:number;enabled:boolean};newsletterOffer?:{requested:boolean;code:string|null;expiresAt:string|null;redeemed:boolean};welcome?:{code:string;expiresAt:string}|null;jardinCoupon?:{code:string;percentage:number;expiresAt:string|null}|null;addresses:AccountAddress[];orders:AccountOrder[]};
export function deliveryStage(order:Pick<AccountOrder,'status'|'shipmentStatus'|'paymentConfirmed'|'handoverConfirmed'>) {
 if(order.status==='CENCELLED') return -1;
 if(order.shipmentStatus==='DELIVERED') return 3;
 if(order.handoverConfirmed || ['HANDED_OVER','IN_TRANSIT','OUT_FOR_DELIVERY'].includes(order.shipmentStatus??'')) return 2;
 return order.paymentConfirmed?1:0;
}
export function accountOrderStatusLabel(order:Parameters<typeof deliveryStage>[0], ru:boolean) {
 const t=(a:string,b:string)=>ru?a:b;
 const stage=deliveryStage(order);
 if(stage===-1)return t('Отменён','Storniert');
 if(stage===3)return t('Доставлен','Zugestellt');
 if(stage===2)return t('Отправлен','Versendet');
 if(stage===1)return t('Оплачен · готовится к отправке','Bezahlt · wird vorbereitet');
 if(order.status==='SUCCEEDED')return t('В обработке','In Bearbeitung');
 if(order.status==='PENDING')return t('Ожидает оплаты','Zahlung ausstehend');
 return t('Заказ получен','Bestellung eingegangen');
}
export function trackingUrl(carrier:string,tracking:string|null) {
 if(!tracking) return null;
 if(/dhl|ghl/i.test(carrier)) return `https://www.dhl.de/de/privatkunden/dhl-sendungsverfolgung.html?piececode=${encodeURIComponent(tracking)}`;
 return null;
}
export function demoAccount():AccountData {
 return {fullName:'Alex Beispiel',email:'alex@example.com',provider:false,addresses:[{id:'demo',fullName:'Alex Beispiel',street:'Musterstraße',houseNumber:'10',city:'Berlin',postalCode:'10115',country:'DEU',phone:''}],orders:[
 {id:10026,date:'2026-11-10T12:00:00Z',status:'SUCCEEDED',tracking:'DEMO-10026',carrier:'DHL',paymentConfirmed:true,handoverConfirmed:true,shipmentStatus:'IN_TRANSIT',shippedAt:'2026-11-11T12:00:00Z',total:69.95,subtotal:65,shipping:4.95,discount:0,loyaltyDiscount:0,gifts:[],invoice:false,address:'Alex Beispiel · Musterstraße 10 · 10115 Berlin · Deutschland',items:[{id:251,name:'Secret Parfum Box · 8 × 2 ml',image:'/assets/products/secret-parfum-box-8x2.webp',amount:'1 × 8 × 2 ml',total:65}]},
 {id:10012,date:'2026-10-20T12:00:00Z',status:'SUCCEEDED',tracking:null,carrier:'DHL',paymentConfirmed:true,handoverConfirmed:true,shipmentStatus:'DELIVERED',shippedAt:'2026-10-21T12:00:00Z',total:42,subtotal:37.05,shipping:4.95,discount:0,loyaltyDiscount:0,gifts:[],invoice:false,address:'Alex Beispiel · Musterstraße 10 · 10115 Berlin · Deutschland',items:[{id:251,name:'Discovery Box · 8 × 2 ml',image:'/discovery/box/closed-studio.jpg',amount:'1 × 8 × 2 ml',total:37.05}]}
 ]};
}
