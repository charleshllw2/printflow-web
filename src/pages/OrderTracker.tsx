import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { doc, onSnapshot } from 'firebase/firestore';
import { Helmet } from 'react-helmet-async';
import { db } from '../lib/firebase';
import { STAGES, requestedTime, type TrackingView } from '../tracker/model';
import '../styles/OrderTracker.css';

function StageIcon({ index }: { index: number }) {
 const drawings = [
 <><rect x="5" y="6" width="38" height="26" rx="3"/><path d="M18 41h12M24 32v9M17 19l5 5 9-9"/></>,
  <><path d="M12 17V5h24v12M11 32H5V17h38v15h-6M12 27h24v16H12zM34 24h3M16 35h16M16 39h12"/></>,
  <><rect x="5" y="8" width="38" height="33" rx="4"/><path d="M5 17h38M10 13h2M17 13h2M12 23h24v12H12zM19 31q-4-4 0-7M25 31q-4-4 0-7M31 31q-4-4 0-7"/></>,
  <><path d="M7 39h34M10 36h28v-5H10zM11 28h27M13 28V14l15-7 11 5M13 22h25v5H13M27 7V4M37 12l5 2"/></>,
  <><path d="M17 6l-8 4-6 10 9 5 4-5v22h16V20l4 5 9-5-6-10-8-4q-7 8-14 0z"/><path d="M20 19a4 4 0 0 1 8 0c0 4-4 3-4 7M24 31h.01"/></>,
  <><path d="M17 6l-8 4-6 10 9 5 4-5v22h16V20l4 5 9-5-6-10-8-4q-7 8-14 0z"/><path d="M18 27l5 5 9-11"/><circle cx="39" cy="38" r="7" fill="var(--pf-purple)"/><path d="M35.5 38l2 2 4-4"/></>,
 ];
 return <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{drawings[index]}</svg>;
}
function ProductionProgress({ stage, delivery }: Pick<TrackingView, 'stage' | 'delivery'>) {
 const labels = ['Order received', 'Printing', 'DTF oven', 'Heat press', 'Quality check', delivery === 'pickup' ? 'Ready for pickup' : 'Ready for delivery'];
 const current = Math.max(0, Math.min(STAGES.length - 1, Math.trunc(stage)));
 const progress = current === STAGES.length - 1 ? 100 : ((current + .5) / STAGES.length) * 100;
 return <section className="pf-production-progress" aria-labelledby="pf-production-progress-title">
  <style>{`
.pf-production-progress{background:#141216;border:1px solid #3b3040;border-radius:16px;padding:clamp(16px,3vw,28px);margin:24px 0 30px;overflow:hidden}
.pf-production-progress__header{display:flex;align-items:end;justify-content:space-between;gap:10px;margin-bottom:18px}
.pf-production-progress__header h2{margin:0;font-size:clamp(1.15rem,2.8vw,1.55rem);color:#fff}
.pf-production-progress__count{white-space:nowrap;font-size:.78rem;font-weight:700;letter-spacing:.04em;color:#e5c6fa}
.pf-production-progress__track{height:12px;background:#302a35;border:1px solid #49404f;border-radius:999px;overflow:hidden}
.pf-production-progress__fill{height:100%;border-radius:999px;background:linear-gradient(90deg,#8c23de,#c76bff);transition:width .45s ease}
.pf-production-progress__stages{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));list-style:none;padding:0;margin:14px 0 0;gap:5px}
.pf-production-progress__stage{min-width:0;text-align:center;color:#b2a8b8;display:flex;flex-direction:column;align-items:center;gap:8px}
.pf-production-progress__stage svg{width:clamp(30px,6vw,50px);height:clamp(30px,6vw,50px);padding:6px;box-sizing:content-box;background:#241e28;border:1px solid #42374a;border-radius:11px;color:#89909a}
.pf-production-progress__stage.is-done{color:#e8dcee}
.pf-production-progress__stage.is-done svg{color:#cf95ff;border-color:#7e419f;background:#291631}
.pf-production-progress__stage.is-current{color:#fff;font-weight:800}
.pf-production-progress__stage.is-current svg{color:#fff;background:#7b2cae;border-color:#e3b3ff;box-shadow:0 0 0 2px #b956f34d}
.pf-production-progress__label{font-size:clamp(.62rem,1.4vw,.9rem);line-height:1.25;overflow-wrap:normal;max-width:100%}
.pf-production-progress__current{margin:18px 0 0!important;font-size:.9rem;color:#e5c6fa!important}
@media(max-width:480px){.pf-production-progress{padding:14px 7px}.pf-production-progress__header,.pf-production-progress__current{margin-inline:7px!important}.pf-production-progress__stages{gap:3px}.pf-production-progress__stage svg{padding:4px;width:27px;height:27px}.pf-production-progress__label{font-size:10px}.pf-production-progress__track{margin-inline:7px}}
@media(prefers-reduced-motion:reduce){.pf-production-progress__fill{transition:none}}`}</style>
  <div className="pf-production-progress__header"><h2 id="pf-production-progress-title">Your production journey</h2><span className="pf-production-progress__count">Step {current + 1} of {STAGES.length}</span></div>
  <div className="pf-production-progress__track" role="progressbar" aria-label="Order production progress" aria-valuemin={1} aria-valuemax={STAGES.length} aria-valuenow={current + 1} aria-valuetext={labels[current]}><div className="pf-production-progress__fill" style={{width:progress + '%'}}/></div>
  <ol className="pf-production-progress__stages">{labels.map((label,i) => <li key={STAGES[i]} className={'pf-production-progress__stage ' + (i === current ? 'is-current' : i < current ? 'is-done' : '')} aria-current={i === current ? 'step' : undefined}><StageIcon index={i}/><span className="pf-production-progress__label">{label}</span></li>)}</ol>
  <p className="pf-production-progress__current"><strong>Current status:</strong> {labels[current]}</p>
 </section>;
}

export default function OrderTracker() {
 const { token = '' } = useParams();
 const [view, setView] = useState<TrackingView | null>(null), [state, setState] = useState('loading');
 useEffect(() => {
  if (!/^[a-f0-9]{64}$/.test(token)) return;
  return onSnapshot(doc(db,'trackerViews',token), { includeMetadataChanges: true }, snapshot => { setView(snapshot.exists() ? snapshot.data() as TrackingView : null); setState(snapshot.exists() ? snapshot.metadata.fromCache ? 'cached' : 'connected' : snapshot.metadata.fromCache ? 'loading' : 'missing'); }, () => setState('error'));
 }, [token]);
 const valid = /^[a-f0-9]{64}$/.test(token);
 return <main className="pf-tracker pf-tracker--customer"><Helmet><title>Private Order Tracking | PrintFlow Studio</title><meta name="robots" content="noindex,nofollow,noarchive"/><meta name="referrer" content="no-referrer"/></Helmet>
  <Link to="/" className="pf-tracker-brand"><img src="/2027/images/d0a0b40c7d97bafc7e80.jpg" alt="PrintFlow Studio"/></Link>
  <p className="pf-eyebrow">YOUR PRINTFLOW ORDER</p><h1>From print to pickup.</h1>
  <p>This private link shows only this job’s production progress. Anyone with the link can view it; share it only with people involved in your order.</p>
  {(!valid || state === 'missing') ? <div role="status" className="pf-tracker-card">This tracking link is unavailable or has been disabled. Contact PrintFlow Studio if you need a new link.</div> : state === 'error' ? <div role="alert">We cannot connect to live tracking. Check your connection and reopen this page. The displayed status may be out of date.</div> : !view ? <p role="status">Connecting to your order…</p> : <>
   <section className="pf-tracker-card" aria-live="polite"><p className="pf-eyebrow">{view.reference}</p><h2>{STAGES[view.stage]}</h2><p>{view.delivery === 'pickup' ? 'Chattanooga pickup' : 'Delivery'} · Requested time: {requestedTime(view.requestedAt)}</p><p>Requested times are preferences, not a confirmed completion promise. We’ll coordinate handoff with you.</p><p>Last updated: {view.updatedAt ? view.updatedAt.toDate().toLocaleString('en-US', { timeZone:'America/New_York' }) + ' Eastern' : 'Saving…'}</p><small>{state === 'cached' ? 'Reconnecting… this is the last saved status. Check your internet connection.' : 'Live connection · updates appear automatically.'}</small></section>
   <ProductionProgress stage={view.stage} delivery={view.delivery}/>
  </>}
  <p><a href="tel:+14235583692">Call PrintFlow Studio: (423) 558-3692</a> · <a href="mailto:hello@printflowstudio.com">Email us</a></p>
 </main>;
}
