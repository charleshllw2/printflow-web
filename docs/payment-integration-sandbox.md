# PrintFlow Studio — payment integration sandbox

Status: groundwork only. This branch is based on the deployed inquiry-intake fix (0f93d32a8443c57c239ff2c3fb10aac131f5bf17). No production payment or Firestore permission changes. The reconciliation module is deliberately not called by production code.

## Approved customer journey
1. Website inquiry remains a potential order, no payment or shopping cart.
2. Owner approves scope and itemized quote; creates/links one job and one Stripe invoice per approved quote/order reference. Review customer, subtotal, shipping and calculated tax before finalizing; use existing Stripe Tax registration and settings, not a duplicate manual tax charge.
3. Generate invoice using owner-only authenticated server route, an idempotency key scoped to order and quote revision, and customer + order reference metadata. Never authorize requests with a tracking token. Use Stripe-hosted invoice payment URL rather than storing card data.
4. Customer pays in Stripe. A signed, verified webhook is a trigger to retrieve the authoritative invoice and its settled Stripe invoice payments. Check exact saved invoice, order reference, Stripe customer, currency, finalized total, environment and settled payment amount. Persist a private payment binding and status with a deduplicated event/transaction; handle retries and out-of-order events by reading authoritative state. Reject test/live mixing. Refunds, credit notes, voids, disputes, out-of-band payment and amount mismatches need review; never infer funds from a customer redirect or notification.
5. Private Order Desk displays unpaid/partial/paid/review states separately from the physical production stage. Do not mark a job printed or ready just because payment succeeded. Customer tracking must not expose invoice IDs, email, amounts, Stripe URLs, or private accounting data; only approved non-sensitive progress/confirmation.
6. Send authorized notifications only, avoid double billing/accounting entries, and preserve existing tracking access controls.

## Current production findings
- Quote, contact, and DTF artwork intake were live-tested Jan 1, 2027.
- Existing private test tracking page matched Ready for pickup and showed six stages; read-only pickup notice check returned Pickup email sent.
- Current legacy pickup payment request instructs customer to reply to arrange payment. The newer conditional order-update handler can attach a pre-existing, matching invoice at pickup; it is not a verified quote-to-paid reconciliation process.
- The connected Stripe account was live-mode only at review time. Do not create fake live invoices, charges, bookkeeping entries or new production orders for tests.

## Required before production promotion
- Connect an isolated Stripe sandbox, separate Firebase test project/emulator and test email sink. Confirm test/live credentials have distinct scopes and never put live keys in client code. Do not send real customer emails.
- Verify exact owner-only approval and invoice linking flow in sandbox, hosted invoice page with test payment, verified signed webhook and persisted private status, duplicate/replayed/invalid signatures, payment mismatch, failed/partial payment, refund/void/credit note and order tracking privacy.
- Confirm existing tax settings and approved amount in sandbox, order/bookkeeping non-duplication, then review security rules and production migration/rollback with owner.
- Only after successful end-to-end sandbox QA and user approval deploy the reviewed branch to production, keeping main unchanged until approved.

Tests: `node --test tests/order-payment-reconcile.test.mjs`; 15 mock tests passed locally. These are pure verification tests, not proof of a Stripe payment or live webhook.
