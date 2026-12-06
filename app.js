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
$("#auth-switch").addEventListener("click",()=>{authMode=authMode==="signin"?"signup":"signin";$("#auth-title").textContent=authMode==="signin"?"Welcome back":"Create your account";$("#auth-submit").textContent=authMode==="signin"?"Sign in →":"Create account →";$("#auth-switch-text").textContent=authMode==="signin"?"New to TradeBridge?":"Already registered?";$("#auth-switch").textContent=authMode==="signin"?"Create account":"Sign in";$("#auth-message").textContent=""});
$("#auth-form").addEventListener("submit",async e=>{e.preventDefault();const msg=$("#auth-message");if(!client){msg.textContent="Supabase is not configured. Add your existing Garage project URL and publishable/anon key in config.js.";return}$("#auth-submit").disabled=true;msg.textContent="Please wait…";try{const result=authMode==="signin"?await client.auth.signInWithPassword({email:$("#auth-email").value.trim(),password:$("#auth-password").value}):await client.auth.signUp({email:$("#auth-email").value.trim(),password:$("#auth-password").value});if(result.error)throw result.error;if(authMode==="signup"&&!result.data.session){msg.style.color="#0b9b73";msg.textContent="Account created. Check your email if confirmation is enabled."}else{$("#auth-modal").hidden=true;toast(authMode==="signin"?"Signed in":"Account created")}}catch(err){msg.style.color="#d65c68";msg.textContent=err.message||"Authentication failed"}finally{$("#auth-submit").disabled=false}});
function renderMarkets(assets,asOf,note){
 marketAssets=assets||[];
 const order=["BTC","ETH","SOL","AAPL","MSFT","NVDA"];
 marketAssets.sort((a,b)=>order.indexOf(a.symbol)-order.indexOf(b.symbol));
 const cards=marketAssets.map(a=>{
  const price=a.price==null?"Unavailable":new Intl.NumberFormat("en-US",{style:"currency",currency:a.currency||"USD",maximumFractionDigits:a.price<1?6:2}).format(a.price);
  const hasChange=a.change_24h!==null&&a.change_24h!==undefined&&!Number.isNaN(Number(a.change_24h));
  const change=Number(a.change_24h||0);
  const status=a.asset_class==="equity"?"END-OF-DAY QUOTE":"PROVIDER QUOTE";
  return '<article class="market-card"><span>'+a.name+' <small>'+a.symbol+' / '+(a.currency||"USD")+'</small></span><strong>'+price+'</strong><div class="asset-meta"><span class="asset-change '+(change>=0?"up":"down")+'">'+(hasChange?(change>=0?"+":"")+change.toFixed(2)+"%":"Change unavailable")+'</span><span class="asset-tag">'+status+'</span></div><div class="asset-meta"><span>'+a.source+'</span><span>'+(a.asset_class==="equity"?"US EQUITY":"CRYPTO")+'</span></div></article>';
 }).join("");
 $("#market-cards").innerHTML=cards||'<div class="panel">No market data returned yet.</div>';
 const crypto=marketAssets.find(a=>a.symbol==="BTC");
 if(crypto&&crypto.price!=null)$(".chart-summary strong").textContent=new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",maximumFractionDigits:2}).format(crypto.price)+" BTC";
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
const titles={overview:"Overview",markets:"Markets",portfolio:"Portfolio",activity:"Activity",developers:"Developers",api:"API playground",learn:"Learn"};
function navigate(page){if(!titles[page])return;$("#page-title").textContent=titles[page];$$(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.page===page));if(page==="overview"){location.reload();return}const d={markets:["Market explorer","Live cryptocurrency quotes, plus equities when a market-data key is configured.","Prices are supplied by external providers and may be delayed."],portfolio:["Paper portfolio","Practise trading using virtual cash only.","Orders are simulated; no real funds or assets are moved."],activity:["Activity","Your simulated trading and AI history are private to your account.","No live financial transactions are made."],developers:["Developer portal","Build financial products with authenticated server-side APIs.","Never expose provider credentials in browser code."],api:["API playground","Explore the TradeBridge API foundation.","Production developer keys and customer billing are not enabled yet."],learn:["Learn & safety","Learn market concepts, API basics and risk management.","TradeBridge AI is educational and does not provide personal investment advice."]}[page];$("#welcome-title").innerHTML=d[0]+"<br><span>TradeBridge.</span>";$(".subhead").textContent=d[1];$(".notice b").textContent="Sandbox and data notice";$(".notice p").textContent=d[2];$(".dashboard-grid").innerHTML='<section class="panel"><div class="panel-head"><div><h2>'+d[0]+'</h2><p>TradeBridge workspace</p></div><span class="pill">PREVIEW</span></div><p style="color:#748795;line-height:1.8;margin:25px 0 12px">'+d[2]+'</p><button class="btn btn-primary" data-go="overview">Return to overview →</button></section>';$(".feature-grid").style.display="none";if(page==="markets")loadMarkets();if(page==="portfolio")$("#paper-panel").scrollIntoView({behavior:"smooth",block:"center"});if(page==="developers"||page==="api")$("#ai-panel").scrollIntoView({behavior:"smooth",block:"center"});if(page==="activity")$("#ai-panel").scrollIntoView({behavior:"smooth",block:"center"})}
$$("[data-page]").forEach(b=>b.addEventListener("click",()=>{navigate(b.dataset.page);$("#sidebar").classList.remove("open")}));
document.addEventListener("click",e=>{const b=e.target.closest("[data-go]");if(b)navigate(b.dataset.go)});
$("#menu-toggle").addEventListener("click",()=>$("#sidebar").classList.toggle("open"));
$(".notice-close").addEventListener("click",()=>$(".notice").remove());
$("#theme-btn").addEventListener("click",()=>toast("Light theme is active"));
})();