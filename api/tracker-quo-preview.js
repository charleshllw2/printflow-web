import { verify } from 'node:crypto';

const project = 'printflow-studio-e4a98';
const owner = 'WH28CTpx3kaOk5prZp9EO4DfVTw1';
async function isOwner(authorization) {
  if (typeof authorization !== 'string' || !/^Bearer [A-Za-z0-9_.-]{20,4096}$/.test(authorization)) return false;
  const tokens = authorization.slice(7).split('.');
  if (tokens.length !== 3) return false;
  const [header, claims, signature] = tokens;
  const decode = input => JSON.parse(Buffer.from(input, 'base64url').toString('utf8'));
  const h = decode(header), c = decode(claims), now = Math.floor(Date.now()/1000);
  if (h.alg !== 'RS256' || typeof h.kid !== 'string' ||
      c.aud !== project || c.iss !== 'https://securetoken.google.com/'+project ||
      c.sub !== owner || !Number.isInteger(c.exp) || c.exp <= now ||
      !Number.isInteger(c.iat) || c.iat > now + 30 ||
      !Number.isInteger(c.auth_time) || c.auth_time > now + 30) return false;
  const certs = await fetch('https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com',
    {signal:AbortSignal.timeout(5000),redirect:'error'});
  if (!certs.ok) return false;
  const all = await certs.json();
  if (!Object.hasOwn(all,h.kid) || typeof all[h.kid] !== 'string') return false;
  return verify('RSA-SHA256', Buffer.from(header+'.'+claims), all[h.kid], Buffer.from(signature,'base64url'));
}

export default async function handler(req,res) {
  res.setHeader('Cache-Control','no-store');
  if (process.env.VERCEL_ENV !== 'preview' || process.env.VERCEL_GIT_COMMIT_REF !== 'preview/printflow-order-texts') return res.status(404).end();
  if (req.method !== 'POST') { res.setHeader('Allow','POST'); return res.status(405).end(); }
  if (!await isOwner(req.headers.authorization).catch(()=>false)) return res.status(401).json({error:'Owner sign-in required.'});
  if (!process.env.QUO_API_KEY) return res.status(503).json({error:'No Quo key is configured for this preview.'});
  try {
    const result = await fetch('https://api.quo.com/phone-numbers/PN6g7EuwaC', {
      headers:{ Authorization:process.env.QUO_API_KEY, 'Quo-Api-Version':'2026-03-30' },
      signal:AbortSignal.timeout(7000),redirect:'error'
    });
    if (!result.ok) return res.status(502).json({error:'Quo did not confirm access to the PrintFlow number.'});
    const phone = (await result.json()).data;
    if (phone?.id !== 'PN6g7EuwaC') return res.status(502).json({error:'Quo returned an unexpected number.'});
    if (req.body?.action === 'optout' || req.body?.action === 'test') {
      const filters = new URLSearchParams({phoneNumberId:'PN6g7EuwaC',from:'+16158525035',direction:'incoming',limit:'30'});
      const inbound = await fetch('https://api.quo.com/messages?'+filters, {
        headers:{Authorization:process.env.QUO_API_KEY,'Quo-Api-Version':'2026-03-30'},
        signal:AbortSignal.timeout(7000),redirect:'error'
      });
      if (!inbound.ok) return res.status(502).json({error:'Could not verify the test number’s opt-out status. No text sent.'});
      const {data,nextCursor} = await inbound.json();
      if (!Array.isArray(data)) return res.status(502).json({error:'Quo did not return test history. No text sent.'});
      const keyword = data.filter(m=>m.direction==='incoming' && m.phoneNumberId==='PN6g7EuwaC' && m.from==='+16158525035')
        .sort((a,b)=>Date.parse(b.createdAt)-Date.parse(a.createdAt))
        .map(m=>typeof m.text==='string'?m.text.trim().toUpperCase():'')
        .find(s=>/^(STOP|STOPALL|UNSUBSCRIBE|CANCEL|END|QUIT|REVOKE|OPT OUT|START|UNSTOP)$/.test(s));
      const blocked = Boolean(keyword && !/^(START|UNSTOP)$/.test(keyword));
      if (blocked) return res.status(200).json({blocked:true,message:'STOP verified: Order Desk would suppress texts to your Google Voice number. No text sent.'});
      if (!keyword && nextCursor) return res.status(409).json({error:'Opt-out history is incomplete. No text sent.'});
      if (req.body?.action === 'optout') return res.status(200).json({blocked:false,message:'No current STOP found in the test history. No text sent.'});
    }
    if (req.body?.action === 'delivery') {
      const query = new URLSearchParams({phoneNumberId:'PN6g7EuwaC',to:'+16158525035',direction:'outgoing',limit:'10'});
      const delivery = await fetch('https://api.quo.com/messages?'+query, {
        headers:{Authorization:process.env.QUO_API_KEY,'Quo-Api-Version':'2026-03-30'},
        signal:AbortSignal.timeout(7000),redirect:'error'
      });
      if (!delivery.ok) return res.status(502).json({error:'Quo did not return a delivery status. No text was sent.'});
      const data = (await delivery.json()).data;
      const match = Array.isArray(data) && data.find(m=>m.direction==='outgoing' && m.phoneNumberId==='PN6g7EuwaC' && m.to?.length===1 && m.to[0]==='+16158525035' && m.text?.startsWith('TEST ONLY | PrintFlow Studio: Your order is ready for pickup. View order: [test link].'));
      const status = match?.status;
      const safe = typeof status === 'string' && /^[a-z_-]{2,32}$/i.test(status) ? status : 'unknown';
      return res.status(200).json({status:safe,message:'Quo delivery status: '+safe+'. This check does not send a text.'});
    }
    if (req.body?.action === 'test') {
      const content = 'TEST ONLY | PrintFlow Studio: Your order is ready for pickup. View order: [test link]. Need another way to pay? Reply and tell us what works for you. Reply STOP to opt out.';
      const out = await fetch('https://api.quo.com/messages', {
        method:'POST', headers:{Authorization:process.env.QUO_API_KEY,'Quo-Api-Version':'2026-03-30','Content-Type':'application/json'},
        body:JSON.stringify({content,from:'PN6g7EuwaC',to:['+16158525035']}),
        signal:AbortSignal.timeout(7000),redirect:'error'
      });
      if (!out.ok) return res.status(502).json({error:'Quo did not confirm the test text. Check the Quo inbox before retrying.'});
      const message = (await out.json()).data;
      if (!message?.id) return res.status(502).json({error:'The test send could not be confirmed. Do not retry yet.'});
      return res.status(200).json({accepted:true,message:'Quo accepted the test text to your Google Voice number ending in 5035. No customer was contacted.'});
    }
    return res.status(200).json({connected:true,message:'Quo key can access the PrintFlow number. No texts sent.'});
  } catch {
    return res.status(502).json({error:'Could not confirm Quo access.'});
  }
}