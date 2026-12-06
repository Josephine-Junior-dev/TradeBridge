import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
Deno.serve(async(req)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return json({error:"Method not allowed"},405);
 const auth=req.headers.get("Authorization")||"";if(!auth.startsWith("Bearer "))return json({error:"Sign in first"},401);
 const url=Deno.env.get("SUPABASE_URL")!,anon=Deno.env.get("SUPABASE_ANON_KEY")!,service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!service)return json({error:"Paper trading backend is not configured"},503);
 const userClient=createClient(url,anon,{global:{headers:{Authorization:auth}}});const {data:{user}}=await userClient.auth.getUser();if(!user)return json({error:"Invalid session"},401);
 const admin=createClient(url,service);
 try{
  const {symbol,side,quantity}=await req.json();const sym=String(symbol||"").toUpperCase();const qty=Number(quantity);
  const ids:any={BTC:"bitcoin",ETH:"ethereum",SOL:"solana"};if(!ids[sym]||!["buy","sell"].includes(side)||!Number.isFinite(qty)||qty<=0||qty>1000000)return json({error:"Use BTC, ETH or SOL and a valid positive quantity."},400);
  const q=await fetch("https://api.coingecko.com/api/v3/simple/price?ids="+ids[sym]+"&vs_currencies=usd");if(!q.ok)return json({error:"Could not obtain a current indicative price"},502);const market=await q.json();const price=Number(market[ids[sym]]?.usd);if(!price)return json({error:"Price unavailable"},502);
  let {data:portfolios,error}=await admin.from("tb_paper_portfolios").select("*").eq("user_id",user.id).limit(1);
  if(error)throw error;let portfolio=portfolios?.[0];
  if(!portfolio){const created=await admin.from("tb_paper_portfolios").insert({user_id:user.id,name:"Practice portfolio",currency:"USD",starting_cash:100000}).select().single();if(created.error)throw created.error;portfolio=created.data}
  const {data:orders,error:orderErr}=await admin.from("tb_paper_orders").select("id,side,quantity,requested_price").eq("user_id",user.id).eq("portfolio_id",portfolio.id).eq("symbol",sym).eq("status","simulated");if(orderErr)throw orderErr;
  const buys=(orders||[]).filter((o:any)=>o.side==="buy");const sells=(orders||[]).filter((o:any)=>o.side==="sell");
  const cash=Number(portfolio.starting_cash)-(buys.reduce((s:number,o:any)=>s+Number(o.quantity)*Number(o.requested_price),0))+(sells.reduce((s:number,o:any)=>s+Number(o.quantity)*Number(o.requested_price),0));
  const held=buys.reduce((s:number,o:any)=>s+Number(o.quantity),0)-sells.reduce((s:number,o:any)=>s+Number(o.quantity),0);
  const amount=qty*price;if(side==="buy"&&amount>cash)return json({error:"Not enough virtual cash in your practice portfolio."},400);if(side==="sell"&&qty>held)return json({error:"You do not hold enough "+sym+" in this practice portfolio."},400);
  const inserted=await admin.from("tb_paper_orders").insert({user_id:user.id,portfolio_id:portfolio.id,symbol:sym,asset_class:"crypto",side,order_type:"market",quantity:qty,requested_price:price,status:"simulated"}).select().single();if(inserted.error)throw inserted.error;
  return json({order:inserted.data,price,notional:amount,virtual_cash_after:cash+(side==="buy"?-amount:amount),held_after:held+(side==="buy"?qty:-qty),mode:"paper"});
 }catch(e){return json({error:e.message||"Paper trade failed"},500)}
});