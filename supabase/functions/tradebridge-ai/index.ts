import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
Deno.serve(async(req)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return json({error:"Method not allowed"},405);
 const auth=req.headers.get("Authorization")||"";
 if(!auth.startsWith("Bearer "))return json({error:"Sign in to use TradeBridge AI"},401);
 const sb=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_ANON_KEY")!,{global:{headers:{Authorization:auth}}});
 const {data:{user},error}=await sb.auth.getUser();
 if(error||!user)return json({error:"Your session has expired. Sign in again."},401);
 const key=Deno.env.get("GROQ_API_KEY");
 if(!key)return json({error:"TradeBridge AI is not configured yet. Add GROQ_API_KEY to Supabase Edge Function secrets."},503);
 try{
  const body=await req.json();const messages=Array.isArray(body.messages)?body.messages:[];
  const clean=messages.filter((m:any)=>["user","assistant"].includes(m.role)&&typeof m.content==="string").slice(-12).map((m:any)=>({role:m.role,content:m.content.slice(0,4000)}));
  if(!clean.length||!clean.some((m:any)=>m.role==="user"))return json({error:"Enter a question first."},400);
  const response=await fetch("https://api.groq.com/openai/v1/chat/completions",{method:"POST",headers:{"Authorization":"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify({model:"llama-3.3-70b-versatile",temperature:0.35,max_tokens:900,messages:[{role:"system",content:"You are TradeBridge AI, an educational assistant for financial technology, market terminology, APIs, risk management and simulated trading. Explain clearly and neutrally. You are not a licensed financial adviser, broker, exchange or tax professional. Never promise returns, predict guaranteed prices, or tell a user what asset to buy or sell. Do not execute trades, request passwords, private keys, seed phrases or API secrets. Explain risks and distinguish educational information from verified live market data. If asked for personal investment advice, give general educational factors and recommend an appropriately licensed professional."},...clean]})});
  const result=await response.json();
  if(!response.ok)return json({error:result.error?.message||"AI provider request failed"},502);
  return json({reply:result.choices?.[0]?.message?.content||"I could not generate a response. Please try again."});
 }catch(e){return json({error:e.message||"AI request failed"},500)}
});