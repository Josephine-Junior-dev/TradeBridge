import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"GET, OPTIONS"};
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
Deno.serve(async(req)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="GET"&&req.method!=="POST")return json({error:"Method not allowed"},405);
 const auth=req.headers.get("Authorization")||"";
 if(!auth.startsWith("Bearer "))return json({error:"Sign in required"},401);
 const sb=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_ANON_KEY")!,{global:{headers:{Authorization:auth}}});
 const {data:{user},error}=await sb.auth.getUser();
 if(error||!user)return json({error:"Invalid session"},401);
 const symbols=["bitcoin","ethereum","solana"];
 try{
  const cg=await fetch("https://api.coingecko.com/api/v3/simple/price?ids=bitcoin%2Cethereum%2Csolana&vs_currencies=usd&include_24hr_change=true&include_last_updated_at=true");
  if(!cg.ok)throw new Error("Crypto market provider temporarily unavailable");
  const coins=await cg.json();
  const assets=[
   {symbol:"BTC",name:"Bitcoin",asset_class:"crypto",price:coins.bitcoin?.usd??null,change_24h:coins.bitcoin?.usd_24h_change??null,currency:"USD",source:"CoinGecko",quote_updated_at:coins.bitcoin?.last_updated_at?new Date(coins.bitcoin.last_updated_at*1000).toISOString():null},
   {symbol:"ETH",name:"Ethereum",asset_class:"crypto",price:coins.ethereum?.usd??null,change_24h:coins.ethereum?.usd_24h_change??null,currency:"USD",source:"CoinGecko",quote_updated_at:coins.ethereum?.last_updated_at?new Date(coins.ethereum.last_updated_at*1000).toISOString():null},
   {symbol:"SOL",name:"Solana",asset_class:"crypto",price:coins.solana?.usd??null,change_24h:coins.solana?.usd_24h_change??null,currency:"USD",source:"CoinGecko",quote_updated_at:coins.solana?.last_updated_at?new Date(coins.solana.last_updated_at*1000).toISOString():null}
  ];
  const stockKey=Deno.env.get("ALPHAVANTAGE_API_KEY");
  if(stockKey){
   const stocks=await Promise.all(["AAPL","MSFT","NVDA"].map(async symbol=>{
    try{const r=await fetch("https://www.alphavantage.co/query?function=GLOBAL_QUOTE&symbol="+symbol+"&apikey="+stockKey);const j=await r.json();const q=j["Global Quote"]||{};return {symbol,name:symbol,asset_class:"equity",price:Number(q["05. price"])||null,change_24h:Number(String(q["10. change percent"]||"").replace("%",""))||null,currency:"USD",source:"Alpha Vantage",latest_trading_day:q["07. latest trading day"]||null};}catch{return {symbol,name:symbol,asset_class:"equity",price:null,change_24h:null,currency:"USD",source:"Alpha Vantage",latest_trading_day:null}}
   }));
   assets.push(...stocks);
  }
  return json({assets,as_of:new Date().toISOString(),live:true,note:"Market data may be delayed and provider rate limits apply."});
 }catch(e){return json({error:e.message||"Market data unavailable"},502)}
});