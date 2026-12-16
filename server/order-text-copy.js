// Builds order-update messages without sending or creating payment requests.
const STOP = 'Reply STOP to opt out.';
const cashAppPattern = /^\$[A-Za-z0-9_]{1,30}$/;
const venmoPattern = /^@[A-Za-z0-9_-]{1,30}$/;
export function orderTextCopy({stage, consent, stopped, alreadySent, trackingToken, paid, amountCents, stripeUrl, cashApp, venmo}) {
  if (!consent || stopped) return {channel:'email'};
  if (alreadySent) return {channel:'none'};
  if (stage !== 'started' && stage !== 'pickup') return {channel:'none'};
  if (stage === 'pickup' && typeof paid !== 'boolean') return {channel:'review'};
  const track = typeof trackingToken === 'string' && /^[a-f0-9]{64}$/.test(trackingToken)
    ? 'https://www.printflowstudio.com/track/' + trackingToken : '';
  if (stage === 'started') {
    if (!track) return {channel:'review'};
    return {channel:'sms', content:`PrintFlow Studio: Your order has started! Track it: ${track}\n${STOP}`};
  }
  let copy = 'PrintFlow Studio: Your order is ready for pickup! Reply to arrange a time.';
  if (!paid) {
    if (!Number.isInteger(amountCents) || amountCents <= 0 || amountCents > 99999999) return {channel:'review'};
    const options = [];
    try {
      const link = new URL(stripeUrl);
      if (link.protocol === 'https:' && ['invoice.stripe.com','checkout.stripe.com'].includes(link.hostname)
          && !link.username && !link.password && !link.port) options.push('Card: ' + link.href);
    } catch { /* Omit unverified or missing payment links. */ }
    if (cashAppPattern.test(cashApp || '')) options.push('Cash App: ' + cashApp);
    if (venmoPattern.test(venmo || '')) options.push('Venmo: ' + venmo);
    copy += `\nBalance: ${new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(amountCents / 100)}.\n`;
    if (options.length) copy += options.join('\n') + '\n';
    copy += 'Paying cash? Just reply.';
  }
  return {channel:'sms', content:copy+'\n'+STOP};
}
