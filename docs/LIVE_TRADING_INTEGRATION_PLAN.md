# TradeBridge Live Trading Integration Plan

## Current status

TradeBridge currently supports simulated paper orders only. The live-trading integration is **not enabled**. Do not label simulated orders, balances, holdings, or returns as real.

The target product is a customer-connected platform for:
- Cryptocurrency spot trading through an approved exchange integration.
- Actual listed shares through an appropriately authorised broker integration.
- Separate practice and live portfolios, with strict account and provider isolation.

## Provider research and integration constraints

### Cryptocurrency: Luno (candidate only)

Luno publishes an API that supports market data, account balances, order status, and order placement. Its API documentation describes API keys created from an individual Luno account, including trading permissions.

Official documentation: https://www.luno.com/en/developers/api

Important integration gate:
- An individual API key is not automatically a supported customer OAuth/third-party connection model.
- Before building customer account linking, obtain written confirmation from Luno about third-party platform distribution, customer consent, permitted API-key handling, commercial use, supported Kenyan account products and markets, and applicable Kenyan authorisation requirements.
- Never ask a customer to paste an API secret into browser code, chat, or an untrusted form.
- Do not request withdrawal or transfer permissions. If an approved integration is eventually permitted, begin with the minimum permissions needed and keep withdrawals disabled.

### Stocks: Interactive Brokers (candidate only)

IBKR publishes a Web API supporting account information and order placement. Its current documentation distinguishes individual Client Portal Gateway access from third-party developer OAuth onboarding.

Official documentation:
- https://www.interactivebrokers.com/docs/web-api/getting-started
- https://www.interactivebrokers.com/support/faq/content/apply-rest-web-api-29950119
- https://www.interactivebrokers.com/docs/web-api/v1/endpoints/orders/place-order

Important integration gate:
- Individual Client Portal Gateway access is not the same as a scalable third-party customer-connect flow.
- IBKR states third-party products distributed to external traders should start its third-party onboarding process. Obtain written approval and the correct authentication model before implementing customer account linking or submitting customer orders.
- Confirm account eligibility, country availability, actual-share trading permissions, market-data entitlements, fees, and all relevant legal obligations.

## Required architecture (after provider approval)

1. Keep provider credentials and tokens server-side only, in Supabase Edge Function secrets or an appropriately secured token store. Never expose exchange secrets, broker tokens, service-role keys, or private credentials in frontend JavaScript.
2. Use separate provider adapters, for example `crypto-provider` and `stock-broker-provider`, with a common internal order/portfolio interface.
3. Require a signed-in user and verify ownership of every provider connection and order on the server. Enforce row-level security on all user-owned records.
4. Use an explicit, user-confirmed LIVE mode. Practice mode remains the default.
5. Before sending an order, show the instrument, side, quantity/cash amount, order type, estimated value, fees where available, provider account, and a final confirmation.
6. Apply server-side limits, idempotency keys, duplicate-order protection, market/session checks, order-state reconciliation, audit logs, and clear failure handling.
7. Never store or display a simulated balance as a real provider balance. Clearly label quote timestamps, data delays, and source.
8. Keep deposits, withdrawals, custody, pooled funds, and transfers out of scope unless separately approved and legally authorised.

## Release gates

Live order submission must remain disabled until all are satisfied:
- Written provider approval for the intended third-party/customer integration.
- Legal review of TradeBridge's role and required licences/registrations in every target market, including Kenya.
- Provider sandbox or paper testing completed.
- Security review of authentication, token storage, RLS, audit logs, and order confirmation.
- Reconciliation tests for partial fills, rejected/cancelled orders, timeouts, retries, and duplicate submissions.
- Clear customer disclosures for fees, market risk, execution, data delays, and provider responsibilities.

## Immediate next steps

1. Contact Luno and IBKR using their official developer/business onboarding channels and request confirmation of the permitted third-party integration model.
2. Do not collect customer API secrets or accept real-money orders while approval is pending.
3. Continue improving the existing paper-trading experience and prepare provider-neutral interfaces and tests without connecting live credentials.
