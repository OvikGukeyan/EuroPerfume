import {z} from 'zod';
import type {Conversation, Entry} from './assistant-conversation';

export const assistantHistoryLimit=12;
export const assistantHistoryDays=30;
export const assistantHistoryMaxBytes=98_304;
export const assistantHistoryAccountHeader='X-Europerfume-History-Account';

const entrySchema=z.object({
  id:z.string().uuid(),
  user:z.string().max(350).optional(),
  answer:z.object({text:z.string().max(2500),replyPrompt:z.boolean().optional()}).optional(),
});
export const historicalConversationSchema=z.object({
  id:z.string().uuid(),
  date:z.number().int().nonnegative(),
  entries:z.array(entrySchema).min(1).max(30),
  query:z.string().max(450),
}).strict();
export const assistantHistoryWriteSchema=z.object({conversation:historicalConversationSchema}).strict();

const redact=(value:string)=>value
  .replace(/[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.[\p{L}]{2,}/giu,'[…]')
  .replace(/(?:https?:\/\/|www\.)[^\s]+/giu,'[…]')
  // Remove explicit order/tracking identifiers, keeping ordinary sizes (5 ml)
  // and numeric scent names rather than stripping every number.
  .replace(/((?:№|#)\s*)[a-z0-9][a-z0-9-]{2,}/giu,'$1[…]')
  .replace(/((?:заказ[а-я]*|трек(?:инг)?|bestell(?:nummer|ung)|sendungsnummer|order(?: number)?|tracking(?: number)?)\s*(?:№|#|:)?\s*)[a-z]*\d[a-z0-9-]{2,}/giu,'$1[…]')
  .replace(/\+?\d(?:[ ().-]*\d){6,}/gu,'[…]')
  .replace(/((?:мой адрес|адрес доставки|meine adresse|lieferadresse|shipping address)\s*[:=]?\s*)[^\n]{3,}/giu,'$1[…]');

export function sanitizeHistory(input:z.infer<typeof historicalConversationSchema>):Conversation {
  const seen=new Set<string>();
  const cleanEntries=input.entries.flatMap(e=>{
    if(seen.has(e.id))return [];
    seen.add(e.id);
    const user=e.user?.trim();
    const text=e.answer?.text.trim();
    const entry:Entry|null=user
      ?{id:e.id,user:redact(user)}
      :text?{id:e.id,answer:{text:redact(text),...(e.answer?.replyPrompt?{replyPrompt:true}:{})}}:null;
    return entry?[entry]:[];
  });
  const cleanQuery=redact(input.query);
  return {...input,entries:cleanEntries,query:cleanQuery===input.query?cleanQuery:''};
}

const textEncoder=new TextEncoder();
function keepRecent(entries:Entry[]):Entry[] {
  let remaining=assistantHistoryMaxBytes-4096;
  return entries.slice(-30).reverse().filter(e=>{
    // Reserve room for PostgreSQL's JSONB whitespace as well as the envelope.
    remaining-=textEncoder.encode(JSON.stringify(e)).byteLength+32;
    return remaining>=0;
  }).reverse();
}

/** Snapshots may arrive out of order from two tabs. A shorter, already-seen
 * snapshot cannot rewrite recent messages or the working consultation context. */
export function mergeHistorySnapshot(stored:Conversation|undefined, incoming:Conversation, now:number):Conversation {
  if(!stored)return {...incoming,date:now,entries:keepRecent(incoming.entries)};
  const known=new Set(stored.entries.map(e=>e.id));
  const anchor=incoming.entries.findLastIndex(e=>known.has(e.id));
  // Older entries preceding a known entry may have fallen out of the stored
  // window; a delayed tab must not resurrect them as newly appended messages.
  const recent=incoming.entries.slice(anchor+1).filter(e=>!known.has(e.id));
  if(!recent.length)return stored;
  return {...incoming,date:now,entries:keepRecent([...stored.entries,...recent])};
}
