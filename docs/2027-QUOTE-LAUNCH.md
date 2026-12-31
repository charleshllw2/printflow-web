# PrintFlow Studio 2027 — branch-only launch candidate

Base commit: a9556b7ca4a76cc2f519bfdbe6ab56442bce3910.
Owner-provided rollback deployment: dpl_6scrXx2ZHzdAYsVx7t9opeyxwtmd.
Do not merge to main, promote a preview, or change domain, payment or tax settings without explicit approval.

The existing Vercel app builds its original routes and APIs, then overlays six quote-first pages. The old shop and product URLs (including premade DTF catalog) redirect to Collections using temporary redirects. Catalog files and records are retained. Existing quote, privacy, order desk and tracking code are preserved. Preview quote submissions fail closed: they send no live emails or Firestore writes. Newsletter uses the existing Google form; do not submit it during staging QA.

## Quote intake
Website Quotes is a private Order Desk tab for unconfirmed quote requests, not paid jobs. Server intake stores one create-only Firestore document per validated request reference. A successful existing quote email precedes intake. The owner can review it and create an order manually from New Order.

Before enabling automatic production intake, review and approve a dedicated least-privilege Firestore service identity for project printflow-studio-e4a98. Provision the service account JSON privately in the Vercel project's production-only PRINTFLOW_INTAKE_SERVICE_ACCOUNT_JSON environment variable. Never paste the key in chat, source, or any public file. Deploy the reviewed Firestore rules separately only with approval; the rule lets the owner read trackerWebsiteIntake and blocks all client writes. Set PRINTFLOW_WEBSITE_INTAKE_ENABLED=true only after approval and isolated integration QA. No Stripe/Square webhook, checkout, payment, or tax settings are changed. The preview cannot write intake or send real quote email; verify deduplication using tests/website-quote-intake.test.mjs and an isolated Firestore test project, not real data.
 
## Verification
Run npm ci, npm run build, npm test, npm run test:seo. On the separate Vercel branch preview check /, /2027/collections, /2027/custom-apparel, /2027/custom-dtf, /2027/contact, /2027/quote-information; existing /request-quote and /privacy-policy, /orders, /admin, /login and authorized tracker routes. Check /shop and every old /shop/<slug> plus /dtf-transfers redirect to Collections. Test phone and computer; inspect all existing site links. No live quote or payment submission. Before midnight record the current production deployment and ensure the candidate build is ready; do not promote or merge until explicit owner approval. At launch use Vercel's approved production promotion or an explicitly approved merge; rollback via Vercel Deployments > prior production deployment > Instant Rollback. No DNS change is needed.
