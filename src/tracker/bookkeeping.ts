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
