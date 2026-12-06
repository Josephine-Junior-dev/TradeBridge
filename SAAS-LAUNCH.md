# TradeBridge SaaS launch setup

This release adds a subscription-ready SaaS foundation. It does not turn TradeBridge into a broker and does not activate real-money trading.

## 1. Run the database migration
In the existing Garage Operations Supabase project, open SQL Editor and run the complete contents of `supabase/saas-schema.sql`. Do not create another Supabase project.

## 2. Create Stripe products and recurring prices
In Stripe, create three recurring USD prices:
- Starter: $9.99 / month
- Pro: $19.99 / month
- Premium: $39.99 / month

Copy each Stripe Price ID (starts with `price_`). Confirm the products describe software features only. Configure your public business details, support contact, refund/cancellation terms and tax settings in Stripe before accepting payments.

## 3. Add Supabase Edge Function secrets
In Supabase Project Settings → Edge Functions → Secrets, add:
- `STRIPE_SECRET_KEY` — Stripe secret API key (never put it in frontend config).
- `STRIPE_PRICE_STARTER` — Starter recurring Price ID.
- `STRIPE_PRICE_PRO` — Pro recurring Price ID.
- `STRIPE_PRICE_PREMIUM` — Premium recurring Price ID.

The project already uses `SUPABASE_SERVICE_ROLE_KEY` for trusted Edge Function work. Never expose it in the browser.

## 4. Deploy functions
Deploy `supabase/functions/billing` with JWT verification enabled.
Deploy `supabase/functions/billing-webhook` with JWT verification disabled because Stripe calls it directly. Use Supabase CLI:
```sh
supabase functions deploy billing
supabase functions deploy billing-webhook --no-verify-jwt
```

## 5. Configure Stripe webhook
In Stripe Developers → Webhooks, add endpoint:
`https://ptluwoeogfkqavhspdjj.supabase.co/functions/v1/billing-webhook`

Subscribe to:
- `checkout.session.completed`
- `customer.subscription.created`
- `customer.subscription.updated`
- `customer.subscription.deleted`

Copy the endpoint signing secret (starts with `whsec_`) into Supabase Edge Function secrets as `STRIPE_WEBHOOK_SECRET`.

## 6. Test before launch
Use Stripe test mode first. Create a test customer, complete Starter checkout, confirm Stripe redirects back, and verify `tb_subscriptions` changes to active after the webhook. Test cancellation in the Stripe customer portal. Do not switch to live mode until legal pages, support, taxes, cancellation/refund policy, privacy, security and provider data rights are reviewed.

## Current limitations
- Prices and checkout UI are implemented, but payments remain unavailable until Stripe products, secrets, functions and webhook are configured.
- The current webhook maps subscription price IDs to plan tiers. Review the handler and test all lifecycle events before live billing.
- Market-data provider access and redistribution rights must be confirmed for paid US customers.
- TradeBridge remains market research, portfolio workspace and simulated trading software—not a broker, investment adviser, custodian or execution venue.
