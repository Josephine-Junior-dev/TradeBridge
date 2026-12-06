import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const enc=new TextEncoder();
const hex=(b:Uint8Array)=>Array.from(b).map(x=>x.toString(16).padStart(2,"0")).join("");
async function verify(payload:string,header:string,secret:string){
 const parts=Object.fromEntries(header.split(",").map(x=>x.split("=",2)));
 const timestamp=parts.t,signature=parts.v1;
 if(!timestamp||!signature||Math.abs(Date.now()/1000-Number(timestamp))>300)return false;
 const key=await crypto.subtle.importKey("raw",enc.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 const digest=hex(new Uint8Array(await crypto.subtle.sign("HMAC",key,enc.encode(timestamp+"."+payload))));
 return digest===signature;
}
Deno.serve(async req=>{
 if(req.method!=="POST")return new Response("Method not allowed",{status:405});
 const raw=await req.text(),sig=req.headers.get("stripe-signature")||"",secret=Deno.env.get("STRIPE_WEBHOOK_SECRET");
 if(!secret||!await verify(raw,sig,secret))return new Response("Invalid Stripe signature",{status:400});
 try{
  const event=JSON.parse(raw),url=Deno.env.get("SUPABASE_URL")!,key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const db=createClient(url,key);
  const {data:existing}=await db.from("tb_billing_events").select("id").eq("id",event.id).maybeSingle();
  if(existing)return new Response(JSON.stringify({received:true,duplicate:true}),{headers:{"Content-Type":"application/json"}});
  const obj=event.data?.object||{};
  const customer=typeof obj.customer==="string"?obj.customer:obj.customer?.id;
  const userId=obj.metadata?.supabase_user_id||obj.client_reference_id||null;
  let update:any=null;
  if(event.type==="checkout.session.completed"&&customer){
   const uid=userId||obj.metadata?.user_id;
   if(uid)update={user_id:uid,stripe_customer_id:customer,stripe_subscription_id:obj.subscription||null,plan:"starter",status:"active",updated_at:new Date().toISOString()};
  }else if(["customer.subscription.created","customer.subscription.updated","customer.subscription.deleted"].includes(event.type)&&customer){
   const {data:row}=await db.from("tb_subscriptions").select("user_id").eq("stripe_customer_id",customer).maybeSingle();
   if(row){
    const price=obj.items?.data?.[0]?.price?.id||"";
    const plan=price===Deno.env.get("STRIPE_PRICE_PREMIUM")?"premium":price===Deno.env.get("STRIPE_PRICE_PRO")?"pro":price===Deno.env.get("STRIPE_PRICE_STARTER")?"starter":"free";
    update={user_id:row.user_id,stripe_customer_id:customer,stripe_subscription_id:obj.id,plan,status:event.type==="customer.subscription.deleted"?"canceled":obj.status,current_period_end:obj.current_period_end?new Date(obj.current_period_end*1000).toISOString():null,cancel_at_period_end:!!obj.cancel_at_period_end,updated_at:new Date().toISOString()};
   }
  }
  if(update){const {error}=await db.from("tb_subscriptions").upsert(update,{onConflict:"user_id"});if(error)throw error;}
  const {error:logError}=await db.from("tb_billing_events").insert({id:event.id,event_type:event.type});if(logError&&logError.code!=="23505")throw logError;
  return new Response(JSON.stringify({received:true}),{headers:{"Content-Type":"application/json"}});
 }catch(e){return new Response(e instanceof Error?e.message:"Webhook error",{status:500})}
});