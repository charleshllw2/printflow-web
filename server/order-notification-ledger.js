const keyPattern = /^[A-Za-z0-9]{20}\/(started|pickup)\/(sms|email)$/;
export function createNotificationLedger({authorization,documentsBase,fetchImpl=fetch}) {
 const headers={Authorization:authorization,'Content-Type':'application/json'};
 const urlFor=key=>{
  if(!keyPattern.test(key))throw Error('Invalid order notification key.');
  return documentsBase+'/'+ 'trackerOrderNotifications/'+key.replaceAll('/','_');
 };
 const field = stringValue => ({stringValue});
 async function reserve(key) {
  const url=urlFor(key), [jobId,stage,channel]=key.split('/');
  const initial={jobId:field(jobId),stage:field(stage),channel:field(channel),providerId:field('')};
  const r=await fetchImpl(url+'?currentDocument.exists=false',{method:'PATCH',headers,body:JSON.stringify({fields:initial}),signal:AbortSignal.timeout(5000)});
  if(r.ok)return true;
  if(r.status===409||r.status===400||r.status===412){
   const read=await fetchImpl(url,{headers,signal:AbortSignal.timeout(5000)});
   if(read.ok)return false;
  }
  throw Error('Could not reserve notification; nothing was sent.');
 }
 async function confirm(key,providerId) {
  if(typeof providerId!=='string'||!providerId||providerId.length>128)throw Error('Invalid delivery acknowledgment.');
  const r=await fetchImpl(urlFor(key)+'?currentDocument.exists=true&updateMask.fieldPaths=providerId',{
   method:'PATCH',headers,body:JSON.stringify({fields:{providerId:field(providerId)}}),signal:AbortSignal.timeout(5000)});
  if(!r.ok)throw Error('Could not confirm notification; do not resend.');
 }
 return {reserve,confirm};
}
