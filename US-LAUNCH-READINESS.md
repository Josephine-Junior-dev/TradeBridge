# TradeBridge US launch readiness

TradeBridge is being prepared as a US-facing market research and simulated trading SaaS. The software is not a brokerage, investment adviser, custodian or execution venue.

## Current implementation status
- Supabase authentication and per-user workspace foundation: present; still requires a full independent security review.
- Market-data and AI Edge Functions: present; data rights, provider limits, reliability and paid-tier usage controls still need verification.
- Simulated trading: present; transaction integrity and portfolio accounting need testing.
- Pricing page and Stripe checkout/customer-portal code: committed; billing is intentionally disabled by default.
- Subscription and webhook database foundation: committed; lifecycle events must be tested in Stripe test mode.
- Admin, support workflow, feature entitlements, complete portfolio management, full watchlists and legal documents: still require implementation.

## Do not accept paid customers yet
Keep `STRIPE_BILLING_ENABLED` unset or not equal to `true`. The checkout function refuses paid checkout until the app's plan entitlements, customer support, policies, security testing and Stripe test flow are ready.

## Before a US public launch
1. Have US fintech counsel review the exact features and marketing claims. Do not describe TradeBridge as a broker, investment adviser or registered platform unless the appropriate status is obtained.
2. Confirm commercial redistribution rights and display requirements for every market-data feed, including crypto and US equities.
3. Publish reviewed Terms of Service, Privacy Policy, cookie/analytics notice, risk disclosures, refund/cancellation policy and support contact.
4. Configure Stripe business identity, recurring products, taxes, customer portal and webhook events. Test renewals, failed payments, cancellations and refunds.
5. Implement server-enforced plan entitlements and AI/API usage metering before charging.
6. Complete RLS tests with two unrelated users, Edge Function authorization tests, dependency review, backups, monitoring and incident response.
7. Test signup, email verification, password recovery, deletion/export requests, billing, cancellation and support from a US customer journey.
8. Review accessibility, mobile layouts, page performance and customer onboarding.

Pricing shown in the app is proposed launch pricing, not a live offer until checkout is enabled and the features are available.
