import { auth } from '../lib/firebase';
export type BookkeepingDetails = { source?: string; priceCents?:number|null; taxMode?:string; taxRateBps?:number|null; taxCents?:number|null };
export async function sendToBookkeeping(jobId:string) {
 const user = auth.currentUser;
 if (!user) throw new Error('Sign in to sync bookkeeping.');
 const response = await fetch('/api/tracker-bookkeeping',{
  method:'POST',
  headers:{'Content-Type':'application/json',Authorization:'Bearer '+await user.getIdToken()},
  body:JSON.stringify({jobId}),
 });
 const result=await response.json();
 if(!response.ok||result.accepted!==true)throw new Error(result.error||'Bookkeeping delivery not confirmed.');
 return result.reference as string;
}
function parseOptional(value:FormDataEntryValue|null,multiplier:number) {
 const raw=String(value??'').trim();
 if(!raw)return null;
 const v=Number(raw);
 if(!Number.isFinite(v)||v<0)throw new Error('Enter a valid nonnegative amount.');
 return Math.round(v*multiplier);
}
export function bookkeepingDetails(data:FormData):BookkeepingDetails {
 const details:BookkeepingDetails={source:String(data.get('bookSource')||'Order Desk'),priceCents:parseOptional(data.get('bookPrice'),100),taxMode:String(data.get('bookTaxMode')||''),taxRateBps:parseOptional(data.get('bookRate'),100),taxCents:parseOptional(data.get('bookTaxAmount'),100)};
 if(details.taxMode==='Actual tax'&&details.taxCents!=null&&details.priceCents!=null&&details.taxCents>details.priceCents)throw new Error('Tax cannot exceed the quoted price.');
 return details;
}

const MARKER = '\n[PRINTFLOW_BOOKKEEPING_V1]';
export function bookkeepingEnabled(){
 return typeof window !== 'undefined' && ['printflowstudio.com','www.printflowstudio.com'].includes(window.location.hostname);
}
export function canSyncBookkeeping(createdAt?:{toDate():Date}){
 if(!bookkeepingEnabled()||!createdAt)return false;
 const date=createdAt.toDate();
 return Number.isFinite(date.getTime()) && new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(date)>='2026-12-28';
}
export function privateNotesWithBookkeeping(notes:string,book?:BookkeepingDetails){
 if(!book)return notes;
 const joined=notes+MARKER+JSON.stringify(book);
 if(joined.length>3000)throw new Error('Shorten internal notes to make room for private bookkeeping details.');
 return joined;
}
export function humanOrderNotes(notes:string){
 const index=notes.lastIndexOf(MARKER);
 if(index<0)return notes;
 try{
  const data=JSON.parse(notes.slice(index+MARKER.length));
  if(data && typeof data==='object' && 'source' in data && 'priceCents' in data && 'taxMode' in data)return notes.slice(0,index);
 }catch{}
 return notes;
}
