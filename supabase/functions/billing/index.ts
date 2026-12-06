import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return reply({error:"Method not allowed"},405);
 try{
  const auth=req.headers.get("Authorization")||"";
  if(!auth.startsWith("Bearer "))return reply({error:"Sign in required"},401);
  const url=Deno.env.get("SUPABASE_URL")!,anon=Deno.env.get("SUPABASE_ANON_KEY")!,secret=Deno.env.get("STRIPE_SECRET_KEY");
  if(!secret)return reply({error:"Billing is not configured yet. Add STRIPE_SECRET_KEY and the Stripe price IDs to Supabase function secrets."},503);
  const sb=createClient(url,anon,{global:{headers:{Authorization:auth}}});
  const {data:{user},error}=await sb.auth.getUser();
  if(error||!user)return reply({error:"Invalid session"},401);
  const body=await req.json().catch(()=>({}));
  const action=body.action;\n  if(action==="checkout"&&Deno.env.get("STRIPE_BILLING_ENABLED")!=="true")return reply({error:"Paid checkout is temporarily disabled while product entitlements and launch compliance are being completed."},503);
  const stripe=async(path:string,params:Record<string,string>)=>{
   const form=new URLSearchParams(params);
   const res=await fetch("https://api.stripe.com/v1/"+path,{method:"POST",headers:{Authorization:"Bearer "+secret,"Content-Type":"application/x-www-form-urlencoded"},body:form});
   const data=await res.json();if(!res.ok)throw new Error(data.error?.message||"Stripe request failed");return data;
  };
  const admin=createClient(url,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const {data:sub}=await admin.from("tb_subscriptions").select("stripe_customer_id").eq("user_id",user.id).maybeSingle();
  if(action==="checkout"){
   const plan=String(body.plan||"");
   const envName=({starter:"STRIPE_PRICE_STARTER",pro:"STRIPE_PRICE_PRO",premium:"STRIPE_PRICE_PREMIUM"} as Record<string,string>)[plan];
   if(!envName)return reply({error:"Choose a paid plan."},400);
   const price=Deno.env.get(envName);if(!price)return reply({error:"This plan is not configured in Stripe yet. Add "+envName+" to Supabase function secrets."},503);
   let customer=sub?.stripe_customer_id;
   if(!customer){const c=await stripe("customers",{email:user.email||"", "metadata[supabase_user_id]":user.id});customer=c.id;await admin.from("tb_subscriptions").upsert({user_id:user.id,stripe_customer_id:customer,plan:"free",status:"free"},{onConflict:"user_id"});}
   const session=await stripe("checkout/sessions",{"mode":"subscription","customer":customer,"line_items[0][price]":price,"line_items[0][quantity]":"1","success_url":String(body.success_url||"https://tradebridge-4gw11ahxm-josephine6.vercel.app/?billing=success"),"cancel_url":String(body.cancel_url||"https://tradebridge-4gw11ahxm-josephine6.vercel.app/?billing=cancelled"),"allow_promotion_codes":"true"});
   return reply({url:session.url});
  }
  if(action==="portal"){
   if(!sub?.stripe_customer_id)return reply({error:"No paid billing profile exists yet."},400);
   const session=await stripe("billing_portal/sessions",{"customer":sub.stripe_customer_id,"return_url":String(body.return_url||"https://tradebridge-4gw11ahxm-josephine6.vercel.app/")});
   return reply({url:session.url});
  }
  if(action==="status"){
   const {data}=await sb.from("tb_subscriptions").select("plan,status,current_period_end,cancel_at_period_end").eq("user_id",user.id).maybeSingle();
   return reply({subscription:data||{plan:"free",status:"free"}});
  }
  return reply({error:"Unknown billing action"},400);
 }catch(e){return reply({error:e instanceof Error?e.message:"Billing request failed"},500)}
});