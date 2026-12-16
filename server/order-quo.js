const STOP = /^(?:STOP(?:ALL)?|UNSUBSCRIBE|CANCEL|END|QUIT|REVOKE|OPT[ -]?OUT|DO NOT TEXT(?: ME)?|DON['’]?T TEXT(?: ME)?|PLEASE STOP(?: TEXTING ME)?)\b(?:[.!]+)?$/i;
const START = /^(?:START|UNSTOP)[.!]*$/i;
const phonePattern = /^\+1[2-9]\d{9}$/;
export function createOrderQuo({key,fromId,fromNumber,fetchImpl=fetch}) {
 const validConfig=Boolean(key && /^PN[A-Za-z0-9]+$/.test(fromId??'') && phonePattern.test(fromNumber??''));
 const authHeaders={Authorization:key,'Quo-Api-Version':'2026-03-30'};
 async function canText(phone) {
  if(!validConfig||!phonePattern.test(phone)||phone===fromNumber)return false;
  let cursor;
  const visited=new Set();
  for(let page=0;page<8;page++){
   const query=new URLSearchParams({from:phone,direction:'incoming',phoneNumberId:fromId,limit:'50'});
   if(cursor)query.set('cursor',cursor);
   try{
    const response=await fetchImpl('https://api.quo.com/messages?'+query,{headers:authHeaders,redirect:'error',signal:AbortSignal.timeout(3500)});
    if(!response.ok)return false;
    const {data,nextCursor}=await response.json();
    if(!Array.isArray(data))return false;
    for(const m of data) {
     if(m.direction!=='incoming'||m.from!==phone||m.phoneNumberId!==fromId||!m.to?.includes(fromNumber))return false;
     const t=typeof m.text==='string'?m.text.trim():'';
     if(STOP.test(t))return false;
     if(START.test(t))return true;
    }
    if(!nextCursor)return true;
    if(typeof nextCursor!=='string'||visited.has(nextCursor))return false;
    visited.add(nextCursor);cursor=nextCursor;
   }catch{return false;}
  }
  return false;
 }
 async function sendSms(content,_key,phone) {
  if(!validConfig||!phonePattern.test(phone)||phone===fromNumber||typeof content!=='string'||content.length>1000||
     !content.endsWith('Reply STOP to opt out.'))throw Error('Invalid SMS request');
  const response=await fetchImpl('https://api.quo.com/messages',{
   method:'POST',headers:{...authHeaders,'Content-Type':'application/json'},redirect:'error',
   body:JSON.stringify({from:fromId,to:[phone],content}),signal:AbortSignal.timeout(6000)
  });
  if(!response.ok)throw Error('Quo did not accept the text');
  const id=(await response.json()).data?.id;
  if(typeof id!=='string'||!/^AC[A-Za-z0-9]+$/.test(id))throw Error('Missing Quo message ID');
  return id;
 }
 return {canText,sendSms};
}
