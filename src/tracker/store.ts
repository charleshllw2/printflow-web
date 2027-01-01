import { collection, doc, getDocs, onSnapshot, query, where, runTransaction, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { phoneKey, trackingToken, type Customer, type Item, type Job } from './model';
export function watchCustomers(next: (rows: Customer[]) => void, error: (e: Error) => void) {
 return onSnapshot(collection(db, 'trackerCustomers'), s => next(s.docs.map(d => ({ ...d.data(), id: d.id } as Customer)).sort((a,b) => a.name.localeCompare(b.name))), error);
}
export function watchJobs(customerId: string | null, next: (rows: Job[]) => void, error: (e: Error) => void) {
 const jobs = collection(db, 'trackerJobs');
 const source = customerId === null ? jobs : query(jobs, where('customerId', '==', customerId));
 return onSnapshot(source, s => next(s.docs.map(d => ({ ...d.data(), id: d.id } as Job)).sort((a,b) => (b.updatedAt?.toDate().getTime() || 0) - (a.updatedAt?.toDate().getTime() || 0))), error);
}
function contactDetails(input: Pick<Customer, 'phone' | 'email'>) {
 const phone = input.phone.trim();
 const email = input.email.trim();
 if (phone) phoneKey(phone);
 if (email && (email.length > 254 || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email))) {
  throw new Error('Enter a valid customer email address.');
 }
 return { phone, email };
}

async function findCustomerByPhone(phone: string, excludeId?: string) {
 if (!phone) return;
 const key = phoneKey(phone);
 const customers = await getDocs(collection(db, 'trackerCustomers'));
 const match = customers.docs.find(customer => {
  const existing = customer.data().phone;
  if (customer.id === excludeId || typeof existing !== 'string' || !existing) return false;
  try { return phoneKey(existing) === key; } catch { return false; }
 });
 if (match) return { ...match.data(), id: match.id } as Customer;
}

export async function saveCustomer(input: Omit<Customer, 'id'>) {
 const customer = { name: input.name.trim(), ...contactDetails(input) };
 const match = await findCustomerByPhone(customer.phone);
 if (match) return match;
 const records = collection(db, 'trackerCustomers');
 const fallback = doc(records);
 const preferred = customer.phone ? doc(records, phoneKey(customer.phone)) : fallback;
 return runTransaction(db, async tx => {
  const existing = await tx.get(preferred);
  if (existing.exists() && existing.data().phone && phoneKey(existing.data().phone) === preferred.id) {
   return { ...existing.data(), id: preferred.id } as Customer;
  }
  const ref = existing.exists() ? fallback : preferred;
  tx.set(ref, { ...customer, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  return { ...customer, id: ref.id };
 });
}

export async function updateCustomerContact(customerId: string, input: Pick<Customer, 'phone' | 'email'>) {
 const customer = contactDetails(input);
 if (await findCustomerByPhone(customer.phone, customerId)) {
  throw new Error('That phone number is already saved on another customer.');
 }
 await updateDoc(doc(db, 'trackerCustomers', customerId), { ...customer, updatedAt: serverTimestamp() });
}
export async function createJob(input: { customerId: string; title: string; items: Item[]; artwork: string; notes: string; requestedAt: string; delivery: 'pickup' | 'delivery' }) {
 const ref = doc(collection(db, 'trackerJobs')), token = trackingToken(), reference = 'PF-' + ref.id.slice(0,8).toUpperCase();
 const batch = writeBatch(db);
 batch.set(ref, { ...input, token, reference, stage: 0, version: 1, trackingEnabled: true, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
 batch.set(doc(db, 'trackerViews', token), { jobId: ref.id, reference, stage: 0, requestedAt: input.requestedAt, delivery: input.delivery, updatedAt: serverTimestamp() });
 await batch.commit(); return ref.id;
}
export async function changeJob(job: Job, stage: number, trackingEnabled = job.trackingEnabled) {
 await runTransaction(db, async tx => {
  const ref = doc(db,'trackerJobs',job.id), snapshot = await tx.get(ref);
  if (!snapshot.exists() || snapshot.data().version !== job.version) throw new Error('This job changed on another device. Review the latest stage and try again.');
  tx.update(ref, { stage, trackingEnabled, version: job.version + 1, updatedAt: serverTimestamp() });
  const viewRef = doc(db,'trackerViews',job.token);
  if (trackingEnabled) tx.set(viewRef, { jobId: job.id, reference: job.reference, stage, requestedAt: job.requestedAt, delivery: job.delivery, updatedAt: serverTimestamp() });
  else tx.delete(viewRef);
 });
}

export type WebsiteQuote = {id:string;reference:string;kind:'quote'|'contact'|'artwork';name:string;email:string;phone:string;organization:string;service:string;design:string;quantity:string;size:string;variant:string;purpose:string;locations:string;artworkStatus:string;dateNeeded:string;delivery:string;notes:string;artworkReference:string;createdAt:string};
export function watchWebsiteQuotes(next:(rows:WebsiteQuote[])=>void,error:(e:Error)=>void) {
 return onSnapshot(query(collection(db,'trackerWebsiteIntake'),where('kind','in',['quote','contact','artwork'])),snapshot=>next(snapshot.docs.map(d=>({...d.data(),id:d.id} as WebsiteQuote)).sort((a,b)=>b.createdAt.localeCompare(a.createdAt))),error);
}
