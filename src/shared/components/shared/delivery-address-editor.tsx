'use client';
import {useId,useState,useTransition} from 'react';
import {useRouter} from 'next/navigation';
import {editOrderDeliveryAddress} from '@/src/app/delivery-address-actions';
type Props={orderId:number;updatedAt:string;ru:boolean;street:string;house:string;zip:string;city:string};
export function DeliveryAddressEditor(props:Props){
 const {orderId,updatedAt,ru}=props,router=useRouter(),id=useId(),[pending,start]=useTransition();
 const [message,setMessage]=useState<{error:boolean;text:string}|null>(null);
 return <details className="my-4 max-w-xl rounded border p-4">
  <summary className="cursor-pointer font-medium">{ru?'Изменить адрес доставки':'Lieferadresse bearbeiten'}</summary>
  <p className="mt-2 text-sm text-neutral-600">{ru?'Только адрес доставки. Счёт, оплата и профиль клиента не меняются.':'Nur Lieferadresse. Rechnung, Zahlung und Kundenprofil bleiben unverändert.'}</p>
  <form className="mt-3 grid gap-3" onSubmit={event=>{
   event.preventDefault();const form=new FormData(event.currentTarget);const get=(key:string)=>String(form.get(key)??'');
   const payload={orderId,updatedAt,street:get('street'),house:get('house'),zip:get('zip'),city:get('city'),reason:get('reason')};
   setMessage(null);start(async()=>{
    const r=await editOrderDeliveryAddress(payload).catch(()=>({ok:false,error:'UNAVAILABLE'} as const));
    if(r.ok){setMessage({error:false,text:r.changed?(ru?'Адрес доставки сохранён.':'Lieferadresse gespeichert.'):(ru?'Адрес не изменился.':'Adresse unverändert.')});if(r.changed)router.refresh();return;}
    const text=r.error==='STALE'?(ru?'Заказ изменился. Обнови страницу перед повтором.':'Bestellung geändert. Bitte Seite neu laden.'):
     r.error==='LOCKED'?(ru?'Адрес нельзя изменить: отправление уже есть либо создаётся.':'Adresse gesperrt: Eine Sendung existiert bereits oder wird gerade erstellt.'):
     r.error==='INVALID_INPUT'?(ru?'Проверь поля. В номере дома укажи только номер; индекс — 5 цифр.':'Bitte Felder prüfen: nur Hausnummer und eine fünfstellige PLZ.'):
     ru?'Сохранение недоступно. Адрес не изменён.':'Speichern nicht möglich. Die Adresse wurde nicht geändert.';
    setMessage({error:true,text});
   });
  }}>
   {([
    ['street',ru?'Улица':'Straße',props.street,150,'address-line1'],
    ['house',ru?'Номер дома':'Hausnummer',props.house,20,'off'],
    ['zip',ru?'Почтовый индекс':'Postleitzahl',props.zip,5,'postal-code'],
    ['city',ru?'Город':'Ort',props.city,100,'address-level2'],
    ['reason',ru?'Причина изменения (без лишних данных)':'Änderungsgrund (ohne weitere personenbezogene Daten)','',200,'off'],
   ] as const).map(([field,label,value,maxLength,autoComplete])=><label key={field} className="grid gap-1 text-sm" htmlFor={id+field}>
    {label}<input id={id+field} name={field} required maxLength={maxLength} minLength={field==='reason'?5:1} pattern={field==='zip'?'[0-9]{5}':undefined} inputMode={field==='zip'?'numeric':undefined} autoComplete={autoComplete} defaultValue={value} className="rounded border px-3 py-2" />
   </label>)}
   <button className="rounded border px-3 py-2 font-medium" type="submit" disabled={pending}>{pending?(ru?'Сохраняю…':'Wird gespeichert…'):(ru?'Сохранить адрес':'Adresse speichern')}</button>
   {message&&<p role={message.error?'alert':'status'} className={message.error?'text-sm text-red-700':'text-sm text-green-700'}>{message.text}</p>}
  </form>
 </details>;
}
