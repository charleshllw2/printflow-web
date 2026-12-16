import {test} from 'node:test';import assert from 'node:assert/strict';import {dispatchOrderUpdate as run} from '../server/order-update-dispatch.js';
const id='a'.repeat(20), phone='+14235550100';
function fake(changes={}){
 const calls=[], taken=new Set();
 return {calls,loadOwnerOrder:async()=>({stage:1,trackingEnabled:true,trackingToken:'b'.repeat(64),email:'test@example.com',phone,smsConsent:{phone,allowed:true,recordedAt:'2026-12-16'},...changes}),canText:async()=>true,
 reserve:async key=>{if(taken.has(key))return false;taken.add(key);return true;},confirm:async()=>{},
 sendSms:async (...args)=>{calls.push('sms');return 'sms-id';},sendEmail:async (...args)=>{calls.push('email');return 'mail-id';}};
}
test('same stage repeated or concurrent sends each channel once',async()=>{const f=fake();await Promise.all([run(id,'started',f),run(id,'started',f)]);assert.deepEqual(f.calls.sort(),['email','sms']);});
test('STOP, unavailable suppression, or consent for a different phone sends only email',async()=>{for(const f of [Object.assign(fake(),{canText:async()=>false}),Object.assign(fake(),{canText:async()=>{throw Error('offline');}}),fake({smsConsent:{phone:'+14235550101',allowed:true,recordedAt:'2026-12-16'}})]){await run(id,'started',f);assert.deepEqual(f.calls,['email']);}});
test('unknown SMS result is not blindly retried; email still works',async()=>{const f=fake();f.sendSms=async()=>{f.calls.push('sms');throw Error('timeout');};assert.equal((await run(id,'started',f)).sms,'needs-review');await run(id,'started',f);assert.deepEqual(f.calls,['sms','email']);});
test('a different order stage or delivery order cannot trigger pickup text',async()=>{const f=fake({stage:5,delivery:'delivery'});assert.deepEqual(await run(id,'pickup',f),{});assert.equal(f.calls.length,0);});
