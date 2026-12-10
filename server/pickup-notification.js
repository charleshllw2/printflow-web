import { readFileSync } from 'node:fs';

const site = 'https://www.printflowstudio.com';
const escape = value => String(value).replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character]);

export function pickupNotification({ customer, job, paid, amountCents, invoiceUrl }) {
  if (typeof paid !== 'boolean' || !Number.isSafeInteger(amountCents) || amountCents < 0 || (!paid && amountCents === 0)) {
    throw new Error('Enter a payment status and a valid amount.');
  }
  const amount = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amountCents / 100);
  const name = customer.name.trim().split(/\s+/)[0] || 'there';
  const tracking = job.trackingEnabled && /^[a-f0-9]{64}$/.test(job.token) ? `${site}/track/${job.token}` : '';
  let invoice = '';
  if (!paid && invoiceUrl) {
    const url = new URL(invoiceUrl);
    if (url.origin !== 'https://invoice.stripe.com' || !url.pathname.startsWith('/i/')) {
      throw new Error('Use the hosted Stripe invoice link.');
    }
    invoice = url.href;
  }
  const actionUrl = invoice || tracking;
  const actionLabel = invoice ? 'View & Pay Invoice' : 'View order & pickup details';
  const heading = 'Your order is ready.';
  const bannerId = 'printflow-purple-pickup';
  const banner = readFileSync(new URL('../public/pickup-ready-purple.jpg', import.meta.url), 'base64');
  const document = paid ? 'Payment receipt' : 'Invoice';
  const balance = paid ? 'Amount paid' : 'Amount due';
  const instructions = paid
    ? 'Reply to this email to arrange pickup.'
    : invoice
      ? 'Payment is required before you can collect your order. Use the invoice button to pay. We’ll contact you to arrange pickup after payment.'
      : 'Payment is required before you can collect your order. Reply to this email to arrange payment and pickup.';
  const items = job.items.map(item => `${item.quantity} × ${item.description}`);
  return {
    from: 'PrintFlow Studio Website <website@printflowstudio.com>',
    reply_to: 'hello@printflowstudio.com',
    to: [customer.email],
    subject: paid ? 'Your PrintFlow Studio order is ready for pickup' : 'Your PrintFlow Studio order is ready for pickup | Payment due',
    attachments: [{ filename: 'printflow-purple-pickup.jpg', content: banner, content_id: bannerId }],
    text: [heading, `Hey ${name}, your order is ready.`, `Order #${job.reference}`, document, ...items, `${balance}: ${amount}`, instructions, actionUrl].filter(Boolean).join('\n'),
    html: `<div style="max-width:560px;margin:auto;font:16px Arial,sans-serif;background:#f7f4ee;color:#151218">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td bgcolor="#090909" align="center" style="background-color:#090909;color:#ffffff;padding:18px;font:700 23px Arial,sans-serif"><span style="color:#ffffff">PRINTFLOW STUDIO</span></td></tr></table>
      <img src="cid:${bannerId}" alt="Purple DTF artwork revealed under transfer film on a black shirt" width="560" style="display:block;width:100%;height:auto">
      <div style="padding:24px">
        <strong style="display:inline-block;background:#b549fa;color:#090909;padding:7px 10px">READY FOR PICKUP</strong>
        <h1 style="font-family:Impact,'Arial Black',Arial,sans-serif;font-size:46px;line-height:1.03;margin:14px 0">${heading}</h1>
        <p>Hey ${escape(name)}, your order is ready.</p>
        <p>Order #${escape(job.reference)}</p>
        <div style="border-top:1px solid #ddd;padding-top:12px">
          <strong>${document}</strong>
          <ul>${items.map(item => `<li>${escape(item)}</li>`).join('')}</ul>
          <p><strong>${balance}: ${amount}</strong></p>
          <p>${instructions}</p>
        </div>
        ${actionUrl ? `<p><a style="display:block;background:#090909;color:white;text-align:center;padding:14px;text-decoration:none;font-weight:bold" href="${escape(actionUrl)}">${escape(actionLabel)}</a></p>` : ''}
        <p style="text-align:center;font-size:13px">PrintFlow Studio · Chattanooga, TN</p>
      </div></div>`,
  };
}

export async function sendPickupNotification(message, key) {
  const result = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json', 'Idempotency-Key': key },
    body: JSON.stringify(message),
    signal: AbortSignal.timeout(12000),
  });
  const data = await result.json();
  if (!result.ok || !data?.id) throw new Error('Pickup email was not accepted.');
  return data.id;
}
