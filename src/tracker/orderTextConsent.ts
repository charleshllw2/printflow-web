import { doc, onSnapshot, serverTimestamp, setDoc, type Timestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';

export type OrderTextConsent = { phone: string; allowed: boolean; recordedAt: Timestamp };
export function orderTextPhone(phone: string) {
 const digits = phone.trim().replace(/[\s().+-]/g,'');
 const domestic = digits.length===11 && digits.startsWith('1') ? digits.slice(1) : digits;
 return /^[2-9]\d{9}$/.test(domestic) ? '+1'+domestic : '';
}
export function watchOrderTextConsent(jobId: string, next:(consent:OrderTextConsent|null)=>void, error:()=>void) {
 return onSnapshot(doc(db,'trackerOrderTextConsent',jobId), snapshot => next(snapshot.exists() ? snapshot.data() as OrderTextConsent : null), error);
}
export async function setOrderTextConsent(jobId: string, phone: string, allowed: boolean) {
 if (!/^\+1[2-9]\d{9}$/.test(phone)) throw Error('Add a valid US phone number first.');
 await setDoc(doc(db,'trackerOrderTextConsent',jobId), {phone,allowed,recordedAt:serverTimestamp()});
}
