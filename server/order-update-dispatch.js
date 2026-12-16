// Staging orchestration. Production must supply authenticated storage and transports.
// Reserve each order/stage/channel atomically. An uncertain send is never retried blindly.
import { previewOrderUpdate } from './order-update-preview.js';
export async function dispatchOrderUpdate(orderId, stage, svc) {
  if (!/^[A-Za-z0-9]{20}$/.test(orderId) || !['started','pickup'].includes(stage)) throw Error('Invalid order update.');
  const order = await svc.loadOwnerOrder(orderId);
  if (!order || order.stage !== (stage==='started' ? 1 : 5) || (stage==='pickup' && order.delivery!=='pickup')) return {};
  const consent = order.smsConsent?.phone === order.phone && order.smsConsent?.allowed === true && Boolean(order.smsConsent?.recordedAt);
  // Email must keep working when the SMS provider cannot check suppression.
  const allowed = consent && /^\+1[2-9]\d{9}$/.test(order.phone ?? '') && await svc.canText(order.phone).then(v=>v===true,()=>false);
  const payload = previewOrderUpdate({...order,stage,consent,stopped:!allowed,trackingToken:order.trackingEnabled?order.trackingToken:null});
  if (!payload) return {review:true};
  const results={};
  for(const channel of ['sms','email']){
    if(!payload[channel]) continue;
    const key = [orderId,stage,channel].join('/');
    if (!await svc.reserve(key)) {results[channel]='already-reserved';continue;}
    try {
      const send = channel==='sms' ? svc.sendSms : svc.sendEmail;
      const providerId = await send(payload[channel],key,channel==='sms'?order.phone:order.email);
      if(!providerId) throw Error('No provider ID');
      await svc.confirm(key,providerId);
      results[channel]='accepted';
    } catch {
      results[channel]='needs-review';
      // Leave reservation in place so timeouts don't send duplicates.
    }
  }
  return results;
}
