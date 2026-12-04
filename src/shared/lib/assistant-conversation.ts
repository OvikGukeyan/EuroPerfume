import type {Answer,Language} from './store-assistant';

export const fixtureEmail='demo@example.com';
export type Stage = 'transit' | 'label' | 'delivered';
export type TrackResult = {number:string;stage:Stage};
const trackingFixtures:Record<string,Stage>={'10026':'transit','10027':'label','10028':'delivered'};
export function previewTracking(number:string,email:string):TrackResult|null {
  const clean=number.replace(/^\s*#?\s*/,'').trim();
  if(!/^\d{5}$/.test(clean)||email.trim().toLowerCase()!==fixtureEmail)return null;
  const stage=trackingFixtures[clean];
  return stage?{number:clean,stage}:null;
}
export type Mode='chat'|'catalog'|'details'|'lookup'|'tracking'|'team';
export type Entry={id:string; user?:string; answer?:Answer; tracking?:TrackResult; poll?:boolean; vote?:'up'|'down'};
export type Conversation={id:string;date:number;entries:Entry[];query:string};
export function guidedQuestion(question:string,mode:Mode,language:Language):string {
  const value=question.trim();
  if(mode==='lookup'){
    if(/^(?:есть ли|у вас есть|имеется ли|gibt es|habt ihr|ist .* auf lager|do you have|is .* available)(?:\s|$)/iu.test(value))return value;
    if(/^(?:в наличии|auf lager|in stock)(?:\s|$)/iu.test(value)){
      const term=value.replace(/^(?:в наличии|auf lager|in stock)\s*/iu,'');
      return term?(language==='ru'?'Есть ли ':'Gibt es ')+term:value;
    }
    if(/^(?:какие ноты|ноты у|какой парфюмер|welche noten|noten von|what notes)(?:\s|$)/iu.test(value))return value;
    return (language==='ru'?'Какие ноты у ':'Welche Noten hat ')+value;
  }
  if(mode==='details') return (language==='ru'?'Какие ноты у ':'Welche Noten hat ')+value;
  if(mode==='catalog') return (language==='ru'?'Есть ли ':'Gibt es ')+value;
  return value;
}
export function archiveConversation(history:Conversation[],current:Conversation) {
  return [current,...history.filter(item=>item.id!==current.id)].filter(item=>item.entries.length>0).slice(0,12);
}
