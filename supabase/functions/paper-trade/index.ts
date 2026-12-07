import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const authorization = req.headers.get("Authorization") || "";
  if (!authorization.startsWith("Bearer ")) return json({ error: "Please sign in first." }, 401);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  if (!supabaseUrl || !anonKey) return json({ error: "Paper trading is not configured. Check Supabase project environment settings." }, 503);

  // Use the signed-in user's JWT for every database operation.
  // RLS policies enforce ownership; no service-role secret is needed.
  const db = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  try {
    const { data: { user }, error: authError } = await db.auth.getUser();
    if (authError || !user) return json({ error: "Your session is invalid or expired. Please sign in again." }, 401);

    let payload: { symbol?: string; side?: string; quantity?: number };
    try {
      payload = await req.json();
    } catch {
      return json({ error: "Invalid order request." }, 400);
    }

    const symbol = String(payload.symbol || "").toUpperCase();
    const side = String(payload.side || "").toLowerCase();
    const quantity = Number(payload.quantity);
    const coinIds: Record<string, string> = { BTC: "bitcoin", ETH: "ethereum", SOL: "solana" };

    if (!coinIds[symbol] || !["buy", "sell"].includes(side) ||
        !Number.isFinite(quantity) || quantity <= 0 || quantity > 1000000) {
      return json({ error: "Choose BTC, ETH or SOL and enter a valid positive quantity." }, 400);
    }

    const quoteResponse = await fetch(
      "https://api.coingecko.com/api/v3/simple/price?ids=" + coinIds[symbol] + "&vs_currencies=usd",
    );
    if (!quoteResponse.ok) return json({ error: "The market price provider is temporarily unavailable. Please try again." }, 502);
    const quote = await quoteResponse.json();
    const price = Number(quote[coinIds[symbol]]?.usd);
    if (!Number.isFinite(price) || price <= 0) return json({ error: "A valid indicative price is not available right now." }, 502);

    const { data: portfolios, error: portfolioReadError } = await db
      .from("tb_paper_portfolios")
      .select("*")
      .eq("user_id", user.id)
      .limit(1);
    if (portfolioReadError) throw portfolioReadError;

    let portfolio = portfolios?.[0];
    if (!portfolio) {
      const { data: created, error: createError } = await db
        .from("tb_paper_portfolios")
        .insert({ user_id: user.id, name: "Practice portfolio", currency: "USD", starting_cash: 100000 })
        .select()
        .single();
      if (createError) throw createError;
      portfolio = created;
    }

    const { data: orders, error: ordersError } = await db
      .from("tb_paper_orders")
      .select("id,side,quantity,requested_price")
      .eq("user_id", user.id)
      .eq("portfolio_id", portfolio.id)
      .eq("status", "simulated");
    if (ordersError) throw ordersError;

    const allOrders = orders || [];
    const buys = allOrders.filter((order) => order.side === "buy");
    const sells = allOrders.filter((order) => order.side === "sell");
    const cash = Number(portfolio.starting_cash)
      - buys.reduce((sum, order) => sum + Number(order.quantity) * Number(order.requested_price), 0)
      + sells.reduce((sum, order) => sum + Number(order.quantity) * Number(order.requested_price), 0);

    const held = buys.filter((order) => order.symbol === symbol)
      .reduce((sum, order) => sum + Number(order.quantity), 0)
      - sells.filter((order) => order.symbol === symbol)
      .reduce((sum, order) => sum + Number(order.quantity), 0);

    const notional = quantity * price;
    if (side === "buy" && notional > cash) return json({ error: "Not enough virtual cash in your practice portfolio." }, 400);
    if (side === "sell" && quantity > held) return json({ error: "You do not hold enough " + symbol + " in this practice portfolio." }, 400);

    const { data: order, error: insertError } = await db
      .from("tb_paper_orders")
      .insert({
        user_id: user.id,
        portfolio_id: portfolio.id,
        symbol,
        asset_class: "crypto",
        side,
        order_type: "market",
        quantity,
        requested_price: price,
        status: "simulated",
      })
      .select()
      .single();

    if (insertError) throw insertError;

    return json({
      order,
      price,
      notional,
      virtual_cash_after: cash + (side === "buy" ? -notional : notional),
      held_after: held + (side === "buy" ? quantity : -quantity),
      mode: "paper",
    });
  } catch (error) {
    console.error("paper-trade error:", error);
    const message = error instanceof Error ? error.message : "Unexpected paper trading error.";
    return json({ error: message }, 500);
  }
});
