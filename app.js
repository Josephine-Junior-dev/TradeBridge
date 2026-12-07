(()=> {
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
let client=null,user=null,chat=[],marketAssets=[];
const cfg=window.APP_CONFIG||window.APP_CONFIGS||{};
const url=cfg.SUPABASE_URL||cfg.supabaseUrl||cfg.url||cfg.supabase?.url;
const key=cfg.SUPABASE_ANON_KEY||cfg.supabaseAnonKey||cfg.anonKey||cfg.publishableKey||cfg.supabase?.anonKey;
const toast=m=>{const t=$("#toast");t.textContent=m;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2800)};
function setStatus(id,msg){const el=$(id);if(el)el.textContent=msg}
function renderUser(){const label=user?.email?.split("@")[0]||"Guest workspace";$("#user-label").textContent=label;$("#user-email").textContent=user?.email||"Explore TradeBridge";$("#auth-button").textContent=user?"Sign out":"Sign in";$("#top-auth").textContent=user?"Sign out":"Sign in";if(user){$("#welcome-title").innerHTML="Welcome to your<br><span>financial workspace.</span>";setStatus("#ai-status","");loadChat()}else{chat=[];$("#ai-messages").innerHTML='<div class="ai-bubble assistant">Hello! I’m TradeBridge AI. Sign in to start a private educational chat.</div>';setStatus("#market-status","SIGN IN FOR MARKET DATA")}}
if(window.supabase&&url&&key){try{client=window.supabase.createClient(url,key);client.auth.getSession().then(({data})=>{user=data.session?.user||null;renderUser();if(user)loadMarkets()});client.auth.onAuthStateChange((_e,s)=>{user=s?.user||null;renderUser();if(user){loadMarkets();if(marketTimer)clearInterval(marketTimer);marketTimer=setInterval(()=>{if(document.visibilityState==="visible")loadMarkets()},60000)}else{if(marketTimer)clearInterval(marketTimer);marketTimer=null;$("#market-cards").innerHTML="";setStatus("#market-status","SIGN IN FOR MARKET DATA")}})}catch(e){console.error("Supabase configuration",e);setStatus("#market-status","SUPABASE SETUP ERROR")}}else{setStatus("#market-status","SUPABASE CONFIG REQUIRED")}
function authOpen(){authMode="signin";if(user){client?.auth.signOut();return}$("#auth-title").textContent="Welcome back";$("#auth-submit").textContent="Sign in →";$("#auth-switch-text").textContent="New to TradeBridge?";$("#auth-switch").textContent="Create account";$("#auth-message").textContent="";$("#auth-modal").hidden=false}
$("#auth-button").addEventListener("click",authOpen);$("#top-auth").addEventListener("click",authOpen);
$("#modal-close").addEventListener("click",()=>$("#auth-modal").hidden=true);
$("#auth-modal").addEventListener("click",e=>{if(e.target.id==="auth-modal")$("#auth-modal").hidden=true});
let authMode="signin";
let recoveryMode=false;
$("#forgot-password").addEventListener("click",async()=>{const email=$("#auth-email").value.trim(),msg=$("#auth-message");if(!client){msg.textContent="Password recovery is unavailable because Supabase is not configured.";return}if(!email){msg.textContent="Enter your email address first.";$("#auth-email").focus();return}const button=$("#forgot-password");button.disabled=true;msg.style.color="";msg.textContent="Sending password reset email…";try{const {error}=await client.auth.resetPasswordForEmail(email,{redirectTo:"https://tradebridge-jet.vercel.app/"});if(error)throw error;msg.style.color="#0b9b73";msg.textContent="If an account exists for this email, a password reset link has been sent. Check your inbox and spam folder."}catch(err){msg.style.color="#d65c68";msg.textContent=err.message||"Could not send reset email."}finally{button.disabled=false}});
client?.auth?.onAuthStateChange((event)=>{if(event==="PASSWORD_RECOVERY"){recoveryMode=true;authMode="recovery";$("#auth-modal").hidden=false;$("#auth-title").textContent="Set a new password";$(".modal-sub").textContent="Choose a new password for your TradeBridge account.";$("#auth-submit").textContent="Update password →";$("#auth-switch").hidden=true;$("#auth-switch-text").hidden=true;$("#forgot-password").hidden=true;$("#auth-password").value="";$("#auth-password").autocomplete="new-password";$("#auth-email").required=false;$("#auth-email").closest("label").hidden=true;$("#auth-message").textContent="Enter your new password below."}});
$("#auth-switch").addEventListener("click",()=>{authMode=authMode==="signin"?"signup":"signin";$("#auth-title").textContent=authMode==="signin"?"Welcome back":"Create your account";$("#auth-submit").textContent=authMode==="signin"?"Sign in →":"Create account →";$("#auth-switch-text").textContent=authMode==="signin"?"New to TradeBridge?":"Already registered?";$("#auth-switch").textContent=authMode==="signin"?"Create account":"Sign in";$("#auth-message").textContent=""});
$("#auth-form").addEventListener("submit",async e=>{e.preventDefault();const msg=$("#auth-message");if(!client){msg.textContent="Supabase is not configured. Add your existing Garage project URL and publishable/anon key in config.js.";return}$("#auth-submit").disabled=true;msg.textContent="Please wait…";try{let result;if(authMode==="recovery"){if($("#auth-password").value.length<6)throw new Error("Use at least 6 characters for your new password.");result=await client.auth.updateUser({password:$("#auth-password").value});if(result.error)throw result.error;recoveryMode=false;$("#auth-modal").hidden=true;$("#auth-email").required=true;$("#auth-email").closest("label").hidden=false;$("#auth-switch").hidden=false;$("#auth-switch-text").hidden=false;$("#forgot-password").hidden=false;toast("Password updated. You can now sign in.")}else{result=authMode==="signin"?await client.auth.signInWithPassword({email:$("#auth-email").value.trim(),password:$("#auth-password").value}):await client.auth.signUp({email:$("#auth-email").value.trim(),password:$("#auth-password").value});if(result.error)throw result.error;if(authMode==="signup"&&!result.data.session){msg.style.color="#0b9b73";msg.textContent="Account created. Check your email if confirmation is enabled."}else{$("#auth-modal").hidden=true;toast(authMode==="signin"?"Signed in":"Account created")}}}catch(err){msg.style.color="#d65c68";msg.textContent=err.message||"Authentication failed"}finally{$("#auth-submit").disabled=false}});
function renderMarkets(assets,asOf,note){
 marketAssets=assets||[];
 const order=["BTC","ETH","SOL","AAPL","MSFT","NVDA"];
 marketAssets.sort((a,b)=>order.indexOf(a.symbol)-order.indexOf(b.symbol));
 const cards=marketAssets.map(a=>{
  const price=a.price==null?"Unavailable":new Intl.NumberFormat("en-US",{style:"currency",currency:a.currency||"USD",maximumFractionDigits:a.price<1?6:2}).format(a.price);
  const hasChange=a.change_24h!==null&&a.change_24h!==undefined&&!Number.isNaN(Number(a.change_24h));
  const change=Number(a.change_24h||0);
  const status=a.asset_class==="equity"?"END-OF-DAY":"PROVIDER QUOTE";
  const updated=a.asset_class==="equity"?(a.latest_trading_day?"Trading day "+a.latest_trading_day:"Trading date unavailable"):(a.quote_updated_at?"Updated "+new Date(a.quote_updated_at).toLocaleString():"Provider timestamp unavailable");
  return '<article class="market-card"><span>'+a.name+' <small>'+a.symbol+' / '+(a.currency||"USD") +'</small></span><strong>'+price+'</strong><div class="asset-meta"><span class="asset-change '+(change>=0?"up":"down")+'">'+(hasChange?(change>=0?"+":"")+change.toFixed(2)+"%":"Change unavailable")+'</span><span class="asset-tag">'+status+'</span></div><div class="asset-meta"><span>'+a.source+'</span><span>'+(a.asset_class==="equity"?"US EQUITY":"CRYPTO")+'</span></div><div class="asset-updated">'+updated+'</div></article>';
 }).join("");
 $("#market-cards").innerHTML=cards||'<div class="panel">No market data returned yet.</div>';
 const crypto=marketAssets.find(a=>a.symbol==="BTC");
 if(crypto&&crypto.price!=null){const chartSummary=$(".chart-summary strong");if(chartSummary)chartSummary.textContent=new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",maximumFractionDigits:2}).format(crypto.price)+" BTC";}
 $("#market-caption").textContent="Sources: CoinGecko"+(marketAssets.some(a=>a.asset_class==="equity")?" · Alpha Vantage":"")+" · Retrieved "+new Date(asOf||Date.now()).toLocaleString()+(note?" · "+note:"");
 setStatus("#market-status","PROVIDER DATA CONNECTED");
}
let marketTimer=null,marketLoading=false;
async function loadMarkets(){
 if(!client||!user||marketLoading)return;
 marketLoading=true;setStatus("#market-status","LOADING VERIFIED QUOTES…");
 try{
  const {data,error}=await client.functions.invoke("market-data");
  if(error)throw error;
  if(data?.error)throw new Error(data.error);
  if(data?.live!==true||!Array.isArray(data.assets)||!data.assets.length){
   setStatus("#market-status","LIVE DATA NOT VERIFIED");
   $("#market-caption").textContent="Provider did not confirm live quotes. No sample prices are being shown.";
   return;
  }
  renderMarkets(data.assets,data.as_of,data.note);
  if(!data.assets.some(a=>a.asset_class==="equity"))$("#market-caption").textContent+=" · US equities require ALPHAVANTAGE_API_KEY in Supabase secrets.";
 }catch(err){
  setStatus("#market-status","MARKET DATA UNAVAILABLE");
  $("#market-caption").textContent=err.message||"Market feed could not be reached. No sample prices are being shown.";
 }finally{marketLoading=false}
}
function bubble(role,content){const el=document.createElement("div");el.className="ai-bubble "+role;el.textContent=content;$("#ai-messages").appendChild(el);$("#ai-messages").scrollTop=$("#ai-messages").scrollHeight}
async function loadChat(){if(!client||!user)return;const {data,error}=await client.from("tb_ai_messages").select("role,content").eq("user_id",user.id).order("created_at",{ascending:true}).limit(30);if(error){setStatus("#ai-status","Chat history table not ready. Run supabase/ai-schema-extra.sql.");return}chat=(data||[]).slice(-12);$("#ai-messages").innerHTML="";if(!chat.length)bubble("assistant","Hello! I’m TradeBridge AI. Ask me about crypto, stocks, market terms, APIs or risk management.");chat.forEach(m=>bubble(m.role,m.content))}
$("#ai-form").addEventListener("submit",async e=>{e.preventDefault();if(!user||!client){setStatus("#ai-status","Please sign in to use TradeBridge AI.");$("#auth-modal").hidden=false;return}const input=$("#ai-input"),text=input.value.trim();if(!text)return;input.value="";chat.push({role:"user",content:text});bubble("user",text);setStatus("#ai-status","TradeBridge AI is thinking…");$("#ai-send").disabled=true;try{const saved=await client.from("tb_ai_messages").insert({user_id:user.id,role:"user",content:text});if(saved.error)throw saved.error;const result=await client.functions.invoke("tradebridge-ai",{body:{messages:chat}});if(result.error)throw result.error;if(result.data?.error)throw new Error(result.data.error);const answer=result.data.reply;chat.push({role:"assistant",content:answer});bubble("assistant",answer);const saveReply=await client.from("tb_ai_messages").insert({user_id:user.id,role:"assistant",content:answer});if(saveReply.error)console.warn(saveReply.error);chat=chat.slice(-12);setStatus("#ai-status","Educational assistant · responses may contain errors; verify important information.")}catch(err){setStatus("#ai-status",err.message||"AI service unavailable. Check the Supabase function and GROQ_API_KEY secret.");}finally{$("#ai-send").disabled=false}});
$("#paper-form").addEventListener("submit",async e=>{e.preventDefault();if(!user||!client){setStatus("#paper-result","Please sign in before placing a simulated order.");$("#auth-modal").hidden=false;return}const submit=$("#paper-submit");submit.disabled=true;setStatus("#paper-result","Submitting simulated order…");try{const result=await client.functions.invoke("paper-trade",{body:{symbol:$("#paper-symbol").value,side:$("#paper-side").value,quantity:Number($("#paper-quantity").value)}});if(result.error)throw result.error;if(result.data?.error)throw new Error(result.data.error);const d=result.data;setStatus("#paper-result",d.order.side.toUpperCase()+" "+d.order.quantity+" "+d.order.symbol+" at "+new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(d.price)+". Virtual cash remaining: "+new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(d.virtual_cash_after)+".");$("#paper-quantity").value="";toast("Simulated order recorded")}catch(err){setStatus("#paper-result",err.message||"Paper trading service unavailable")}finally{submit.disabled=false}});
async function billingAction(action,plan){
 if(!user||!client){toast("Sign in to manage your plan.");$("#auth-modal").hidden=false;return}
 try{
  const {data,error}=await client.functions.invoke("billing",{body:{action,plan,success_url:location.origin+location.pathname+"?billing=success",cancel_url:location.origin+location.pathname+"?billing=cancelled",return_url:location.origin+location.pathname}});
  if(error)throw error;if(data?.error)throw new Error(data.error);
  if(data?.url){location.href=data.url;return}
  return data;
 }catch(e){toast(e.message||"Billing is not configured yet.");}
}
async function renderPricing(){
 $("#welcome-title").innerHTML="Plans that grow with<br><span>your research.</span>";
 $(".subhead").textContent="Start free, then upgrade when you need deeper market research and a larger workspace. Prices shown in US dollars.";
 $(".notice b").textContent="Transparent product boundary";
 $(".notice p").textContent="Subscriptions unlock software features only. TradeBridge is not a broker, does not hold customer funds and does not guarantee investment returns.";
 $(".dashboard-grid").innerHTML=`
 <section class="pricing-card panel"><span class="pill">FREE FOREVER</span><h2>Free</h2><div class="price">$0 <small>/ month</small></div><p>Explore the TradeBridge workspace.</p><ul><li>Basic market dashboard</li><li>One watchlist</li><li>Paper trading sandbox</li><li>Educational learning centre</li></ul><button class="btn btn-outline" data-plan="free">Current entry plan</button></section>
 <section class="pricing-card panel"><span class="pill">FOR INDIVIDUALS</span><h2>Starter</h2><div class="price">$9.99 <small>/ month</small></div><p>Organise your market research.</p><ul><li>Expanded watchlists</li><li>Portfolio tracking tools</li><li>AI research usage allowance</li><li>Exportable activity reports</li></ul><button class="btn btn-outline" disabled>Billing setup required</button></section>
 <section class="pricing-card panel pricing-featured"><span class="pill">MOST POPULAR</span><h2>Pro</h2><div class="price">$19.99 <small>/ month</small></div><p>More room for serious research.</p><ul><li>Everything in Starter</li><li>Advanced portfolio analytics</li><li>Higher AI usage allowance</li><li>Multiple portfolios</li></ul><button class="btn btn-outline" disabled>Billing setup required</button></section>
 <section class="pricing-card panel"><span class="pill">POWER USERS</span><h2>Premium</h2><div class="price">$39.99 <small>/ month</small></div><p>Expanded research workspace.</p><ul><li>Everything in Pro</li><li>Highest AI usage allowance</li><li>Priority support queue</li><li>Advanced reporting tools</li></ul><button class="btn btn-outline" disabled>Billing setup required</button></section>
 <section class="panel billing-panel"><div><h2>Your subscription</h2><p id="billing-status">Sign in to view your current plan.</p></div><button class="btn btn-outline" id="billing-portal">Manage billing</button></section>
 <section class="panel pricing-note"><b>Before you subscribe</b><p>Paid subscriptions are not activated yet. Stripe customer records, price IDs, webhook handling and subscription entitlements must be aligned and tested before accepting payments. No customer will be charged from this preview.</p></section>`;
 $(".feature-grid").style.display="none";$("#market-cards").style.display="none";$(".section-heading").style.display="none";$("#ai-panel").style.display="none";$("#paper-panel").style.display="none";
 if(user){try{const {data,error}=await client.functions.invoke("billing",{body:{action:"status"}});if(error)throw error;const s=data?.subscription||{};$("#billing-status").textContent="Current plan: "+(s.plan||"free").toUpperCase()+" · "+(s.status||"free")+(s.current_period_end?" · Renews/ends "+new Date(s.current_period_end).toLocaleDateString():"");}catch(e){$("#billing-status").textContent="Billing status will appear after billing is configured."}}
 $("#billing-portal").addEventListener("click",()=>billingAction("portal"));
}
const titles={overview:"Overview",markets:"Markets",portfolio:"Portfolio",activity:"Activity",roadmap:"Product roadmap",pricing:"Pricing & billing",developers:"Developers",api:"API playground",learn:"Learn"};
function renderRoadmap(){
 $("#welcome-title").innerHTML="Building the future of<br><span>TradeBridge.</span>";
 $(".subhead").textContent="A transparent three-stage plan: start with market intelligence, expand through regulated brokerage partners, then scale the infrastructure globally.";
 $(".notice b").textContent="Current product status";
 $(".notice p").textContent="TradeBridge is currently a sandbox fintech product. It does not execute real investments, hold customer funds or provide brokerage services.";
 $(".dashboard-grid").innerHTML=`
 <section class="roadmap-intro panel"><div class="roadmap-kicker">TRADEBRIDGE PRODUCT ROADMAP</div><h2>From market intelligence to global fintech infrastructure</h2><p>We are building in stages. Each stage depends on product readiness, security, provider agreements and applicable regulatory requirements.</p><div class="roadmap-legend"><span><i class="legend-active"></i> Building now</span><span><i class="legend-next"></i> Planned</span></div></section>
 <section class="roadmap-stage active-stage"><div class="stage-top"><span class="stage-number">01</span><span class="stage-status status-building">CURRENT · IN PROGRESS</span></div><h2>Market Intelligence</h2><p class="stage-lead">A safe place to explore market information, learn and practise.</p><div class="stage-features"><div><b>Market data</b><small>Crypto provider quotes and US stock end-of-day quotes where available.</small></div><div><b>AI assistant</b><small>Educational answers about markets, risk and financial technology.</small></div><div><b>Paper trading</b><small>Simulated orders using virtual funds, not real money.</small></div><div><b>Portfolio workspace</b><small>Portfolio and activity tools are being expanded; this is not a live investment account.</small></div></div><div class="stage-foot">Focus: reliable data labels, account privacy, portfolio visibility and safer simulated trading.</div></section>
 <section class="roadmap-stage"><div class="stage-top"><span class="stage-number">02</span><span class="stage-status status-planned">PLANNED · NOT AVAILABLE</span></div><h2>Investment Platform</h2><p class="stage-lead">Enable real investing only through properly authorised brokerage and custody partners.</p><div class="stage-features"><div><b>Broker integrations</b><small>Connect to a licensed broker that can execute and settle customer orders.</small></div><div><b>Identity verification</b><small>KYC/AML checks, sanctions screening and customer due diligence through suitable providers.</small></div><div><b>Real transactions</b><small>Real stock or crypto transactions only after partner approval, legal review and required licences.</small></div><div><b>Funds and custody</b><small>Customer money and assets handled by authorised financial partners, not held by this preview.</small></div></div><div class="stage-foot warning-foot">No real trading, deposits, withdrawals or custody are currently offered by TradeBridge.</div></section>
 <section class="roadmap-stage"><div class="stage-top"><span class="stage-number">03</span><span class="stage-status status-planned">FUTURE VISION</span></div><h2>Global Fintech SaaS</h2><p class="stage-lead">Turn the platform into scalable infrastructure for developers, businesses and financial communities.</p><div class="stage-features"><div><b>Subscriptions</b><small>Free and paid plans with transparent feature limits and billing.</small></div><div><b>Developer APIs</b><small>Secure API keys, documentation, usage controls and metering.</small></div><div><b>Business workspaces</b><small>Organisation accounts, team roles and separated customer data.</small></div><div><b>International expansion</b><small>Local market data, partner coverage and compliance in each supported country.</small></div></div><div class="stage-foot">Expansion will follow market demand, licensing, provider rights and operational readiness.</div></section>
 <section class="roadmap-safety panel"><div class="safety-mark">!</div><div><h2>What TradeBridge does not promise</h2><p>TradeBridge does not guarantee returns. Market information can be delayed or incomplete. AI output can be wrong and is educational only. Real-money investing is not enabled.</p></div></section>`;
 $(".feature-grid").style.display="none";
 $("#market-cards").style.display="none";
 $(".section-heading").style.display="none";
 $("#ai-panel").style.display="none";
 $("#paper-panel").style.display="none";
 $(".dashboard-grid").scrollIntoView({behavior:"smooth",block:"start"});
}

async function loadPortfolioWorkspace(){
 const box=$("#portfolio-data");if(!box)return;
 if(!user||!client){box.innerHTML='<div class="panel"><h2>Sign in required</h2><p>Sign in to see your private paper portfolio and simulated orders.</p><button class="btn btn-primary" data-action="signin">Sign in</button></div>';return;}
 box.innerHTML='<div class="panel"><div class="loader"></div><p>Loading your private practice portfolio…</p></div>';
 try{
  let {data:ps,error:pe}=await client.from("tb_paper_portfolios").select("id,name,starting_cash,currency").eq("user_id",user.id).order("created_at",{ascending:true}).limit(1);
  if(pe)throw pe;
  let p=ps?.[0];
  if(!p){const made=await client.from("tb_paper_portfolios").insert({user_id:user.id,name:"Practice portfolio",starting_cash:100000,currency:"USD"}).select().single();if(made.error)throw made.error;p=made.data;}
  const {data:orders,error:oe}=await client.from("tb_paper_orders").select("symbol,side,quantity,requested_price,created_at,status").eq("user_id",user.id).eq("portfolio_id",p.id).order("created_at",{ascending:false}).limit(100);
  if(oe)throw oe;
  let cash=Number(p.starting_cash),holdings={};
  (orders||[]).slice().reverse().forEach(o=>{const qty=Number(o.quantity),price=Number(o.requested_price||0),sym=o.symbol;cash+=o.side==="buy"?-qty*price:qty*price;holdings[sym]=(holdings[sym]||0)+(o.side==="buy"?qty:-qty);});
  const rows=Object.entries(holdings).filter(([,q])=>q>0.000000001).map(([s,q])=>'<tr><td>'+s+'</td><td>'+q.toFixed(8).replace(/0+$/,"").replace(/\.$/,"")+'</td></tr>').join("")||'<tr><td colspan="2">No holdings yet. Place a simulated buy order below.</td></tr>';
  box.innerHTML='<section class="panel"><div class="panel-head"><div><h2>'+p.name+'</h2><p>Virtual account · simulated only</p></div><span class="pill">PAPER</span></div><div class="portfolio-metrics"><div><small>Starting virtual cash</small><strong>$'+Number(p.starting_cash).toLocaleString("en-US",{maximumFractionDigits:2})+'</strong></div><div><small>Estimated cash balance</small><strong>$'+cash.toLocaleString("en-US",{maximumFractionDigits:2})+'</strong></div><div><small>Recorded orders</small><strong>'+(orders||[]).length+'</strong></div></div><h3>Simulated holdings</h3><div class="table-scroll"><table><thead><tr><th>Asset</th><th>Quantity</th></tr></thead><tbody>'+rows+'</tbody></table></div><p class="ai-status">Values are based on recorded simulated order prices, not a live brokerage account.</p></section>';
 }catch(e){box.innerHTML='<section class="panel"><h2>Portfolio could not load</h2><p>'+String(e.message||e)+'</p><p class="ai-status">Check that supabase/schema.sql has been run and RLS policies are active.</p></section>';}
}
async function loadActivityWorkspace(){
 const box=$("#activity-data");if(!box)return;
 if(!user||!client){box.innerHTML='<section class="panel"><h2>Sign in to view activity</h2><button class="btn btn-primary" data-action="signin">Sign in</button></section>';return;}
 box.innerHTML='<section class="panel"><div class="loader"></div><p>Loading account activity…</p></section>';
 try{
  const {data,error}=await client.from("tb_paper_orders").select("symbol,side,quantity,requested_price,status,created_at").eq("user_id",user.id).order("created_at",{ascending:false}).limit(50);
  if(error)throw error;
  const rows=(data||[]).map(o=>'<tr><td>'+new Date(o.created_at).toLocaleString()+'</td><td>'+o.side.toUpperCase()+' '+o.symbol+'</td><td>'+Number(o.quantity).toFixed(6)+'</td><td>$'+(Number(o.quantity)*Number(o.requested_price||0)).toLocaleString("en-US",{maximumFractionDigits:2})+'</td><td><span class="pill">SIMULATED</span></td></tr>').join("")||'<tr><td colspan="5">No simulated orders recorded yet.</td></tr>';
  box.innerHTML='<section class="panel"><div class="panel-head"><div><h2>Recent simulated orders</h2><p>Your private account activity</p></div><span class="pill">'+(data||[]).length+' RECORDS</span></div><div class="table-scroll"><table><thead><tr><th>Date</th><th>Order</th><th>Quantity</th><th>Indicative value</th><th>Type</th></tr></thead><tbody>'+rows+'</tbody></table></div></section>';
 }catch(e){box.innerHTML='<section class="panel"><h2>Activity could not load</h2><p>'+String(e.message||e)+'</p><p class="ai-status">Check the paper trading database tables and access policies.</p></section>';}
}
function navigate(page){
 if(!titles[page])return;
 $("#page-title").textContent=titles[page];
 $$(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.page===page));
 if(page==="overview"){location.reload();return;}
 $("#market-cards").style.display=page==="markets"?"":"none";
 $$(".section-heading").forEach(el=>el.style.display=page==="markets"?"":"none");
 $("#ai-panel").style.display=page==="learn"?"":"none";
 $("#paper-panel").style.display=page==="portfolio"?"":"none";
 $(".feature-grid").style.display="none";
 if(page==="roadmap"){renderRoadmap();return;}
 if(page==="pricing"){renderPricing();return;}
 const pages={
 markets:["Market explorer","Browse verified provider data. Prices appear only when the authenticated market-data service is connected.","External market prices can be delayed and are not trading instructions."],
 portfolio:["Paper portfolio","Track your virtual cash, simulated holdings and practice orders.","Paper trading is simulation only. No real money or assets are involved."],
 activity:["Account activity","Review your simulated orders and private workspace activity.","This history records practice activity only, not real transactions."],
 developers:["Developer portal","Explore the TradeBridge API foundation and secure integration pattern.","Never place provider secrets or service-role keys in browser code."],
 api:["API playground","Test the authenticated market-data service from your TradeBridge account.","API access is in sandbox preview; production keys and public API billing are not active."],
 learn:["Learn & safety","Understand markets, risk, paper trading and financial APIs.","Educational information only; not personal investment advice."]
 };
 const d=pages[page];if(!d)return;
 $("#welcome-title").innerHTML=d[0]+"<br><span>TradeBridge.</span>";
 $(".subhead").textContent=d[1];
 $(".notice b").textContent="Sandbox and data notice";
 $(".notice p").textContent=d[2];
 let html="";
 if(page==="markets")html='<section class="panel"><h2>Supported market assets</h2><p>BTC, ETH and SOL crypto quotes are retrieved from CoinGecko when the market-data Edge Function is deployed. US stock quotes require an Alpha Vantage secret.</p><p class="ai-status" id="market-page-status">Market status is shown above the quote cards.</p><button class="btn btn-primary" data-action="refresh-markets">Refresh market data</button></section>';
 if(page==="portfolio")html='<div id="portfolio-data" class="page-stack"></div><section class="panel"><h2>Place a practice order</h2><p>Use virtual funds only. Buy and sell orders are simulated and recorded in your account.</p><button class="btn btn-primary" data-action="paper-form">Open paper trading form ↓</button></section>';
 if(page==="activity")html='<div id="activity-data" class="page-stack"></div>';
 if(page==="developers")html='<section class="panel"><h2>Build with TradeBridge</h2><p>Choose a service card to open its API playground and see how to test it.</p><div class="doc-list"><button type="button" class="doc-card" data-api-service="market-data"><b>Market data</b><code>POST /functions/v1/market-data</code><small>Requires a signed-in user session. Returns provider-labelled BTC, ETH and SOL quotes.</small><span>Open test →</span></button><button type="button" class="doc-card" data-api-service="tradebridge-ai"><b>AI assistant</b><code>POST /functions/v1/tradebridge-ai</code><small>Requires a signed-in user session and server-side GROQ_API_KEY.</small><span>Open test →</span></button><button type="button" class="doc-card" data-api-service="paper-trade"><b>Paper trading</b><code>POST /functions/v1/paper-trade</code><small>Simulates crypto orders using virtual cash. Never sends orders to an exchange.</small><span>Open test →</span></button></div><p class="ai-status">No public customer API keys are issued in this preview. Do not share your Supabase service-role key.</p><button class="btn btn-outline" data-go="api">Open API playground →</button></section>';
 if(page==="api")html='<section class="panel"><div class="panel-head"><div><h2>Authenticated API playground</h2><p id="api-selected">Select a service from the Developers page, or test market data.</p></div><span class="pill">SANDBOX</span></div><button class="btn btn-primary" data-action="test-market-api" '+(!user?'disabled':'')+'>Run selected API test</button><pre id="api-output" class="api-output">No request sent yet.</pre><p class="ai-status">Private authenticated tests only. No public customer API keys are issued in this preview.</p></section>';
 if(page==="learn")html='<section class="panel"><h2>Learn the basics</h2><div class="doc-list"><div><b>Market data</b><small>A quote is a provider-reported price at a particular time. It may be delayed, incomplete or unavailable.</small></div><div><b>Risk management</b><small>Prices can move sharply. Diversification does not remove risk. Never invest money you cannot afford to lose.</small></div><div><b>Paper trading</b><small>Practice orders help explain order flow, but simulated results do not predict real trading outcomes.</small></div><div><b>API security</b><small>Keep secrets on trusted servers, use authentication, apply rate limits and isolate each customer&#39;s data.</small></div></div><button class="btn btn-primary" data-action="show-ai">Ask TradeBridge AI</button></section>';
 $(".dashboard-grid").innerHTML=html;
 if(page==="markets"){if(user)loadMarkets();else setStatus("#market-status","SIGN IN TO LOAD VERIFIED QUOTES");}
 if(page==="portfolio"){loadPortfolioWorkspace();}
 if(page==="activity"){loadActivityWorkspace();}
 if(page==="api"&&!user){const o=$("#api-output");if(o)o.textContent="Please sign in to test the authenticated API.";}
 $(".dashboard-grid").scrollIntoView({behavior:"smooth",block:"start"});
}
document.addEventListener("click",async e=>{
 const b=e.target.closest("[data-action]");if(!b)return;
 const action=b.dataset.action;
 if(action==="signin"){authOpen();return;}
 if(action==="show-ai"){ $("#ai-panel").scrollIntoView({behavior:"smooth",block:"center"});$("#ai-input").focus();return;}
 if(action==="refresh-markets"){if(!user){authOpen();return;}await loadMarkets();toast("Market data refresh requested");return;}
 if(action==="paper-form"){ $("#paper-panel").scrollIntoView({behavior:"smooth",block:"center"});return;}
 if(action==="test-market-api"){
  const out=$("#api-output");if(!user||!client){if(out)out.textContent="Sign in first.";authOpen();return;}
  b.disabled=true;const service=window.tbSelectedApi||"market-data";if(out)out.textContent="Calling "+service+"…";
  try{let r;if(service==="tradebridge-ai"){r=await client.functions.invoke("tradebridge-ai",{body:{messages:[{role:"user",content:"Explain what a market quote means in simple terms."}]}});}else if(service==="paper-trade"){r=await client.functions.invoke("paper-trade",{body:{symbol:"BTC",side:"buy",quantity:0.001}});}else{r=await client.functions.invoke("market-data");}if(r.error)throw r.error;if(out)out.textContent=JSON.stringify(r.data,null,2);}
  catch(err){if(out)out.textContent="API request failed: "+(err.message||err);}
  finally{b.disabled=false;}
 }
});

$$("[data-page]").forEach(b=>b.addEventListener("click",()=>{navigate(b.dataset.page);$("#sidebar").classList.remove("open")}));
document.addEventListener("click",e=>{const b=e.target.closest("[data-go]");if(b)navigate(b.dataset.go)});
document.addEventListener("click",e=>{const card=e.target.closest("[data-api-service]");if(!card)return;window.tbSelectedApi=card.dataset.apiService;navigate("api");const label=$("#api-selected");if(label)label.textContent="Selected service: "+window.tbSelectedApi+" · Run the authenticated sandbox test below.";const output=$("#api-output");if(output)output.textContent="Ready to test "+window.tbSelectedApi+". Sign in is required.";});
document.addEventListener("click",e=>{const p=e.target.closest("[data-plan]");if(p&&p.closest(".pricing-card")&&p.dataset.plan!=="free")billingAction("checkout",p.dataset.plan)});
$("#menu-toggle").addEventListener("click",()=>$("#sidebar").classList.toggle("open"));
$(".notice-close").addEventListener("click",()=>$(".notice").remove());
$("#theme-btn").addEventListener("click",()=>toast("Light theme is active"));
})();