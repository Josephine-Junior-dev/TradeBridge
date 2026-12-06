# TradeBridge connection and deployment guide

TradeBridge now has a browser client, authenticated Supabase Edge Function source code, a live crypto quote integration, an AI chat endpoint and a simulated crypto trading endpoint.

## 1. Supabase project
The browser is configured to use the existing Garage Operations project:
- Project URL: https://ptluwoeogfkqavhspdjj.supabase.co
- Browser key: Supabase publishable key (safe for browser use; RLS remains mandatory)

No new Supabase project is required. Do not add a service-role key to GitHub or browser files.

## 2. Run database SQL
In Supabase Dashboard → SQL Editor, run these files in order:
1. `supabase/schema.sql`
2. `supabase/ai-schema-extra.sql`

The schema creates isolated `tb_*` tables. Row Level Security restricts each customer's rows to their own authenticated user.

## 3. Deploy the three Edge Functions
In Supabase Dashboard → Edge Functions, create each function using the exact folder name below, then paste the corresponding complete `index.ts` file from this repository and deploy:

| Function name | Source file | Purpose |
| --- | --- | --- |
| `market-data` | `supabase/functions/market-data/index.ts` | Live BTC, ETH and SOL quotes; optional US stock quotes |
| `tradebridge-ai` | `supabase/functions/tradebridge-ai/index.ts` | Private authenticated AI chat |
| `paper-trade` | `supabase/functions/paper-trade/index.ts` | Simulated crypto orders with virtual cash |

Keep JWT verification enabled for all three functions. They require a signed-in Supabase user.

## 4. Edge Function secrets
In Supabase Dashboard → Edge Functions → Secrets, check/add:

- `GROQ_API_KEY`: Groq API key used by TradeBridge AI. If the same secret already exists in this Garage Supabase project from PesaAI, reuse it; do not paste it into GitHub.
- `ALPHAVANTAGE_API_KEY`: optional Alpha Vantage key for US stock quotes (AAPL, MSFT, NVDA). Without it, crypto quotes still work.
- `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`: Supabase normally provides these to hosted Edge Functions. Never expose the service-role key in frontend code.

Crypto quotes use CoinGecko's public endpoint and may be rate-limited. All provider data can be delayed or unavailable.

## 5. GitHub Pages
Open repository Settings → Pages:
1. Build and deployment: Deploy from a branch.
2. Branch: `main`.
3. Folder: `/(root)`.
4. Save.

Site URL: https://josephine-junior-dev.github.io/TradeBridge/

## 6. Test in this order
1. Open the live site and create/sign in to a TradeBridge account.
2. Confirm the market header changes to LIVE PROVIDER DATA and BTC/ETH/SOL cards show fetched quotes.
3. Ask TradeBridge AI a basic educational question. If it reports a missing secret, add `GROQ_API_KEY`.
4. Place a small BTC/ETH/SOL paper order. It uses virtual funds only.
5. Sign out and sign in with another test account to confirm each user has a separate portfolio and chat history.

## Current limits and safety
- Paper trading is simulation only; no exchange connection, custody, deposits, withdrawals or real-money orders.
- The AI is educational and is not a financial adviser.
- This is not yet an Alpaca-equivalent brokerage. Real brokerage requires a licensed broker/market-access partner, legal and regulatory review, compliance controls and additional engineering.
- Stock quotes need a provider key and may be subject to provider terms and limits.
- Never ask users to share wallet seed phrases, passwords or private API keys.
