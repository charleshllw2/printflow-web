/**
 * Pure, fail-closed reconciliation for a trusted Stripe invoice retrieved
 * server-side after verification of the webhook signature. No I/O or writes.
 * Intentionally not wired to production until sandbox + rules are verified.
 */
const validRef = /^PF-[A-Z0-9]{8}$/;
const validInvoice = /^in_[A-Za-z0-9]{8,90}$/;
const validCustomer = /^cus_[A-Za-z0-9]{8,90}$/;
const isCents = amount => Number.isSafeInteger(amount) && amount >= 0;
export function reconcileInvoice({binding, invoice, livemode, verifiedStripePaymentCents}) {
  if (typeof livemode !== 'boolean' || !binding || !invoice ||
      binding.livemode !== livemode || invoice.livemode !== livemode ||
      !validRef.test(binding.orderRef ?? '') ||
      !validInvoice.test(binding.invoiceId ?? '') ||
      !validCustomer.test(binding.stripeCustomerId ?? '') ||
      !isCents(binding.approvedTotalCents) || binding.approvedTotalCents === 0 ||
      invoice.id !== binding.invoiceId ||
      invoice.metadata?.printflowOrderRef !== binding.orderRef ||
      invoice.customer !== binding.stripeCustomerId ||
      invoice.currency !== 'usd' || binding.currency !== 'usd' ||
      invoice.total !== binding.approvedTotalCents ||
      !isCents(invoice.amount_paid) || !isCents(invoice.amount_remaining)) {
    return {accepted: false, reason: 'invoice_binding_mismatch'};
  }
  if (invoice.status === 'paid') {
    if (invoice.amount_remaining !== 0 || invoice.amount_paid !== binding.approvedTotalCents ||
        invoice.paid_out_of_band === true || verifiedStripePaymentCents !== binding.approvedTotalCents) {
      return {accepted: false, reason: 'amount_not_settled'};
    }
    // verifiedStripePaymentCents must be established by server-side retrieval of settled Stripe
    // payments for this exact invoice (not customer-supplied, or inferred from email/metadata).
    // This is invoice settlement, not a payout or a production-stage change.
    return {accepted: true, paymentStatus: 'paid', orderRef: binding.orderRef, invoiceId: invoice.id};
  }
  if (invoice.status === 'open') {
    if (invoice.amount_paid + invoice.amount_remaining !== binding.approvedTotalCents) {
      return {accepted: false, reason: 'amount_not_reconciled'};
    }
    return {accepted: true, paymentStatus: invoice.amount_paid > 0 ? 'partial' : 'awaiting_payment', orderRef: binding.orderRef, invoiceId: invoice.id};
  }
  if (['void', 'uncollectible'].includes(invoice.status)) {
    return {accepted: true, paymentStatus: 'review_required', orderRef: binding.orderRef, invoiceId: invoice.id};
  }
  return {accepted: false, reason: 'unsupported_invoice_status'};
}
