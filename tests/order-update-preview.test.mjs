import {test} from 'node:test';import assert from 'node:assert/strict';
import {previewOrderUpdate as p} from '../server/order-update-preview.js';
const d={stage:'started',trackingToken:'a'.repeat(64),email:'test@example.com',consent:true};
test('consented order gets both channels and only email carries artwork',()=>{const r=p(d);assert.match(r.sms,/started.*\nView your order: .*\nReply STOP/s);assert.equal(r.email.attachments[0].filename,'printflow-started.jpg');assert.doesNotMatch(r.sms,/\.png/);});
test('STOP, no consent, and stage duplicate silence SMS without suppressing legitimate email',()=>{for(const change of [{stopped:true},{consent:false},{alreadySent:true}]){const r=p({...d,...change});assert.equal(r.sms,null);assert.ok(r.email);}});
test('email dedup is independent; invalid or disabled tracking must not send',()=>{assert.equal(p({...d,emailAlreadySent:true}).email,null);assert.equal(p({...d,trackingToken:''}),null);});
test('pickup paid and unpaid both link privately; only unpaid includes balance',()=>{for(const paid of [true,false]){const r=p({...d,stage:'pickup',paid,amountCents:2400,cashApp:'$Example',venmo:'@Example'});assert.match(r.sms,/ready for pickup.*View your order/s);assert.equal(r.email.attachments[0].filename,'printflow-pickup.jpg');assert.equal(r.sms.includes('Balance:'),!paid);assert.equal(r.email.text.includes('Balance:'),!paid);}});

test('uses PrintFlow handles, secure card link, and clickable more options only if unpaid',()=>{
 const o={...d,stage:'pickup',amountCents:2400,cashApp:'$Example',venmo:'@Example',stripeUrl:'https://invoice.stripe.com/i/test'};
 const u=p({...o,paid:false}); const z=p({...o,paid:true});
 assert.match(u.sms,/Cash App: \$Example/); assert.match(u.sms,/Venmo: @Example/);
 assert.match(u.email.html,/href="https:\/\/invoice.stripe.com\/i\/test"/);
 assert.match(u.email.html,/href="sms:\+14235583692"/);
 assert.doesNotMatch(z.email.html,/invoice.stripe|sms:|Cash App|Venmo/);
 assert.doesNotMatch(p({...o,paid:false,stripeUrl:''}).sms,/Card:/);
});
