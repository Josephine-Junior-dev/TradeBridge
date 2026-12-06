# TradeBridge
**Financial infrastructure, made accessible.**

TradeBridge is a sandbox-first fintech platform concept inspired by developer-oriented brokerage infrastructure. The app foundation now includes Supabase authentication, authenticated Edge Function source code for market data, AI chat and simulated crypto trading.

## Features in this stage
- Mobile-responsive fintech dashboard.
- Supabase email/password authentication.
- Live BTC, ETH and SOL market quotes via CoinGecko.
- Optional AAPL, MSFT and NVDA quotes via Alpha Vantage.
- TradeBridge AI educational chat powered by Groq.
- Private AI chat history stored per user.
- Simulated crypto buy/sell orders using virtual cash.
- User-isolated watchlists, paper portfolios, orders and AI history with RLS.

## Connect and deploy
Follow **[SETUP.md](SETUP.md)**. It explains the SQL migrations, Edge Function deployment, required secrets and GitHub Pages publishing.

The app reuses the existing Garage Operations Supabase project. It does not create a new Supabase project.

## Important product boundary
Paper trading is simulated only. The app does not connect to a brokerage, execute real orders, hold assets, accept deposits or withdrawals, or provide investment advice. Real brokerage and financial services require licensed partners, legal/regulatory review, security controls and operational readiness in each market.

## License
MIT
