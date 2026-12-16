import { useEffect, useState } from 'react';
import { orderTextPhone, setOrderTextConsent, watchOrderTextConsent, type OrderTextConsent } from './orderTextConsent';
export default function OrderTextConsentControls({jobId,phone}: {jobId:string;phone:string}) {
 const number = orderTextPhone(phone);
 const [consent,setConsent]=useState<OrderTextConsent|null>(null);
 const [ready,setReady]=useState(false), [busy,setBusy]=useState(false), [error,setError]=useState('');
 useEffect(()=>{
  setReady(false); setConsent(null);setError('');
  return watchOrderTextConsent(jobId,value=>{setConsent(value);setReady(true);},()=>{setReady(false);setError('Text preference could not be loaded.');});
 },[jobId]);
 const allowed=Boolean(number && consent?.allowed && consent.phone===number);
 async function change(next:boolean) {
  setBusy(true);setError('');
  try{await setOrderTextConsent(jobId,number,next);}catch{setError('Text preference could not be saved.');}finally{setBusy(false);}
 }
 return <fieldset>
  <legend>Text updates for this order</legend>
  <p>Save consent only after the customer agrees to up to two order texts from PrintFlow Studio. They can reply STOP at any time.</p>
  <label><input type="checkbox" checked={allowed} disabled={!ready||busy||!number} onChange={event=>void change(event.currentTarget.checked)}/> Customer agreed to text updates on this number</label>
  <p>{allowed?'Consent recorded for this order.':'No consent recorded for this number. Email only.'}</p>
  {error && <p role="alert">{error}</p>}
 </fieldset>;
}
