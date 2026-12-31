// Private, quote-only intake. No payment, tax, fulfillment or notification changes.
import { createHash, createSign } from 'node:crypto';
const PROJECT_ID = 'printflow-studio-e4a98';
const ROOT = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/trackerWebsiteIntake`;
export const quoteIntakeEnabled = env => env.VERCEL_ENV === 'production' && env.PRINTFLOW_WEBSITE_INTAKE_ENABLED === 'true';
export const quoteDocumentId = reference => createHash('sha256').update(reference).digest('hex').slice(0, 20);
const encoded = value => Buffer.from(JSON.stringify(value)).toString('base64url');
async function getToken(env, fetchImpl) {
 const identity = JSON.parse(env.PRINTFLOW_INTAKE_SERVICE_ACCOUNT_JSON || '{}');
 if (!identity.client_email || !identity.private_key || identity.project_id !== PROJECT_ID) throw new Error('Quote intake identity is not configured.');
 const now = Math.floor(Date.now()/1000);
 const claim = encoded({alg:'RS256',typ:'JWT'}) + '.' + encoded({iss:identity.client_email,scope:'https://www.googleapis.com/auth/datastore',aud:'https://oauth2.googleapis.com/token',iat:now,exp:now+900});
 const jwt = claim + '.' + createSign('RSA-SHA256').update(claim).sign(identity.private_key,'base64url');
 const response = await fetchImpl('https://oauth2.googleapis.com/token',{method:'POST',body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:jwt}),signal:AbortSignal.timeout(7000)});
 const token = (await response.json()).access_token;
 if (!response.ok || !token) throw new Error('Quote intake authentication failed.');
 return token;
}
export function quoteEntry(clean, attachment, now = new Date()) {
 return {reference:clean.requestId,kind:'quote',name:clean.contactName,email:clean.contactEmail,phone:clean.contactPhone||'',organization:clean.contactOrg||'',service:clean.initialService||'Custom apparel',design:clean.preselectedDesignName||clean.preselectedDesign||'',quantity:clean.quantity||clean.preselectedQty||'',size:clean.preselectedSize||'',variant:clean.preselectedVariant||'',purpose:clean.purpose||'',locations:clean.locations||'',artworkStatus:clean.artworkStatus||'',dateNeeded:clean.dateNeeded||'',delivery:clean.deliveryMethod||'',notes:clean.notes||'',artworkReference:attachment?attachment.filename+' · private email reference '+clean.requestId:'',createdAt:now.toISOString()};
}
export async function saveWebsiteQuote(entry, env = process.env, fetchImpl = fetch) {
 if (!quoteIntakeEnabled(env)) return false;
 if (entry.kind !== 'quote' || !/^[a-f0-9-]{36}$/i.test(entry.reference)) throw new Error('Invalid quote reference.');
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
