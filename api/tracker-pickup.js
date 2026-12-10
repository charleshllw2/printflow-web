import { createHash } from 'node:crypto';
import { pickupNotification, sendPickupNotification } from '../server/pickup-notification.js';

const firestore = 'https://firestore.googleapis.com/v1/projects/printflow-studio-e4a98/databases/(default)/documents';
function value(field) {
  if ('mapValue' in field) return unpack(field.mapValue.fields);
  if ('arrayValue' in field) return (field.arrayValue.values ?? []).map(value);
  return field.stringValue ?? field.booleanValue ?? Number(field.integerValue);
}
function unpack(fields = {}) {
  return Object.fromEntries(Object.entries(fields).map(([key, field]) => [key, value(field)]));
}

export default async function handler(request, response) {
  response.setHeader('Cache-Control', 'no-store');
  if (request.method !== 'POST') return response.status(405).json({ error: 'Method not allowed.' });
  if (!/^Bearer [\w.-]+$/.test(request.headers.authorization ?? '')) return response.status(401).json({ error: 'Sign in to the order desk.' });
  const { jobId, paid, amountCents, statusOnly = false } = request.body ?? {};
  if (typeof jobId !== 'string' || !/^[a-zA-Z0-9]{20}$/.test(jobId) || typeof statusOnly !== 'boolean' || (!statusOnly && (typeof paid !== 'boolean' ||
      !Number.isInteger(amountCents) || amountCents < (paid ? 0 : 1) || amountCents > 99999999))) {
    return response.status(400).json({ error: 'Choose a payment status and enter a valid total.' });
  }
  const call = (path, fields, condition = '') => fetch(`${firestore}/${path}${condition}`, {
    method: fields ? 'PATCH' : 'GET',
    headers: { Authorization: request.headers.authorization, 'Content-Type': 'application/json' },
    ...(fields ? { body: JSON.stringify({ fields: Object.fromEntries(Object.entries(fields).map(([key, val]) => [key, { stringValue: val }])) }) } : {}),
    signal: AbortSignal.timeout(8000),
  });
  const recordPath = `trackerPickupNotifications/${jobId}`;
  try {
    const order = await call(`trackerJobs/${jobId}`);
    if (!order.ok) return response.status(403).json({ error: 'This order is unavailable.' });
    const job = unpack((await order.json()).fields);
    if (job.delivery !== 'pickup' || job.stage !== 5 || !/^(?:\d{10,15}|[A-Za-z0-9]{20})$/.test(job.customerId)) {
      return response.status(409).json({ error: 'Mark a pickup order ready before notifying the customer.' });
    }
    if (statusOnly) {
      const record = await call(recordPath);
      if (record.status === 404) return response.status(200).json({ status: 'No pickup email recorded.' });
      if (!record.ok) throw new Error('Pickup notification state unavailable.');
      const state = unpack((await record.json()).fields);
      if (!state.emailId) return response.status(200).json({ status: 'Email delivery pending confirmation.' });
      return response.status(200).json({ status: state.invoiceId === 'manual-payment-due' ? 'Payment requested · Email sent.' : 'Pickup email sent.' });
    }
    const recipient = await call(`trackerCustomers/${job.customerId}`);
    if (!recipient.ok) throw new Error('Customer unavailable.');
    const customer = unpack((await recipient.json()).fields);
    if (typeof customer.email !== 'string' || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(customer.email)) {
      return response.status(409).json({ error: 'Add a valid customer email before sending.' });
    }
    if (!process.env.RESEND_API_KEY) {
      return response.status(503).json({ error: 'Pickup notification services are unavailable.' });
    }
    const fingerprint = createHash('sha256').update(JSON.stringify([amountCents, paid, customer, job.reference, job.items, job.trackingEnabled])).digest('hex');
    const initial = { fingerprint, startedAt: new Date().toISOString(), emailId: '', invoiceId: '' };
    let record = await call(recordPath, initial, '?currentDocument.exists=false');
    if (!record.ok) record = await call(recordPath);
    if (!record.ok) throw new Error('Pickup notification state unavailable.');
    const saved = await record.json();
    const state = unpack(saved.fields);
    if (state.emailId) return response.status(200).json({ alreadySent: true });
    if (state.fingerprint !== fingerprint || Date.now() - Date.parse(state.startedAt) > 23 * 60 * 60 * 1000) {
      return response.status(409).json({ error: 'A previous send needs review before another email can be sent.' });
    }

    const invoiceId = paid ? '' : 'manual-payment-due';
    const emailId = await sendPickupNotification(pickupNotification({ customer, job, paid, amountCents }), `tracker-pickup/${jobId}`);
    const stored = await call(recordPath, { ...state, invoiceId, emailId }, `?currentDocument.updateTime=${encodeURIComponent(saved.updateTime)}`);
    if (!stored.ok) {
      const newest = await call(recordPath);
      if (!newest.ok || unpack((await newest.json()).fields).emailId !== emailId) throw new Error('Delivery status could not be saved.');
    }
    return response.status(200).json({ sent: true });
  } catch {
    return response.status(503).json({ error: 'Pickup email could not be confirmed. Retry with the same payment status and amount.' });
  }
}
