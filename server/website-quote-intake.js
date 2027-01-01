// Private website inquiry intake. No payment, tax, fulfillment or notification changes.
import { createHash } from 'node:crypto';
const PROJECT_ID = 'printflow-studio-e4a98';
const ROOT = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/trackerWebsiteIntake`;
export const quoteIntakeEnabled = env => env.VERCEL_ENV === 'production' && env.PRINTFLOW_WEBSITE_INTAKE_ENABLED === 'true';
export const quoteDocumentId = reference => createHash('sha256').update(reference).digest('hex').slice(0, 20);
// Public Firebase web API identifier; authorization is enforced by Security Rules.
const AUTH_URL = 'https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=AIzaSyASbboqV2dAwqYLPYLfh4YhkcpLE-S_Obc';
const WRITER_UID = 'GldjPodpdac2yjfz6UDPAe3L95j1';
async function getToken(env, fetchImpl) {
 const identity = JSON.parse(env.PRINTFLOW_QUOTE_WRITER_JSON || '{}');
 if (!identity.email || !identity.password) throw new Error('Quote intake identity is not configured.');
 const response = await fetchImpl(AUTH_URL,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:identity.email,password:identity.password,returnSecureToken:true}),signal:AbortSignal.timeout(7000)});
 const result = await response.json();
 if (!response.ok || !result.idToken || result.localId !== WRITER_UID) throw new Error('Quote intake authentication failed.');
 return result.idToken;
}
export function quoteEntry(clean, attachment, now = new Date()) {
 return {reference:clean.requestId,kind:clean.kind||'quote',name:clean.contactName,email:clean.contactEmail,phone:clean.contactPhone||'',organization:clean.contactOrg||'',service:clean.initialService||(clean.kind==='contact'?'General inquiry':clean.kind==='artwork'?'DTF artwork':'Custom apparel'),design:clean.preselectedDesignName||clean.preselectedDesign||'',quantity:clean.quantity||clean.preselectedQty||'',size:clean.preselectedSize||'',variant:clean.preselectedVariant||'',purpose:clean.purpose||'',locations:clean.locations||'',artworkStatus:clean.artworkStatus||'',dateNeeded:clean.dateNeeded||'',delivery:clean.deliveryMethod||'',notes:clean.notes||'',artworkReference:attachment?attachment.filename+' · private email reference '+clean.requestId:'',createdAt:now.toISOString()};
}
export async function saveWebsiteQuote(entry, env = process.env, fetchImpl = fetch) {
 if (!quoteIntakeEnabled(env)) return false;
 if (!['quote','contact','artwork'].includes(entry.kind) || !/^[a-f0-9-]{36}$/i.test(entry.reference)) throw new Error('Invalid quote reference.');
 const token = await getToken(env, fetchImpl);
 const id = quoteDocumentId(entry.reference);
 const fields = Object.fromEntries(Object.entries(entry).map(([key,value])=>[key,{stringValue:String(value)}]));
 const response = await fetchImpl(ROOT+'/'+id+'?currentDocument.exists=false',{method:'PATCH',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({fields}),signal:AbortSignal.timeout(7000)});
 if (!response.ok) {
  const error = await response.json().catch(()=>null);
  // The same reference can never create a second record, even under retries.
  if (error?.error?.status !== 'ALREADY_EXISTS' && error?.error?.status !== 'FAILED_PRECONDITION') throw new Error('Quote inbox delivery failed.');
 }
 return true;
}
