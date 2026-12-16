// Preview-only payload builder; no transport or production trigger.
import { readFileSync } from 'node:fs';
import { orderTextCopy } from './order-text-copy.js';
const REPLY_NUMBER = '+14235583692';
const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
export function previewOrderUpdate(order) {
  const {stage, trackingToken, paid, email, emailAlreadySent} = order;
  if (!['started','pickup'].includes(stage) || !/^[a-f0-9]{64}$/.test(trackingToken ?? '')
    || (stage==='pickup' && (typeof paid!=='boolean' || (!paid && (!Number.isSafeInteger(order.amountCents)||order.amountCents<=0))))) return null;
  const track = 'https://www.printflowstudio.com/track/' + trackingToken;
  const started = stage==='started';
  const heading = started ? 'Your order has started' : 'Your order is ready for pickup';
  const first = started ? 'Thanks for shopping with PrintFlow Studio! We’ve started printing your order.' : 'Thanks for shopping with PrintFlow Studio! Your order is ready. Reply to arrange pickup.';
  const approvedCopy = orderTextCopy({...order,consent:true,stopped:false,alreadySent:false});
  const pay = !started && !paid ? (approvedCopy.content || '').split('\n').slice(1,-1) : [];
  if (pay.length && pay.at(-1)==='Paying cash? Just reply.') pay[pay.length-1]='Need another way to pay? Reply and tell us what works for you.';
  const ref = /^PF-[A-Z0-9]{8}$/.test(order.reference??'') ? 'Order #'+order.reference : '';
  const receipt = !started && paid && Number.isSafeInteger(order.amountCents) && order.amountCents>=0
    ? 'Payment receipt · Amount paid: '+new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(order.amountCents/100) : '';
  const items = !started && Array.isArray(order.items) ? order.items.slice(0,10).filter(i=>Number.isSafeInteger(i.quantity)&&typeof i.description==='string')
    .map(i=>i.quantity+' × '+i.description) : [];
  const text = [
    'PrintFlow Studio: ' + (started?'Thanks for shopping with us! Your order has started.':'Your order is ready for pickup! Reply to arrange a time.'),
    ...pay, 'View your order: '+track, 'Reply STOP to opt out.'
  ].join('\n');
  const sms = order.consent && !order.stopped && !order.alreadySent ? text : null;
  if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email ?? '') || emailAlreadySent) return {sms,email:null};
  const art = readFileSync(new URL(`./order-art/${stage}.jpg`,import.meta.url),'base64');
  return {sms,email:{subject:heading+' | PrintFlow Studio',
    text:[first,ref,receipt,...items,...pay,'View your order: '+track].filter(Boolean).join('\n'),
    html:`<div style="max-width:540px;margin:auto;font:16px Arial,sans-serif"><img src="cid:printflow-order" alt="${heading}" style="width:100%;height:auto;display:block"><p>${escape(first)}</p>${[ref,receipt,...items].filter(Boolean).map(t=>'<p>'+escape(t)+'</p>').join('')}${pay.map(p=>p.startsWith('Card: ') ? '<p><a href="'+escape(p.slice(6))+'">Pay by card</a></p>' : '<p>'+escape(p)+'</p>').join('')}${pay.length ? '<p><a href="sms:'+REPLY_NUMBER+'">Text PrintFlow for more payment options</a></p>' : ''}<p><a href="${track}">View your private order status</a></p></div>`,
    attachments:[{filename:`printflow-${stage}.jpg`,content:art,content_id:'printflow-order'}]
  }};
}
