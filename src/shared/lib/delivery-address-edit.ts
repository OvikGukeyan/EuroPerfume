import {z} from 'zod';
import {normalizeDhlGermanHouseNumber} from './dhl-german-house-number';
const clean=(min:number,max:number)=>z.string().trim().min(min).max(max).refine(v=>!/[\p{Cc}\p{Cf}]/u.test(v));
export const deliveryAddressEditSchema=z.object({orderId:z.number().int().positive().max(2147483647),updatedAt:z.string().datetime(),street:clean(2,150),house:clean(1,20),zip:z.string().trim().regex(/^[0-9]{5}$/),city:clean(2,100),reason:clean(5,200)}).strict().superRefine((d,ctx)=>{const n=normalizeDhlGermanHouseNumber(d.street,d.house);if(!n||n!==d.house.replace(/–/g,'-'))ctx.addIssue({code:'custom',path:['house'],message:'HOUSE_NUMBER_ONLY'});});
export function editableGermanHomeShipment(country:string,method:string){return country==='DEU'&&(method==='BILLING_ADDRESS'||method==='DIFFERENT_ADDRESS');}
