import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { GoogleAuthProvider, onAuthStateChanged, signInWithEmailAndPassword, signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { OWNER_UID, STAGES, requestedTime, type Customer, type Item, type Job } from '../tracker/model';
import { changeJob, createJob, saveCustomer, updateCustomerContact, watchCustomers, watchJobs, watchWebsiteQuotes, type WebsiteQuote } from '../tracker/store';
import '../styles/OrderTracker.css';
import OrderTextConsentControls from '../tracker/OrderTextConsentControls';
import {sendToBookkeeping, bookkeepingDetails, bookkeepingEnabled, canSyncBookkeeping, privateNotesWithBookkeeping, humanOrderNotes} from '../tracker/bookkeeping';
function CustomerJobs({ customer, report, onSaved }: { customer: Customer; report: (s: string) => void; onSaved: () => void }) {
 const [busy, setBusy] = useState(false);
 const [items, setItems] = useState<Item[]>([{description:'',size:'',quantity:1}]);
 async function submit(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();const form=event.currentTarget, data=new FormData(form);setBusy(true);report('');
  try {
   const syncEnabled = bookkeepingEnabled();
   const book = syncEnabled ? bookkeepingDetails(data) : undefined;
   const jobId = await createJob({customerId:customer.id,title:String(data.get('title')).trim(),items:items.map(i=>({...i,description:i.description.trim(),size:i.size.trim()})),artwork:String(data.get('artwork')).trim(),notes:privateNotesWithBookkeeping(String(data.get('notes')).trim(),book),requestedAt:data.get('requestedAt') ? new Date(String(data.get('requestedAt'))).toISOString() : '',delivery:data.get('delivery') as 'pickup'|'delivery'});
   form.reset();setItems([{description:'',size:'',quantity:1}]);
   if(syncEnabled){
    try { const ref=await sendToBookkeeping(jobId); report('Order '+ref+' saved. Bookkeeping entry queued. Tracking link is ready.'); }
    catch { report('Order and private bookkeeping draft saved. Sync not confirmed; retry from order details, not by creating another order.'); }
   }else report('Order saved. Its tracking link is ready to copy in the orders table.');
   onSaved();
  } catch { report('Order was not saved. Check all fields and your connection, then try again.'); } finally {setBusy(false);}
 }
 async function saveContact(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
  const data = new FormData(event.currentTarget);
  setBusy(true);
  try {
   await updateCustomerContact(customer.id, { phone: String(data.get('phone')), email: String(data.get('email')) });
   report('Customer details saved.');
  } catch (error) {
   report(error instanceof Error ? error.message : 'Customer details could not be saved.');
  } finally {
   setBusy(false);
  }
 }
 return <section><h2>{customer.name}</h2><p>{customer.phone || 'No phone saved'} · {customer.email || 'No email saved'}</p>
  <details className="pf-tracker-card"><summary>Customer details</summary>
   <form key={`${customer.phone}|${customer.email}`} onSubmit={event => void saveContact(event)}>
    <label>Customer phone (optional)<input name="phone" type="tel" defaultValue={customer.phone} maxLength={32}/></label>
    <label>Customer email (optional)<input name="email" type="email" defaultValue={customer.email} maxLength={254}/></label>
    <button disabled={busy}>Save contact details</button>
   </form>
  </details>
  <details className="pf-tracker-card" open><summary>Add order for {customer.name}</summary><form onSubmit={submit}>
   <label>Job title (private)<input name="title" required maxLength={160}/></label>
   <p>Items, sizes &amp; quantities (private)</p>
   {items.map((item,i)=><div className="pf-tracker-items" key={i}>
    <label>Item {i+1}<input required maxLength={120} aria-label={`Item ${i+1} description`} value={item.description} onChange={e=>setItems(items.map((v,j)=>i===j?{...v,description:e.target.value}:v))}/></label>
    <label>Size<input maxLength={80} aria-label={`Item ${i+1} size`} value={item.size} onChange={e=>setItems(items.map((v,j)=>i===j?{...v,size:e.target.value}:v))}/></label>
    <label>Qty<input type="number" min="1" max="10000" required aria-label={`Item ${i+1} quantity`} value={item.quantity} onChange={e=>setItems(items.map((v,j)=>i===j?{...v,quantity:Number(e.target.value)}:v))}/></label>
    {items.length>1&&<button type="button" aria-label={`Remove item ${i+1}`} onClick={()=>setItems(items.filter((_,j)=>i!==j))}>Remove</button>}
   </div>)}
   {items.length<10&&<button type="button" onClick={()=>setItems([...items,{description:'',size:'',quantity:1}])}>Add item</button>}
   <label>Artwork details or existing file location (private)<textarea name="artwork" maxLength={3000}/></label>
   <label>Internal notes (private)<textarea name="notes" maxLength={bookkeepingEnabled()?2700:3000}/></label>
   <label>Pickup or delivery<select name="delivery"><option value="pickup">Chattanooga pickup</option><option value="delivery">Delivery</option></select></label>
   <label>Requested time (your device’s local time; optional)<input type="datetime-local" name="requestedAt"/></label>
   <small>The requested time and delivery method will appear on the customer’s page. Contact details, job title, items, artwork and internal notes will stay private.</small>
   {bookkeepingEnabled() && <fieldset className="pf-tracker-card"><legend>Bookkeeping (private)</legend>
    <p>Leave unknown amounts blank. The accounting sheet will flag missing tax and costs for your review.</p>
    <label>How did the order arrive?<select name="bookSource"><option>Order Desk</option><option>Phone</option><option>Website</option><option>Social</option><option>Referral</option><option>Other</option></select></label>
    <label>Quoted total or tax-exclusive price (USD)<input name="bookPrice" type="number" min="0" max="999999.99" step="0.01"/></label>
    <label>Sales tax<select name="bookTaxMode"><option value="">To confirm</option><option>Included</option><option>Add on</option><option>Exempt verified</option><option>Actual tax</option></select></label>
    <label>Applicable sales tax rate (%)<input name="bookRate" type="number" min="0" max="100" step="0.01"/></label>
    <label>Actual tax amount (if known)<input name="bookTaxAmount" type="number" min="0" max="999999.99" step="0.01"/></label>
   </fieldset>}
   <div className="pf-tracker-actions"><button disabled={busy}>Save order</button></div>
  </form></details>
 </section>;
}

function PaymentReceipt({ job, customer }: { job: Job; customer: Customer }) {
 const [status, setStatus] = useState('');
 const [receipt, setReceipt] = useState<{ subject: string; body: string; amount: string; date: string; method: string; kind: string; items: string[]; note: string } | null>(null);
 const receiptCard = useRef<HTMLElement>(null);
 const dateParts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
 const today = ['year', 'month', 'day'].map(type => dateParts.find(part => part.type === type)?.value).join('-');

 function prepare(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
  const data = new FormData(event.currentTarget);
  const amount = Number(data.get('amount'));
  const date = String(data.get('date') ?? '');
  const method = String(data.get('method') ?? '');
  const kind = String(data.get('kind') ?? '');
  if (!Number.isFinite(amount) || amount < 0.01 || amount > 999999.99 || !date || !method || !kind) return;
  const formatted = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
  const dateLabel = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(date + 'T00:00:00Z'));
  const items = job.items.map(item => item.quantity + ' × ' + item.description + (item.size ? ' · ' + item.size : ''));
  const note = String(data.get('note') ?? '').trim();
  const subject = 'PrintFlow Studio payment receipt · ' + job.reference;
  const body = [
   'Payment receipt',
   'Order ' + job.reference,
   '',
   'Received from ' + customer.name,
   'Payment date ' + dateLabel,
   'Payment method ' + method,
   'Payment type ' + kind,
   'Amount received ' + formatted,
   '',
   ...items,
   '',
   ...(note ? ['Note: ' + note, ''] : []),
   'Thank you for choosing PrintFlow Studio.',
   'printflowstudio.com',
  ].join('\n');
  setStatus('');
  setReceipt({ subject, body, amount: formatted, date: dateLabel, method, kind, items, note });
 }

 async function copyReceipt() {
  if (!receipt) return;
  const plain = 'PrintFlow Studio\n\n' + receipt.body;
  try {
   if (receiptCard.current && typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
    await navigator.clipboard.write([new ClipboardItem({
     'text/html': new Blob([receiptCard.current.outerHTML], { type: 'text/html' }),
     'text/plain': new Blob([plain], { type: 'text/plain' }),
    })]);
    setStatus('Branded receipt copied. Paste it into your email composer.');
    return;
   }
  } catch {
   // Fall back to plain text when the browser blocks formatted clipboard content.
  }
  try {
   await navigator.clipboard.writeText(plain);
   setStatus('Receipt copied. Paste it into your conversation with the customer.');
  } catch {
   setStatus('Select the receipt text above to copy it manually.');
  }
 }

 async function printReceipt() {
  if (!receipt || !receiptCard.current) return;
  const preview = window.open('', '_blank');
  if (!preview) {
   setStatus('Allow pop-ups for this site to print the receipt.');
   return;
  }
  preview.opener = null;
  const doc = preview.document;
  doc.title = receipt.subject;
  const sheet = doc.importNode(receiptCard.current, true);
  doc.body.style.cssText = 'margin:0;padding:16px;print-color-adjust:exact;-webkit-print-color-adjust:exact';
  doc.body.replaceChildren(sheet);
  const artwork = sheet.querySelector('img');
  if (artwork) {
   try {
    await artwork.decode();
   } catch {
    artwork.remove();
   }
  }
  if (preview.closed) return;
  preview.focus();
  preview.print();
 }

 return <details className="pf-tracker-card" onToggle={event => {
  if (!event.currentTarget.open) { setReceipt(null); setStatus(''); }
 }}>
  <summary>Create receipt</summary>
  <form onSubmit={prepare} onChange={() => { setReceipt(null); setStatus(''); }}>
   <p>Receipt for {customer.name} · Order {job.reference}</p>
   <label>Amount received (USD)<input name="amount" type="number" min="0.01" max="999999.99" step="0.01" required /></label>
   <label>Payment date<input name="date" type="date" defaultValue={today} max={today} required /></label>
   <label>Payment method<select name="method" defaultValue="" required>
    <option value="">Choose a method</option>
    {['Zelle', 'Cash', 'Card', 'Cash App', 'Venmo', 'Check', 'Other'].map(method => <option key={method}>{method}</option>)}
   </select></label>
   <label>Payment type<select name="kind" defaultValue="" required>
    <option value="">Choose a payment type</option>
    <option>Paid in full</option>
    <option>Deposit</option>
    <option>Partial payment</option>
   </select></label>
   <label>Note to customer (optional)<textarea name="note" rows={3} maxLength={500} /></label>
   <button type="submit">Preview receipt</button>
  </form>
  {receipt && <section aria-label="Payment receipt preview">
   <article ref={receiptCard} style={{ maxWidth: 560, margin: '16px auto', font: '16px/1.45 Arial, sans-serif', backgroundColor: '#f7f4ee', color: '#151218', overflowWrap: 'anywhere' }}>
    <div style={{ backgroundColor: '#090909', color: '#fff', textAlign: 'center', padding: 18, fontSize: 23, fontWeight: 700 }}>PRINTFLOW STUDIO</div>
    <img src="https://www.printflowstudio.com/pickup-ready-purple.jpg" alt="Purple DTF artwork revealed under transfer film on a black shirt" width={560} style={{ display: 'block', width: '100%', height: 'auto' }} />
    <div style={{ padding: 24 }}>
     <strong style={{ display: 'inline-block', backgroundColor: '#b549fa', color: '#090909', padding: '7px 10px' }}>PAYMENT RECEIPT</strong>
     <h3 style={{ font: '36px/1.05 Impact, Arial Black, Arial, sans-serif', color: '#151218', margin: '14px 0' }}>Payment received.</h3>
     <p>Thank you, {customer.name}.</p>
     <div style={{ backgroundColor: '#fff', color: '#151218', padding: 16, borderLeft: '4px solid #b549fa' }}>
      <div>Amount received</div>
      <strong style={{ fontSize: 29 }}>{receipt.amount}</strong>
     </div>
     <p><strong>Order</strong> {job.reference}<br /><strong>Payment date</strong> {receipt.date}<br /><strong>Payment method</strong> {receipt.method}<br /><strong>Payment type</strong> {receipt.kind}</p>
     {receipt.items.length > 0 && <div style={{ borderTop: '1px solid #d8cedd', paddingTop: 12 }}>
      <strong>Order items</strong>
      <ul>{receipt.items.map((item, index) => <li key={index}>{item}</li>)}</ul>
     </div>}
     {receipt.note && <p style={{ whiteSpace: 'pre-wrap' }}><strong>Note</strong><br />{receipt.note}</p>}
     <p style={{ textAlign: 'center', fontSize: 13 }}>PrintFlow Studio · Chattanooga, TN<br />printflowstudio.com</p>
    </div>
   </article>
   <div className="pf-tracker-actions">
    <button type="button" onClick={printReceipt}>Print / Save PDF</button>
    <button type="button" onClick={() => void copyReceipt()}>Copy receipt</button>
    {customer.email && <a className="pf-tracker-link" href={'mailto:' + encodeURIComponent(customer.email) + '?subject=' + encodeURIComponent(receipt.subject) + '&body=' + encodeURIComponent(receipt.body)}>Open plain-text email draft</a>}
   </div>
  </section>}
  <p role="status">{status}</p>
 </details>;
}

function OrderRow({ job, customer, reportOrder }: { job: Job; customer?: Customer; reportOrder: (message: string) => void }) {
 const hasContact = Boolean(customer?.email || customer?.phone);
 const [pickupOpen, setPickupOpen] = useState(false);
 const [expanded, setExpanded] = useState(false);
 const [busy, setBusy] = useState(false);
 function report(message: string) { reportOrder(message ? `${job.reference} · ${message}` : ''); }
 async function syncStage() {
  if(!canSyncBookkeeping(job.createdAt))return;
  try{await sendToBookkeeping(job.id);}catch{report('Order status saved. Bookkeeping sync needs retry from Details.');}
 }
 async function orderUpdate(job: Job, stage: 'started'|'pickup', version: number, payment?: {paid:boolean;amountCents:number;invoiceId?:string}) {
  const user=auth.currentUser;
  if (!user) throw Error('Sign in to notify the customer.');
  const response=await fetch('/api/tracker-order-update',{
   method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${await user.getIdToken()}`},
   body:JSON.stringify({jobId:job.id,stage,version,...payment}),
  });
  const data=await response.json();
  if (!response.ok) throw Error(data.error || 'Delivery could not be confirmed.');
  return data as {legacy?:boolean;alreadyNotified?:boolean;result?:Record<string,string|boolean>};
 }
 function updateStatus(data:{alreadyNotified?:boolean;result?:Record<string,string|boolean>}) {
  if(data.alreadyNotified)return 'Order saved. A pickup notification already exists.';
  const result=data.result??{};
  const labels=[result.sms==='accepted'?'Text accepted':result.sms==='already-reserved'?'Text already attempted':result.sms==='needs-review'?'Text needs review':'No text sent',
   result.email==='accepted'?'Email accepted':result.email==='already-reserved'?'Email already attempted':result.email==='needs-review'?'Email needs review':'No email sent'];
  return 'Order saved. '+(result.review?'Check order details before notifying.':labels.join(' · ')+'.');
 }
 async function update(job: Job, stage: number, enabled = job.trackingEnabled) {
  setBusy(true);report('');let saved=false;try {await changeJob(job,stage,enabled);saved=true;
   if(import.meta.env.VITE_TRACKER_ORDER_UPDATES === 'true' && hasContact && job.stage!==stage && stage===1){
    const result=await orderUpdate(job,'started',job.version+1);
    report(result.legacy?'Order updated.':updateStatus(result));
   }else report(!hasContact && enabled && job.stage !== stage
    ? 'Order updated. Use Details → Copy tracking link to share it in your conversation.'
    : 'Order updated.');
  }catch(e){report(e instanceof Error?e.message:'Update failed. Please try again.');}finally{if(saved&&job.stage!==stage)await syncStage();setBusy(false);}
 }
 async function sendPickup(event: FormEvent<HTMLFormElement>, job: Job) {
  event.preventDefault();
  const data = new FormData(event.currentTarget);
  const payment = data.get('paid');
  const total = String(data.get('total'));
  if (import.meta.env.VITE_TRACKER_ORDER_UPDATES !== 'true' && !customer?.email) {
   report('Add the customer’s email under Customer details before sending.');
   return;
  }
  if (!/^[0-9]+(?:[.][0-9]{1,2})?$/.test(total) || (payment === 'no' && Number(total) <= 0)) {
   report(payment === 'no' ? 'Enter an amount due greater than zero.' : 'Enter a valid order total.');
   return;
  }
  const user = auth.currentUser;
  if (!user) {
   report('Sign in again before sending the pickup email.');
   return;
  }
  setBusy(true);
  report('');
  try {
   if (job.stage !== STAGES.length - 1) throw new Error('Save the order as Ready for pickup before notifying the customer.');
   if(import.meta.env.VITE_TRACKER_ORDER_UPDATES === 'true'){
    const result=await orderUpdate(job,'pickup',job.version,{paid:payment==='yes',amountCents:Math.round(Number(total)*100),invoiceId:payment==='no'?String(data.get('stripeInvoiceId')??'').trim():undefined});
    if(!result.legacy){report(updateStatus(result));setPickupOpen(false);return;}
    if(!customer?.email){report('Order saved. Add an email to send the existing pickup notice.');return;}
   }
   const result = await fetch('/api/tracker-pickup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await user.getIdToken()}` },
    body: JSON.stringify({ jobId: job.id, paid: payment === 'yes', amountCents: Math.round(Number(total) * 100) }),
   });
   const state = await result.json();
   if (!result.ok) throw new Error(state.error);
   report(state.alreadySent ? 'The pickup email was already sent for this order.' : 'Pickup email sent.');
   setPickupOpen(false);
  } catch (error) {
   report(error instanceof Error ? error.message : 'Pickup email could not be confirmed.');
  } finally {
   setBusy(false);
  }
 }
 async function checkPickup(job: Job) {
  setBusy(true);
  try {
   const token = await auth.currentUser?.getIdToken();
   if (!token) throw new Error('Sign in to check payment.');
   const result = await fetch('/api/tracker-pickup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ jobId: job.id, statusOnly: true }),
   });
   const data = await result.json();
   if (!result.ok) throw new Error(data.error);
   report(`${job.reference} · ${data.status}`);
  } catch (error) {
   report(error instanceof Error ? error.message : 'Payment status could not be checked.');
  } finally {
   setBusy(false);
  }
 }
 async function copy(job: Job) {const url=`${window.location.origin}/track/${job.token}`;try{await navigator.clipboard.writeText(url);report('Tracking link copied. Paste it into your conversation with the customer.');}catch{report('Copy was unavailable. Select and copy the tracking link shown below.');}}

 async function selectStage(stage: number) {
  report('');
  setPickupOpen(false);
  if (hasContact && job.delivery === 'pickup' && stage === STAGES.length - 1) {
   setBusy(true);
   try {
    await changeJob(job, stage);
    report(job.trackingEnabled
     ? 'Ready for pickup saved. The customer’s tracking page is updated. Sending a notification is optional.'
     : 'Ready for pickup saved. The customer’s tracking link is disabled.');
    setPickupOpen(true);
    await syncStage();
   } catch (error) {
    report(error instanceof Error ? error.message : 'Pickup status could not be saved. Please try again.');
   } finally { setBusy(false); }
  } else {
   await update(job, stage);
  }
 }
 return <>
  <tr>
   <th scope="row">{job.title}<small>{job.reference}</small></th>
   <td>{customer?.name ?? 'Customer unavailable'}</td>
   <td>{job.delivery === 'pickup' ? 'Pickup' : 'Delivery'}</td>
   <td>{requestedTime(job.requestedAt)}</td>
   <td>
    <select aria-label={`Status for ${job.reference}`} disabled={busy || !customer} value={job.stage} onChange={event => void selectStage(Number(event.target.value))}>
     {STAGES.map((stage, index) => <option key={stage} value={index}>{job.delivery === 'pickup' && index === STAGES.length - 1 ? 'Ready for pickup' : stage}</option>)}
    </select>
   </td>
   <td><button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{expanded ? 'Hide details' : 'Details'}</button></td>
  </tr>
  {(expanded || pickupOpen) && <tr className="pf-order-details"><td colSpan={6}>
   {expanded && <>
   <ul>{job.items.map((item,i)=><li key={i}>{item.quantity} × {item.description}{item.size?` · ${item.size}`:''}</li>)}</ul>
   {job.artwork&&<p>Artwork: {job.artwork}</p>}{humanOrderNotes(job.notes)&&<p>Internal notes: {humanOrderNotes(job.notes)}</p>}
   {(import.meta.env.VITE_ORDER_TEXT_CONSENT_PREVIEW === 'true'||import.meta.env.VITE_TRACKER_ORDER_UPDATES === 'true') && customer?.phone && <OrderTextConsentControls jobId={job.id} phone={customer.phone}/>} 
   {customer && <PaymentReceipt job={job} customer={customer} />}
   {canSyncBookkeeping(job.createdAt) && <details className="pf-tracker-card"><summary>Accounting sync</summary>
    <p>Retry the private accounting entry if needed. Existing workbook figures are never overwritten by a blank retry.</p>
    <button type="button" disabled={busy} onClick={async()=>{setBusy(true);try{const ref=await sendToBookkeeping(job.id);report('Bookkeeping entry queued for '+ref+'.');}catch(error){report(error instanceof Error?error.message:'Bookkeeping sync could not be confirmed.');}finally{setBusy(false);}}}>Sync order to bookkeeping</button>
   </details>}
   <p>Last updated: {job.updatedAt?.toDate().toLocaleString()||'Saving…'}</p>
   {hasContact && job.delivery === 'pickup' && job.stage === STAGES.length - 1 &&
    <button disabled={busy} onClick={() => void checkPickup(job)}>Check payment &amp; email status</button>}

   {hasContact && job.delivery === 'pickup' && job.stage === STAGES.length - 1 && <button disabled={busy} onClick={() => setPickupOpen(true)}>Notify customer</button>}
   {job.trackingEnabled?<><button disabled={busy} onClick={()=>copy(job)}>Copy tracking link</button><a className="pf-tracker-link" href={`/track/${job.token}`} target="_blank" rel="noreferrer">{window.location.origin}/track/{job.token}</a><button disabled={busy} onClick={()=>update(job,job.stage,false)}>Disable tracking link</button></>:<><p>Customer tracking is disabled.</p><button disabled={busy} onClick={()=>update(job,job.stage,true)}>Enable tracking link</button></>}

   </>}
   {pickupOpen && hasContact && job.stage === STAGES.length - 1 && <form onSubmit={event => void sendPickup(event, job)}>
    <p>Ready for pickup is saved. Complete this form only if you want to notify the customer.</p>
    <label>Has the customer paid?<select name="paid" required defaultValue="">
     <option value="" disabled>Select payment status</option><option value="yes">Yes, send receipt</option><option value="no">No, send payment request</option>
    </select></label>
    <label>{import.meta.env.VITE_TRACKER_ORDER_UPDATES === 'true'?'Amount paid or balance due (USD)':'Order total (USD)'}<input name="total" type="number" min="0" max="999999.99" step="0.01" required/></label>
    {import.meta.env.VITE_TRACKER_ORDER_UPDATES === 'true' && <label>Existing Stripe invoice ID (optional, unpaid only)<input name="stripeInvoiceId" maxLength={93} placeholder="in_…"/><small>Use an open invoice for this order and customer, with the matching balance and printflowOrderRef in Stripe. Leave blank to skip card payment.</small></label>}
    <button disabled={busy}>{import.meta.env.VITE_TRACKER_ORDER_UPDATES === 'true'?'Notify customer':'Send pickup email'}</button>
    <button type="button" disabled={busy} onClick={() => setPickupOpen(false)}>Skip notification</button>
   </form>}

  </td></tr>}
 </>;
}

function WebsiteQuoteInbox() {
 const [quotes,setQuotes]=useState<WebsiteQuote[]|null>(null);
 const [error,setError]=useState(false);
 useEffect(()=>watchWebsiteQuotes(rows=>{setQuotes(rows);setError(false);},()=>setError(true)),[]);
 return <section className="pf-tracker-card" aria-label="Website inquiries">
  <h2>Website inquiries</h2><p>Quotes, general inquiries and artwork requests appear here automatically once private intake is enabled. Review and confirm each potential order before creating a job. These are not paid orders.</p>
  {error?<p role="alert">Website inquiry inbox is not connected or permissions are not yet configured.</p>:!quotes?<p role="status">Loading website inquiries…</p>:!quotes.length?<p>No website inquiries yet.</p>:quotes.map(q=><details key={q.id} className="pf-tracker-card"><summary>{q.name} — {q.kind==='contact'?'General inquiry':q.kind==='artwork'?'Artwork request':'Quote'} — {q.design||q.service} — {new Date(q.createdAt).toLocaleString()}</summary>
   <p>Reference: {q.reference}</p><p>Email: <a href={'mailto:'+q.email}>{q.email}</a>{q.phone?' · '+q.phone:''}</p>
   {q.organization&&<p>Organization: {q.organization}</p>}<p>Service: {q.service}{q.quantity?' · Quantity: '+q.quantity:''}</p>
   {q.design&&<p>Design: {q.design}</p>}{q.size&&<p>Size: {q.size}</p>}{q.variant&&<p>Variant: {q.variant}</p>}
   {(q.purpose||q.locations||q.artworkStatus)&&<p>Purpose: {q.purpose} · Placement: {q.locations} · Artwork: {q.artworkStatus}</p>}{(q.dateNeeded||q.delivery)&&<p>Requested date: {q.dateNeeded} · Delivery: {q.delivery}</p>}
   {q.notes&&<p style={{whiteSpace:'pre-wrap'}}>Details: {q.notes}</p>}{q.artworkReference&&<p>Artwork: {q.artworkReference}</p>}
  </details>)}
 </section>;
}

export default function OrderDesk() {
 const [user,setUser]=useState<User|null>(null),[checking,setChecking]=useState(true),[customers,setCustomers]=useState<Customer[]>([]),[selected,setSelected]=useState<Customer|null>(null),[search,setSearch]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[loaded,setLoaded]=useState(false);
 useEffect(()=>onAuthStateChanged(auth,u=>{setUser(u);setChecking(false);}),[]);
 useEffect(()=>{if(user?.uid!==OWNER_UID)return;return watchCustomers(rows=>{setCustomers(rows);setLoaded(true);},()=>setMessage('The customer directory could not load. Check your connection and permissions.'));},[user]);
 const [orders, setOrders] = useState<Job[] | null>(null);
 const [ordersError, setOrdersError] = useState(false);
 const [orderSearch, setOrderSearch] = useState('');
 const [stageFilter, setStageFilter] = useState('');
 const [view, setView] = useState<'orders'|'new'|'quotes'>('orders');
 useEffect(() => {
  if (user?.uid !== OWNER_UID) return;
  return watchJobs(null, rows => { setOrders(rows); setOrdersError(false); }, () => setOrdersError(true));
 }, [user?.uid]);
 const customersById = new Map(customers.map(customer => [customer.id, customer]));
 const query = orderSearch.trim().toLowerCase();
 const visibleOrders = orders?.filter(job =>
  (stageFilter === '' || job.stage === Number(stageFilter)) &&
  [job.reference, job.title, customersById.get(job.customerId)?.name].some(value => value?.toLowerCase().includes(query))
 ) ?? [];
 async function login(event?:FormEvent<HTMLFormElement>) {event?.preventDefault();setBusy(true);setMessage('');try{if(event){const d=new FormData(event.currentTarget);await signInWithEmailAndPassword(auth,String(d.get('email')),String(d.get('password')));}else await Promise.race([signInWithPopup(auth,new GoogleAuthProvider()),new Promise((_,reject)=>setTimeout(()=>reject(new Error('popup-timeout')),30000))]);}catch{setMessage('Sign-in did not complete. Allow the Google popup in Chrome or Safari, or use your existing website email and password.');}finally{setBusy(false);}}
 async function addCustomer(event:FormEvent<HTMLFormElement>){event.preventDefault();const form=event.currentTarget,d=new FormData(form);setBusy(true);setMessage('');try{const c=await saveCustomer({name:String(d.get('name')),phone:String(d.get('phone')),email:String(d.get('email'))});setSelected(c);setSearch('');form.reset();form.closest('details')?.removeAttribute('open');setMessage('Customer selected. Fill in the order below.');}catch(e){setMessage(e instanceof Error?e.message:'Customer could not be saved.');}finally{setBusy(false);}}
 const filtered=customers.filter(c=>c.name.toLowerCase().includes(search.toLowerCase())||c.phone.replace(/\D/g,'').includes(search.replace(/\D/g,''))&&/\d/.test(search));
 return <main className="pf-tracker pf-order-desk"><Helmet><title>Private Order Desk | PrintFlow Studio</title><meta name="robots" content="noindex,nofollow,noarchive"/><meta name="referrer" content="no-referrer"/></Helmet>
  <header><Link className="pf-tracker-brand" to="/"><img src="/printflow-logo-transparent.png" alt="PrintFlow Studio"/></Link>{user&&<button onClick={()=>{setSelected(null);setCustomers([]);setLoaded(false);setOrders(null);setOrdersError(false);void signOut(auth);}}>Sign out</button>}</header>
  <p className="pf-eyebrow">OWNER WORKSPACE</p><h1>Orders &amp; customers.</h1>
  {message&&<div role="status" className="pf-tracker-alert">{message}</div>}
  {checking?<p role="status">Checking sign-in…</p>:!user?<section className="pf-tracker-card"><h2>Sign in to your order desk</h2><p>Owner access only. Use charleshllw2@gmail.com.</p><button disabled={busy} onClick={()=>void login()}>Continue with Google</button><details><summary>Use existing website email and password</summary><form onSubmit={login}><label>Email<input name="email" type="email" autoComplete="username" defaultValue="charleshllw2@gmail.com" required/></label><label>Password<input name="password" type="password" autoComplete="current-password" required/></label><button disabled={busy}>Sign in</button></form></details></section>:user.uid!==OWNER_UID?<section className="pf-tracker-card"><h2>Owner account required</h2><p>This account cannot access customers or orders. Sign out and use the owner account.</p></section>:<>
   <nav className="pf-tracker-actions" aria-label="Order Desk views">
    <button type="button" aria-pressed={view==='quotes'} className="stage-button" onClick={()=>setView('quotes')}>Website Inquiries</button>
    <button type="button" aria-pressed={view==='new'} className="stage-button" onClick={()=>setView('new')}>+ New Order</button>
    <button type="button" aria-pressed={view==='orders'} className="stage-button" onClick={()=>setView('orders')}>All Orders</button>
   </nav>
   {view==='quotes'&&<WebsiteQuoteInbox/>}
   <section aria-labelledby="all-orders-heading" hidden={view!=='orders'}>
    <h2 id="all-orders-heading">All orders</h2>
    <div className="pf-order-filters">
     <label>Search orders<input type="search" value={orderSearch} onChange={event => setOrderSearch(event.target.value)} placeholder="Customer, job title, or order number"/></label>
     <label>Filter by status<select value={stageFilter} onChange={event => setStageFilter(event.target.value)}>
      <option value="">All statuses</option>
      {STAGES.map((stage, index) => <option key={stage} value={index}>{stage}</option>)}
     </select></label>
    </div>
    {ordersError ? <p role="alert">Orders could not load. Refresh the page and check your connection.</p>
     : !orders || !loaded ? <p role="status">Loading orders…</p>
     : !visibleOrders.length ? <p>{orders.length ? 'No orders match these filters.' : 'No orders yet. Choose New Order to add your first job.'}</p>
     : <div className="pf-order-table" tabIndex={0} role="region" aria-label="Orders table">
      <table aria-label="All orders">
       <thead><tr><th scope="col">Order</th><th scope="col">Customer</th><th scope="col">Fulfillment</th><th scope="col">Requested</th><th scope="col">Status</th><th scope="col">Actions</th></tr></thead>
       <tbody>{visibleOrders.map(job => <OrderRow key={job.id} job={job} customer={customersById.get(job.customerId)} reportOrder={setMessage}/>)}</tbody>
      </table>
     </div>}
   </section>
   <section aria-labelledby="new-order-heading" hidden={view!=='new'}>
   <h2 id="new-order-heading">Create a new order</h2><p>1. Choose a returning customer or add a new one. 2. Fill in the order and save.</p>
   <div className="pf-tracker-grid"><aside><label>Find customer by name or phone<input type="search" value={search} onChange={e=>setSearch(e.target.value)}/></label>
    {!loaded?<p role="status">Loading directory…</p>:<label>Choose customer<select value={selected?.id??''} onChange={e=>{setSelected(customers.find(c=>c.id===e.target.value)??null);setMessage('');}}><option value="">Select a customer</option>{selected&&!filtered.some(c=>c.id===selected.id)&&<option value={selected.id}>{selected.name}</option>}{filtered.map(c=><option key={c.id} value={c.id}>{c.name}{c.phone?` · ${c.phone}`:''}</option>)}</select>{!filtered.length&&<small>No matching customers. Add a new customer below.</small>}</label>}
    <details className="pf-tracker-card"><summary>+ Add new customer</summary><form onSubmit={addCustomer}><p>Only a name is required. For Facebook or Instagram orders, leave both contact fields blank and share the tracking link in your conversation.</p><label>First and last name<input name="name" required maxLength={120}/></label><label>Phone (optional)<input name="phone" type="tel" maxLength={32}/></label><label>Email (optional)<input name="email" type="email" maxLength={254}/></label><button disabled={busy}>Save customer</button></form></details>
   </aside>{selected?<CustomerJobs key={selected.id} customer={customers.find(customer => customer.id === selected.id) ?? selected} report={setMessage} onSaved={()=>{setView('orders');setOrderSearch('');setStageFilter('');}}/>:<section className="pf-tracker-card"><h2>Select a customer</h2><p>Choose a returning customer or add someone new. The order form will open automatically.</p></section>}</div>
   </section>
  </>}
 </main>;
}
