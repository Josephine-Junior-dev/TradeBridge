# TradeBridge
**Financial infrastructure, made accessible.**

TradeBridge is a sandbox-first fintech platform concept inspired by developer-oriented brokerage infrastructure. This first release is a responsive product foundation, not a broker or live trading venue.

## Current foundation
- Responsive dashboard and navigation for Overview, Markets, Portfolio, Activity, Developers, API Playground and Learn.
- Sandbox/demo-data disclosures.
- Optional Supabase Auth integration.
- Initial database schema for isolated user workspaces, watchlists, paper portfolios, simulated orders and API usage.

## Supabase setup
1. Reuse the existing Garage Operations Supabase project.
2. Run supabase/schema.sql in Supabase SQL Editor.
3. Copy config.example.js to config.js and add the project URL and publishable/anon key.
4. Never put a service-role key or private API secret in browser code. Keep server secrets in Edge Function secrets.

## GitHub Pages
Open repository Settings → Pages, choose Deploy from a branch, select main and /(root), then save.
Expected URL: https://josephine-junior-dev.github.io/TradeBridge/

## Important boundary
Displayed prices are illustrative placeholders. The app does not connect to exchanges, execute orders, hold assets or accept deposits. Real-money brokerage, securities, custody, payment and virtual-asset services require appropriate licensed partners, regulatory review, security controls and operational readiness in each target market. Do not market this preview as a functioning broker.

## Roadmap
1. Product foundation and Supabase authentication.
2. Verified market-data provider integration.
3. Paper-trading ledger and portfolio calculations.
4. Authenticated developer API via Edge Functions.
5. Usage metering, subscriptions and business workspaces.
6. Licensed financial partner integrations, subject to legal and compliance approval.

## License
MIT
