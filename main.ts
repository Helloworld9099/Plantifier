/// <reference types="vite/client" />

import "@fontsource/nunito/latin-700.css";
import "@fontsource/nunito/latin-800.css";
import "@fontsource/fraunces/latin-600.css";
import "./style.css";
import {pedigree} from "./lineage";
import { view } from "./view";
import {openGenetics} from "./genetics-viewer";
import {plotScreenPoint,playSale} from "./sale-motion";
import {softwareView, specimenThumbnail} from "./preview-fallback";
import {
  fresh,
  sync,
  stage,
  act,
  tier,
  days,
  season,
  weather,
  stages,
  conditions,
  unit,
  tick,
  decode,
  observe,
  MAX_PLOTS, MAX_LAND_PURCHASE,
  landCost, isBreeding, hasLiveCopy,
  type Garden,
  type Spec,
} from "./game";
import { forecast, express, templates } from "./genetics";
import rules from "./genes.json";
import balance from "./balance.json";
import { load, save } from "./storage";
import { processPhoto, palette, catalogTemplate } from "./photo";
import {LiveScanner, type ScannerCapture} from "./scanner";
import {ranks} from "./scanner-confidence";
import {canonicalTaxon} from "./families";
const el = (id: string) => document.getElementById(id)!,
  field = (id: string) => el(id) as HTMLInputElement,
  val = (id: string) => field(id).value;
const esc = (x: unknown) =>
  String(x)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const btn = (k: string, t: string, primary = false) =>
  `<button data-key="${esc(k)}" class="${primary ? "primary" : ""}">${esc(t)}</button>`;
const options = (pairs: (string | number)[][], v: unknown) =>
  pairs
    .map(
      ([x, y]) =>
        `<option value="${esc(x)}" ${x == v ? "selected" : ""}>${esc(y)}</option>`,
    )
    .join("");
const drop = (
  id: string,
  t: string,
  pairs: (string | number)[][],
  v: unknown,
) => `<label>${t}<select id="${id}">${options(pairs, v)}</select></label>`;
const line = (a: string, b: string) =>
  '<div class="line"><span>' + a + "</span>" + b + "</div>";
const grid = (...xs: string[]) =>
  '<div class="grid">' +
  xs.map((x) => "<div>" + x + "</div>").join("") +
  "</div>";
const row = (...xs: string[]) => '<div class="row">' + xs.join("") + "</div>";
const names = (xs: string[]) => xs.map((x) => [x, x]);
let s = fresh(),
  local = s,
  sel = 0,
  compact = true,
  tab = "Garden",
  a = -1,
  b = -1,
  locus: keyof typeof rules.dominance = "body",
  inspect = "",
  timer = 0,
  ready = false,
  broken = false;
let gardenSelected=false;
let lastCommitted:string|undefined;
let deferredFeedback=false, queuedToast="";
let marketInteracting=false,landTarget=0;
let picking=false, pickerParents:number[] = [], dexTab:"hybrids"|"observed"="hybrids", journalPage=0, dexQuery={hybrids:"",observed:""}, observedDetail=-1, landFrame=0,
  token = "",
  net: any = null,
  visiting = false,
  locked = false,
  mode = "offline",
  landQty = 1;
const tabs = [
  "Garden",
  "Breed",
  "Plant-o-pedia",
  "Market",
];
function toast(t: string) {
  if(deferredFeedback){queuedToast=t;return;}
  el("toast").textContent = t;
  clearTimeout(timer);
  timer = window.setTimeout(() => (el("toast").textContent = ""), 3800);
}
let audio: AudioContext | undefined;
function ping() {
  if (!s.sound || !window.AudioContext) return;
  try {
    audio ??= new AudioContext();
    let o = audio.createOscillator(),
      v = audio.createGain();
    o.connect(v);
    v.connect(audio.destination);
    o.frequency.value = 600;
    o.frequency.exponentialRampToValueAtTime(920, audio.currentTime + 0.13);
    v.gain.value = 0.055;
    v.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.28);
    o.start();
    o.stop(audio.currentTime + 0.29);
  } catch {}
}
function eligible(i:number){
 const x=s.plots[i],p=x&&s.plants[x.id];
 return !!p&&stage(x)>=3&&!isBreeding(s,p.id)&&p.breedReadyAt<=s.time;
}
function openPicker(first=-1){
 tab="Breed"; inspect=""; a=b=-1; picking=true; pickerParents=eligible(first)?[first]:[];
 if(first>=0)sel=first;
 window.scrollTo(0,0); render();
}
function choose(i:number){
 if(!s.plots[i]||!ready)return;
 if(picking){
  if(!eligible(i)){toast("Choose a mature plant that is not breeding or resting.");return;}
  if(pickerParents[0]===i){pickerParents=[];render();return;}
  pickerParents.push(i);sel=i;
  if(pickerParents.length===2){[a,b]=pickerParents;picking=false;}
  render();return;
 }
 sel=i;gardenSelected=true;tab="Garden";inspect="";render();
}
async function harvestPlot(i:number){
 if(picking||tab!=="Garden"||!ready||locked||broken||visiting)return;
 const x=s.plots[i];if(!x?.id||x.growth<1||isBreeding(s,x.id))return;
 sel=i;gardenSelected=true;locked=true;beginFeedback();
 try{await run("harvest");endFeedback(true)}catch(e){endFeedback(false);rollback();render();failure(e)}finally{locked=false}
}
let draw: ReturnType<typeof view> = () => {};
try { draw = view(el("garden-canvas") as HTMLCanvasElement, choose,harvestPlot); }
catch { draw=softwareView(el("garden-canvas") as HTMLCanvasElement,choose,harvestPlot); }
function header() {
  el("tier").textContent = tier(s);
  el("coins").textContent = s.coins.toLocaleString("en-US");
  const harvests=s.batches.reduce((n,batch)=>n+batch.n,0);
  el("harvest-basket").hidden=harvests===0;
  el("harvest-count").textContent=harvests.toLocaleString("en-US");
  el("coins").setAttribute("aria-label",s.coins+" coins");
  el("weather").textContent = season(s.time) + ", " + weather(s.time);
  el("day").textContent =
    (visiting ? "Visit" : net ? "Online" : "Day " + (days(s.time) + 1)) +
    "  |  " +
    s.plots.length +
    " plots";
  el("layout").textContent = compact ? "Single row" : "Compact rows";
  document.body.className = s.paint;
  el("status").textContent = net
    ? "Online · " + net.name
    : broken
      ? "Local save unavailable. Reopen or restore a backup."
      : "Saved on this device";
}

function plantChoice(p:Spec){
 const free=s.plots.flatMap((x,i)=>x.id?[]:[[i,"Plot "+(i+1)]]);
 return s.seeds.includes(p.id)?(free.length?drop("sowplot","Choose empty plot",free,free[0][0])+btn("sow:"+p.id,"Plant seed",true):"<p>No empty plots. Free a plot or expand your garden.</p>")+row(btn("back","Save for later"),btn("sellSeed:"+p.id,"Sell seed")):"";
}
function tree(p:Spec){
 const bed=s.plots.findIndex(x=>x.id===p.id);
 const levels=pedigree(s,p);
 return '<section class="tree"><h2>Family tree</h2>'+levels.map((level,d)=>'<div class="level"><small>'+['Selected plant','Parents','Grandparents','Great-grandparents','Earlier ancestors'][Math.min(d,4)]+'</small>'+level.map(q=>'<div class="twig">'+btn('inspect:'+q.id,(q.discovered?q.name:'Unrevealed seed')+' · G'+q.generation)+'<p>'+esc(q.parents.filter(Boolean).join(' × ')||'Founder')+' · '+esc(q.id)+'</p></div>').join('')+'</div>').join('')+
 '<p>Tap any ancestor to explore its own parents and continue further back.</p>'+row(bed>=0?btn('plot:'+bed,'Plot '+(bed+1)):'',p.generation&&p.discovered&&!hasLiveCopy(s,p.speciesId)?btn('reseed:'+p.id,'Recover preserved seed · 12'):'',btn('tab:Plant-o-pedia','Plant-o-pedia'))+'</section>'
}
function dexEntries(){
 const query=dexQuery[dexTab].trim().toLowerCase();
 if(dexTab==="observed")return s.records.map((r,i)=>({r,i})).reverse().filter(({r})=>[r.name,r.common,r.family].some(v=>v?.toLowerCase().includes(query))).map(({r,i})=>
  '<button class="dex-card" data-key="observed:'+i+'">'+(r.photo?'<img loading="lazy" src="'+esc(r.photo)+'" alt="">':r.line?'<canvas data-plant-thumb="'+esc(r.line)+'" aria-hidden="true"></canvas>':'<div class="specimen-placeholder"><svg><use href="#leaf"/></svg></div>')+'<b>'+esc(r.common||r.name)+'</b>'+(r.common?'<span>'+esc(r.name)+'</span>':'')+'</button>');
 const found=new Map<string,Spec>();
 for(const p of Object.values(s.plants))if(p.generation&&p.discovered&&(!found.has(p.speciesId)||p.origin==="cross"))found.set(p.speciesId,p);
 return [...found.values()].sort((p,q)=>(q.discoveredAt??0)-(p.discoveredAt??0)||Number(q.id.slice(1))-Number(p.id.slice(1))).filter(p=>p.name.toLowerCase().includes(query)).map(p=>
 '<button class="dex-card" data-key="inspect:'+esc(p.id)+'"><canvas data-plant-thumb="'+esc(p.id)+'" aria-hidden="true"></canvas><b>'+esc(p.name)+'</b><span>'+esc(p.g.rarity)+'</span></button>');
}
function dexResults(){
 const entries=dexEntries(),pages=Math.max(1,Math.ceil(entries.length/24));journalPage=Math.min(journalPage,pages-1);
 return (entries.length?'<div class="dex-grid">'+entries.slice(journalPage*24,(journalPage+1)*24).join("")+'</div>':'<p class="dex-empty">No '+(dexQuery[dexTab]?'matching plants':dexTab==="hybrids"?'discovered hybrids yet':'observed plants yet')+'.</p>')+
 (pages>1?row(journalPage>0?btn("journal-prev","Previous"):"",journalPage+1<pages?btn("journal-next","Next"):""):"");
}
function library(){
 return '<h2>Plant-o-pedia</h2><div class="dex-tabs" role="group" aria-label="Plant categories">'+btn("dex-tab:hybrids","Hybrids",dexTab==="hybrids")+btn("dex-tab:observed","Observed",dexTab==="observed")+'</div><input id="journal-search" type="search" aria-label="Search '+dexTab+'" value="'+esc(dexQuery[dexTab])+'" placeholder="Search '+dexTab+'"><div id="dex-results">'+dexResults()+'</div>';
}
let thumbnailObserver:IntersectionObserver|undefined;
function thumbnails(){
 thumbnailObserver?.disconnect();
 thumbnailObserver=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){const c=e.target as HTMLCanvasElement,p=s.plants[c.dataset.plantThumb||""];if(p)specimenThumbnail(c,p.g);thumbnailObserver?.unobserve(c)}},{rootMargin:"140px"});
 document.querySelectorAll<HTMLCanvasElement>("canvas[data-plant-thumb]").forEach(c=>thumbnailObserver!.observe(c));
}
function family(p:Spec){
 if(!p.discovered)return '<h2>Unrevealed hybrid seed</h2><p>Generation '+p.generation+' · '+esc(p.id)+'</p><p>Grow this seed to maturity to reveal its appearance, traits and mutations.</p>'+plantChoice(p)+tree(p);
 const g=p.g;
 const botanical=g.botany?'<details><summary>Botanical evidence</summary><p>'+ (g.botany.source?'Source scope: '+esc(g.botany.scope)+'. <a href="'+esc(g.botany.source)+'" target="_blank" rel="noopener noreferrer">NC Extension Plant Toolbox</a>':'No species-level morphological data available.')+'</p>'+
 [...Object.keys(rules.dominance),"leafColor","flowerColor","fruitColor","petalCount"].map(k=>line(esc(k),esc(g.botany!.known[k as keyof typeof g.botany.known]??'Unknown'))).join('')+
 '<p>Physical measurements, exact colors not documented here, and growth, yield, durability and price remain unknown as botanical facts. The 3D rendering uses game approximations and scan color hints.</p></details>':'';
 const inherited=p.generation?'<h2>Inherited organs</h2>'+Object.entries(g.organs).map(([k,os])=>line(esc(k),os.map(o=>'<span class="gene-chip"><i style="background:'+esc(o.color)+'"></i>'+esc(o.shape)+'</span>').join(''))).join(''):'';
 return '<h2>'+esc(p.name)+'</h2><p>Generation '+p.generation+' · '+esc(p.id)+' · '+(p.generation?'Fictional hybrid · '+esc(g.rarity):'Real plant game model')+'</p>'+
 (p.generation?'<label>Hybrid name<input id="hybrid-name" maxlength="80" value="'+esc(p.name==='Unnamed hybrid'?'':p.name)+'" placeholder="Give your discovery a name"></label>'+btn('rename:'+p.id,'Save name',true):'')+
 '<div class="trait-swatches">'+g.colors.map(c=>'<i style="background:'+esc(c)+'"></i>').join('')+'</div>'+
 '<p>'+esc(g.effects.length?g.effects.join(' · ')+' mutation traits':'No special mutations')+'</p>'+
 (p.legacy?'<p>Preserved from the previous breeding system; visual geometry has been upgraded.</p>':'')+
 inherited+'<details><summary>Genome · expressed traits &amp; alleles</summary>'+Object.entries(g.pairs).map(([k,v])=>line(esc(k)+' · '+esc(g.form[k as keyof typeof g.form]),'<b>'+esc(v.join(' / '))+'</b>')).join('')+'</details>'+
 '<details><summary>Game statistics</summary>'+Object.entries(g.values).map(([k,v])=>line(esc(k),v.toFixed(2))).join('')+'<p>New mutation: '+esc(g.mutations.join(', ')||'none')+'</p></details>'+botanical+plantChoice(p)+tree(p);
}
function parentSummary(p:Spec,i:number){
 return '<h3>'+esc(p.name)+'</h3><p>Plot '+(i+1)+' · G'+p.generation+'</p><div class="trait-swatches">'+p.g.colors.map(c=>'<i style="background:'+esc(c)+'"></i>').join('')+'</div>'+
 '<p>'+esc([p.g.form.body,p.g.form.stem,p.g.form.leaf+' leaves',p.g.form.petal+' flowers',p.g.form.fruit+' fruit'].join(' · '))+'</p>'+
 '<small>'+esc(p.g.effects.join(' · ')||'No mutations')+'</small>';
}
function gardenActions(){
 const x=s.plots[sel],p=s.plants[x.id],busy=p&&isBreeding(s,p.id);
 if(!p)return "<h2>Plant a seed</h2>"+(s.seeds.length?drop("seedbag","Choose seed",s.seeds.map(k=>[k,s.plants[k].discovered?s.plants[k].name:"Unrevealed hybrid seed"]),s.seeds.at(-1)):"")+row(s.seeds.length?btn("plant","Plant seed",true):"",btn("buy:0","Free sunflower"));
 const harvestable=!busy&&x.growth>=1,saleable=!busy&&stage(x)>=3;
 const price=unit(s,p,x.quality)*2;
 const coin='<svg class="quote-coin" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><use href="#coin-shape"/></svg>';
 return (busy?"<p class='breeding-lock'>Breeding</p>":"")+row(
   '<button data-key="harvest" class="primary" '+(harvestable?"":"disabled")+'>Harvest</button>',
   '<button class="sell-plant" data-key="whole" '+(saleable?"":"disabled")+' aria-label="Sell plant for '+price+' coins"><span class="sale-quote"><b>'+price.toLocaleString("en-US")+'</b>'+coin+'</span><span>Sell</span></button>',
   p.discovered?btn("genetics:"+p.id,"Genetics"):""
 );
}
function harvestInventory(){
 return '<section class="harvest-inventory"><h2>Harvests</h2>'+ (s.batches.length?s.batches.map((batch,i)=>{const plant=s.plants[batch.id],price=unit(s,plant,batch.q)*batch.n;return line(esc(plant.name)+" × "+batch.n,btn("sell:"+i,"Sell · "+price.toLocaleString("en-US"),true))}).join(""):"<p>No harvests yet.</p>")+btn("back","Back to garden")+'</section>';
}
function garden(){
 const x=s.plots[sel],p=s.plants[x.id];
 if(!p)return "<h2>Empty plot</h2>";
 const k=stage(x),percent=Math.max(1,Math.round(x.growth*100));
 const g=p.g,phase=x.growth>=1?"Mature":["Seed","Sprout","Young","Growing"][Math.min(3,k)];
 const stats=[["Yield",g.values.yield],["Growth time",g.values.growthMinutes],["Value",g.values.value]];
 return "<small>Plot "+(sel+1)+"</small><h2>"+esc(p.name)+"</h2><div class='growth-label'><b>"+percent+"%</b><span>"+phase+"</span></div><progress aria-label='Growth' value='"+percent+"' max='100'></progress>"+
 (isBreeding(s,p.id)?"<p class='breeding-lock'>Breeding in progress</p>":"")+
 (p.discovered?"<h3>Stats</h3>"+stats.map(([key,value])=>line(esc(key),esc(typeof value==="number"?Number(value.toFixed(2)):value))).join("")+
 "<h3>Quick traits</h3>"+line("Body",esc(g.form.body))+line("Leaf",esc(g.form.leaf))+line("Flower",esc(g.form.petal))+line("Rarity",esc(g.rarity))+
 (g.effects.length?line("Mutations",esc(g.effects.join(", "))):""):"<p>Traits revealed at maturity.</p>");
}
function breedingPanel(){
 const jobs=s.breedingJobs.map(j=>{
  const left=Math.max(0,j.readyAt-s.time),total=j.readyAt-j.startedAt;
  return '<div class="breeding-job"><b>'+esc(s.plants[j.parents[0]].name)+' × '+esc(s.plants[j.parents[1]].name)+'</b><p>'+Math.ceil(left)+' game min remaining</p><progress max="1" value="'+Math.max(0,1-left/total)+'"></progress></div>';
 }).join('');
 const packets=s.seeds.filter(k=>!s.plants[k].discovered&&s.plants[k].generation);
 return '<section class="breeding-status"><h2>Breeding bench</h2>'+
 (jobs?'<h3>In progress</h3>'+jobs:'')+
 (packets.length?'<h3>Ready seeds · '+packets.length+'</h3><p>Seeds are automatically saved. Choose a plot to grow and reveal one.</p>'+packets.slice(0,24).map(k=>line('Unrevealed G'+s.plants[k].generation+' seed · '+esc(k),btn('inspect:'+k,'Plant / save'))).join(''):'')+
 '</section>'+breed();
}
function breed(){
 if(a<0||b<0||!s.plots[a]?.id||!s.plots[b]?.id)return btn("pick-parents","Choose two mature plants",true);
 const p=s.plants[s.plots[a].id],q=s.plants[s.plots[b].id],f=forecast(p,q);
 const A=p.g.pairs[locus],B=q.g.pairs[locus];
 const table='<table class="punnett"><tr><th>A × B</th>'+B.map(t=>'<th>'+esc(t)+'</th>').join('')+'</tr>'+A.map(u=>'<tr><th>'+esc(u)+'</th>'+B.map(v=>'<td><b>'+esc(express(locus,[u,v]))+'</b><span>'+esc(u+' / '+v)+'</span><span>25%</span></td>').join('')+'</tr>').join('')+'</table>';
 const wait=Math.max(0,Math.ceil(Math.max(p.breedReadyAt,q.breedReadyAt)-s.time));
 const unavailable=stage(s.plots[a])<3||stage(s.plots[b])<3||wait>0||s.coins<f.cost||isBreeding(s,p.id)||isBreeding(s,q.id);
 return btn('pick-parents','Change parents')+'<div class="parent-slots"><section><small>Parent A</small>'+parentSummary(p,a)+'</section><section><small>Parent B</small>'+parentSummary(q,b)+'</section></div>'+
 '<section class="breed-controls"><h3>Inheritance preview</h3>'+drop('locus','Trait',names(Object.keys(rules.dominance)),locus)+table+
 '<p>Principal expression: '+esc(Object.entries(f.odds[locus]).map(([k,n])=>k+' '+n+'%').join(' · '))+'</p><p>Both gametes can contribute visible organs. The square predicts the primary allele expression, not exact appearance.</p>'+
 '<details><summary>Blended trait ranges</summary>'+Object.entries(f.ranges).map(([k,[lo,hi]])=>line(esc(k),lo.toFixed(2)+' – '+hi.toFixed(2))).join('')+'<p>Small bounded genetic drift may extend these ranges.</p></details>'+
 '<div class="breeding-cost">'+line('Breeding duration',f.minutes+' game min')+line('Cost',f.cost+' coins')+line('New mutation chance',(f.chance*100).toFixed(1)+'%')+line('Parent rest after breeding',f.cooldown+' game min')+'</div>'+
 (a===b?'<p>Self-cross: both gametes come from the same individual.</p>':'')+
 (wait?'<p>Parents resting or breeding · '+wait+' min</p>':'')+
 '<button class="primary breed-start" data-key="cross" '+(unavailable?'disabled':'')+'>Start breeding</button>'+
 '<p>Parents stay in the garden. Plant the resulting seed to discover its appearance.</p></section>';
}
function market() {
  const remaining = Math.min(MAX_LAND_PURCHASE,MAX_PLOTS - s.plots.length);
  if (!remaining) return '<h2>Land expansion</h2><p>Your garden has reached its '+MAX_PLOTS.toLocaleString('en-US')+'-plot limit.</p>';
  landQty = Math.max(1, Math.min(remaining, landQty));
  const cost = landCost(s.plots.length, landQty);
  const presets = [1,5,10,100].map(n=>
    '<button type="button" class="land-preset" data-key="land-preset:'+n+'" aria-pressed="'+(n===landQty)+'" '+(n>remaining?'disabled':'')+'>'+n+'</button>'
  ).join('');
  return '<section class="land-market"><h2>Buy more land</h2>'+
    '<div class="land-custom"><div class="land-custom-heading"><output id="land-amount" for="land-quantity">'+landQty.toLocaleString('en-US')+'</output></div>'+
    '<input type="range" id="land-quantity" aria-label="Number of plots to buy" min="1" max="'+remaining+'" step="1" value="'+landQty+'" aria-describedby="land-cost">'+
    '<div class="land-range"><span>1 plot</span><span>'+remaining.toLocaleString('en-US')+' plots</span></div>'+
    '<div class="land-presets" aria-label="Quick quantities">'+presets+'</div>'+
    '<div class="land-summary"><span id="land-cost" aria-live="polite">'+cost.toLocaleString('en-US')+' coins</span>'+
    '<button class="primary" id="land-custom-buy" type="button" data-key="land:custom" '+(cost>s.coins?'disabled':'')+'>Buy '+landQty.toLocaleString('en-US')+' '+(landQty===1?'plot':'plots')+'</button></div></div></section>';
}
function updateLandSlider() {
  const slider=el("land-quantity") as HTMLInputElement;
  if(!slider)return;
  landQty=Number(slider.value);
  const cost=landCost(s.plots.length,landQty);
  el("land-amount").textContent=landQty.toLocaleString('en-US');
  el("land-cost").textContent=cost.toLocaleString('en-US')+' coins';
  const purchase=el("land-custom-buy") as HTMLButtonElement;
  purchase.textContent='Buy '+landQty.toLocaleString('en-US')+' '+(landQty===1?'plot':'plots');
  purchase.disabled=cost>s.coins||landFrame!==0;
  document.querySelectorAll<HTMLButtonElement>(".land-preset").forEach(button=>
    button.setAttribute("aria-pressed", String(Number(button.dataset.key?.split(":")[1])===(landFrame&&landTarget?landTarget:landQty))));
}
function animateLand(target:number){
 cancelAnimationFrame(landFrame);landFrame=0;
 const slider=field("land-quantity"),from=Number(slider.value),to=Math.min(Number(slider.max),Math.max(1,target));
 if(matchMedia("(prefers-reduced-motion: reduce)").matches||from===to){slider.value=String(to);updateLandSlider();return;}
 landTarget=to;
 const start=performance.now();
 function step(now:number){if(!slider.isConnected){landFrame=0;landTarget=0;return;}const t=Math.min(1,(now-start)/420),ease=1-Math.pow(1-t,3);slider.value=String(Math.round(from+(to-from)*ease));landFrame=t<1?requestAnimationFrame(step):0;if(t>=1)landTarget=0;updateLandSlider();}
 landFrame=requestAnimationFrame(step);updateLandSlider();
}
let modelStatus="Preparing scanner model", modelPreparing=false;
async function prepareModel(){
 if(!nativeAndroid?.request||modelPreparing)return;
 modelPreparing=true;
 try{await request("prepare","");modelStatus="Scanner model ready";}
 catch{modelStatus="Scanner model download pending. Reopen with internet to retry.";}
 finally{modelPreparing=false;el("model-status")?.replaceChildren(modelStatus);}
}
window.addEventListener("online",()=>void prepareModel());
function settings(){
 const setting=(label:string,control:string)=>'<div class="setting-row"><span>'+label+'</span>'+control+'</div>';
 return '<section class="settings-page"><h2>Settings</h2><div class="settings-groups"><section><h3>Game</h3>'+setting("Sound",'<button role="switch" aria-label="Sound" aria-checked="'+s.sound+'" data-key="sound" class="setting-switch">'+(s.sound?"On":"Off")+'</button>')+
 '</section><section><h3>Scanner</h3>'+setting("Model",'<span id="model-status">'+esc(nativeAndroid?modelStatus:"Server model")+'</span>')+
 '</section><section><h3>Save data</h3>'+setting("Export backup",btn("export","Export"))+setting("Restore backup",btn("import","Import"))+
 '</section><section><h3>About</h3><details><summary>Credits & licensing</summary><p><a href="https://doi.org/10.48580/d477p" target="_blank" rel="noopener noreferrer">GBIF Backbone Taxonomy</a> · CC BY 4.0</p></details></section></div>'+
 (!net?'<details class="debug-settings"><summary>Developer tools</summary>'+row(btn("skip:60","+1 hour"),btn("skip:1440","+1 day"),btn("cash","+500 coins"),btn("unlock","All seeds"))+drop("rate","Time speed",[[1,"1×"],[10,"10×"],[60,"60×"]],s.rate)+setting("Reset garden",btn("reset","Reset"))+'</details>':'')+'</section>';
}
function observedInfo(){
 const r=s.records[observedDetail];if(!r)return library();
 return btn("tab:Plant-o-pedia","Back to Plant-o-pedia")+'<h2>'+esc(r.common||r.name)+'</h2>'+(r.common?'<p>'+esc(r.name)+'</p>':'')+
 (r.photo?'<img src="'+esc(r.photo)+'" alt="Observed plant">':'')+'<p>'+esc(r.family)+' '+esc(r.date.slice(0,10))+'</p>'+
 (r.taxonomy?r.taxonomy.map((v,j)=>v?line(ranks[j],esc(v)):'').join(''):'')+
 '<p><a target="_blank" rel="noopener noreferrer" href="https://powo.science.kew.org/results?q='+encodeURIComponent(r.name)+'">Botanical information</a></p>'+
 row(r.line?btn("inspect:"+r.line,"3D preview")+btn("line:"+observedDetail,"Seed · 12"):"",r.photo?btn("forget:"+observedDetail,"Remove saved photo"):"");
}
function render(anim=-1){
 header();
 document.body.dataset.picking=String(picking);
 const gardenScreen=tab==="Garden"&&!picking&&!visiting;
 document.body.dataset.garden=String(gardenScreen);
 document.body.dataset.selected=String(gardenScreen&&gardenSelected);
 el("scan-launcher").setAttribute("aria-pressed", String(scanner.isOpen));
 el("layout").hidden=tab==="Details"||tab==="Breed"&&!picking;
 const navButton=(t:string)=>'<button data-key="tab:'+t+'" class="'+(t===tab||t==="Plant-o-pedia"&&(tab==="ObservedDetails"||tab==="Details")?"nav-active":"")+'">'+t+'</button>';
 el("nav-left").innerHTML=tabs.slice(0,2).map(navButton).join("");
 el("nav-right").innerHTML=tabs.slice(2).map(navButton).join("");
 const picker=el("breed-picker");picker.hidden=!picking;
 if(picking){
  const first=pickerParents[0],p=first===undefined?null:s.plants[s.plots[first].id];
  picker.innerHTML='<div class="picker-head">'+btn("cancel-picker","Cancel")+'<h2>Choose '+(p?"second parent":"first parent")+'</h2>'+btn("breed-jobs","Breeding jobs")+'</div><div class="picker-foot"><b>'+(p?esc(p.name)+" selected":"Select a mature plant")+'</b>'+(p?btn("self-cross","Use the same plant"):"")+'</div>';
 }
 let previousBag=el("seedbag")&&val("seedbag");
 const previousSearch=document.activeElement?.id==="journal-search";
 const panel=el("panel");
 const actions=el("plot-actions");actions.hidden=!gardenScreen||!gardenSelected;
 actions.innerHTML=actions.hidden?"":gardenActions();
 panel.hidden=gardenScreen&&!gardenSelected;
 panel.innerHTML=visiting?"<h2>Visiting a garden</h2>"+btn("refresh","Return to my garden"):
 tab==="Details"?family(s.plants[inspect])+btn("back","Back to garden"):
 ({Garden:garden,Breed:breedingPanel,Harvests:harvestInventory,"Plant-o-pedia":library,ObservedDetails:observedInfo,Market:market,Settings:settings} as Record<string,()=>string>)[tab]();
 if(previousBag&&el("seedbag")&&s.seeds.includes(previousBag))field("seedbag").value=previousBag;
 if(previousSearch&&el("journal-search"))field("journal-search").focus();
 thumbnails();
 const showWorld=picking||tab==="Garden"||tab==="Details"||tab==="Breed"&&a>=0&&b>=0;
 el("world").hidden=!showWorld;
 if(showWorld)draw(s,gardenScreen&&!gardenSelected?-1:sel,Math.min(s.plots.length,Math.max(5,Math.ceil(Math.sqrt(s.plots.length)*1.45))),anim,
 !picking&&tab==="Breed"&&a>=0&&b>=0&&s.plots[a]?.id&&s.plots[b]?.id?[s.plots[a].id,s.plots[b].id]:tab==="Details"&&inspect&&s.plants[inspect]?.discovered?inspect:"",
 picking?{selected:pickerParents,eligible:s.plots.map((_,i)=>eligible(i))}:undefined);
}
/** Commit before acknowledging an action. A failed write must never leave
 * an uncommitted reward/spend visible as if it were saved. */
async function persist(){
  if(net)return;
  if(broken)throw Error("Local save unavailable. Reopen the app or restore a backup.");
  try{lastCommitted=await save(s);}
  catch(e){broken=true;rollback();throw Error("Could not save. Your last committed garden is safe. Reopen the app.");}
}
function rollback(){
  if(net||lastCommitted===undefined)return;
  local=s=decode(lastCommitted);
  sel=Math.min(sel,s.plots.length-1);
  if(tab==="Details"&&!s.plants[inspect]){tab="Garden";inspect=""}
}
function beginFeedback(){deferredFeedback=true;queuedToast=""}
function endFeedback(success:boolean){
  deferredFeedback=false;
  const message=queuedToast;queuedToast="";
  if(success&&message)toast(message);
}
const safeWhenBroken=new Set(["tab","plot","back","inspect","genetics","journal-prev","journal-next","land-preset","export","import","reset","pick-parents","cancel-picker","breed-jobs","self-cross","parent","dex-tab","observed"]);
const nativeAndroid=(window as any).PollenAndroid
const pending=new Map<string,(r:any)=>void>();let seq=0
;(window as any).pollenReply=(id:string,r:any)=>{pending.get(id)?.(r);pending.delete(id)}
;(window as any).pollenProgress=(msg:string)=>{if(scanner.isOpen)scanner.progress(msg);else{modelStatus=msg;el("model-status")?.replaceChildren(msg)}}
;(window as any).pollenBack=()=>{if(scanner.isOpen){scanner.close();return}const dialog=document.querySelector<HTMLElement>(".genetic-dialog .genetic-close");if(dialog){dialog.click();return}picking=false;tab="Garden";inspect="";render()}
;(window as any).pollenScannerBackground=()=>{if(scanner.isOpen)scanner.close();void checkpoint(false)}
async function request(path: string, body: BodyInit, signal?:AbortSignal) {
 if(nativeAndroid){
 const payload=typeof body==="string"?body:await new Promise<string>((ok,no)=>{const reader=new FileReader();reader.onload=()=>ok(String(reader.result).split(",")[1]);reader.onerror=no;reader.readAsDataURL(body as Blob)})
 let id=String(++seq)
 let r=await new Promise<any>((ok,no)=>{
  const timeout=window.setTimeout(()=>{pending.delete(id);no(Error("Recognition took too long. Retry when the model is ready."))},600000);
  pending.set(id,v=>{clearTimeout(timeout);ok(v)});
  try{nativeAndroid.request(id,path,payload)}catch(e){clearTimeout(timeout);pending.delete(id);no(e)}
 })
 if(r.error)throw Error(r.error);return r
 }
  if (location.protocol === "file:")
    throw Error("Open the included server for this feature");
  let res = await fetch("/api/" + path, {
    method: "POST",
    body,
    signal: signal ? AbortSignal.any([signal,AbortSignal.timeout(180000)]) : AbortSignal.timeout(90000),
  });
  if (!res.headers.get("content-type")?.includes("json"))
    throw Error("Start the Pollen server first");
  let data = await res.json();
  if (data.error) throw Error(data.error);
  return data;
}
const scanner=new LiveScanner({
 model:()=>nativeAndroid?"world":mode,
 identify:(blob,signal)=>request(nativeAndroid||mode==="world"?"world":"identify",blob,signal),
 onOpen:()=>{
  document.body.dataset.scanning="true";
  document.querySelectorAll<HTMLElement>("body>header,body>main,body>nav").forEach(e=>e.inert=true);
  el("scan-launcher").setAttribute("aria-pressed","true");
 },
 onClose:()=>{
  delete document.body.dataset.scanning;
  document.querySelectorAll<HTMLElement>("body>header,body>main,body>nav").forEach(e=>e.inert=false);
  el("scan-launcher").setAttribute("aria-pressed","false");
  if(!document.hidden)el("scan-launcher").focus({preventScroll:true});
 },
 confirm:async(capture:ScannerCapture)=>{
  if(net||visiting)throw Error("Return to your local garden first.");
  if(broken)throw Error("Local save unavailable. Reopen the app first.");
  if(locked)throw Error("Another garden action is saving. Try again.");
  locked=true;
  let committed=false;
  try{
   const m=capture.match;
   const photo=await processPhoto(new File([capture.blob],"live-scan.jpg",{type:"image/jpeg"}));
   const kind=catalogTemplate(m.species,m.family);
   sync(s);
   const result=observe(s,m.species,photo.photo,capture.provider,m.family,kind,palette(kind,photo.swatches),photo.shape,{common:m.common,taxonomy:capture.lineage});
   const record=s.records.find(r=>canonicalTaxon(r.name)===canonicalTaxon(m.species));
   await persist();committed=true;
   if(record?.line){inspect=record.line;tab="Details";window.scrollTo(0,0)}
   render();toast(result);ping();
  }catch(e){if(!committed)rollback();header();throw e}
  finally{locked=false}

 }
});
async function online(op: string, params: any = {}) {
  let previous = net;
  net = await request("play", JSON.stringify({ op, token, ...params }));
  token = net.token;
  if (!previous) {
    local = s;
    sel = 0;
  }
  visiting = !!net.visit;
  s = net.visit || net.garden;
  sel = Math.min(sel, s.plots.length - 1);
  if (op !== "act") {
    tab = "Garden";
    inspect = "";
  }

  return net.child;
}
function rare(k: string) {
  let p = s.plants[k];
  return (
    p &&
    (p.generation ||
      p.g.effects.length ||
      s.records.some((r) => r.line === k)) &&
    [...s.seeds, ...s.plots.map((x) => x.id)].filter(
      (v) => s.plants[v]?.speciesId === p.speciesId,
    ).length === 1
  );
}
async function run(key: string) {
  let [k, arg] = key.split(":"),
    n = Number(arg),
    anim = -1;
  let showPickup=false;
  let sold:{plot:number;coins:number}|undefined;
  if (visiting && k !== "refresh") throw Error("Return to your garden first");
  if(!net&&broken&&!safeWhenBroken.has(k))throw Error("Local save unavailable. Reopen or restore a backup.");
  if(!net&&!broken&&!safeWhenBroken.has(k))sync(s);
  switch (k) {
    case "plot":
      choose(n);
      return;
    case "genetics":{
      const spec=s.plants[arg];if(spec?.discovered)openGenetics(spec);return;
    }
    case "scan":
      if(!net)await persist();
      if(net)throw Error("Return to your local garden to scan a plant.");
      // Do not hold the garden action lock across camera permission or inference.
      void scanner.start();
      return;
    case "tab":
      if (!tabs.includes(arg) && arg !== "Settings" && arg !== "Harvests") return;
      if(arg==="Breed"){openPicker();return;}
      picking=false; cancelAnimationFrame(landFrame);landFrame=0;
      tab = arg;
      inspect = "";
      break;
    case "land-preset": {
      const slider=el("land-quantity") as HTMLInputElement;
      if(!slider)return;
      animateLand(Number(arg));
      return;
    }
    case "land": {
      if(landFrame)return;
      const quantity = arg === "custom" ? landQty : Number(arg);
      const cost=landCost(s.plots.length,quantity);
      if(cost>s.coins)throw Error("Not enough coins");
      if(net)await online("act",{args:["land",sel,String(quantity),0]});
      else act(s,"land",sel,String(quantity));
      toast("Purchased "+quantity.toLocaleString('en-US')+" "+(quantity===1?"plot":"plots"));
      break;
    }
    case "pick-parents":openPicker();return;
    case "cancel-picker":picking=false;tab="Garden";break;
    case "breed-jobs":picking=false;a=b=-1;tab="Breed";break;
    case "self-cross":if(!picking||!eligible(pickerParents[0]))return;a=b=pickerParents[0];picking=false;break;
    case "dex-tab":dexTab=arg==="observed"?"observed":"hybrids";journalPage=0;break;
    case "observed":observedDetail=n;tab="ObservedDetails";break;
    case "back":
      picking=false;tab = "Garden";
      break;
    case "journal-prev":journalPage=Math.max(0,journalPage-1);break;
    case "journal-next":journalPage++;break;
    case "sow":{
      let free=Number(val("sowplot"))
      if(!Number.isInteger(free)||!s.plots[free]||s.plots[free].id)throw Error("Choose an empty plot")
      if(net)await online("act",{args:["plant",free,arg,0]});else act(s,"plant",free,arg)
      sel=free;gardenSelected=true;anim=free;inspect="";tab="Garden";window.scrollTo(0,0);break
    }
    case "inspect":
      inspect = arg;
      tab = "Details";
      window.scrollTo(0, 0);
      break;
    case "parent":
      openPicker(sel);return;
    case "sound":
      s.sound = !s.sound;
      break;
    case "export": {
 if(nativeAndroid){nativeAndroid.exportSave(JSON.stringify(local));return;}
      let link = document.createElement("a");
      link.href = URL.createObjectURL(
        new Blob([JSON.stringify(local)], { type: "application/json" }),
      );
      link.download = "pollen-save-v3.json";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 3000);
      return;
    }
    case "import":
      if (net) throw Error("Switch to local first");
      el("import").click();
      return;
    case "reset":
      if (!net && confirm("Erase your local garden and photos?")) {
        local = s = fresh();
        sel = 0;
        gardenSelected=false;
        inspect = "";
        tab = "Garden";
        broken = false;
      }
      break;
    case "skip":
      if (!net) tick(s, n);
      break;
    case "cash":
      if (!net) s.coins += 500;
      break;
    case "unlock":
      if (!net) {
        s.unlocked = templates.slice(0, 9).map((_, i) => i);
        for (let i of s.unlocked.slice(0, 9)) {
          s.coins += balance.seeds[i];
          act(s, "buy", i);
        }
      }
      break;
    case "forget":
      s.records[n].photo = "";
      break;
    case "rename": {
      let v = val("hybrid-name").trim();
      if (v && !net) act(s, "name", 0, arg, v as any);
      break;
    }
    case "local":
      s = local;
      token = "";
      net = null;
      sel = 0;
      tab = "Garden";
      inspect = "";
      sync(s);
      break;
    case "login":
      token = val("token").trim();
      await online("login");
      break;
    case "create":
    case "share":
    case "cancel":
    case "refresh":
      await online(k);
      break;
    case "list":
      await online(k, { key: val("give"), want: +val("want") });
      break;
    case "visit":
      await online(k, { id: n });
      break;
    case "trade": {
      let u = net.users.find((x: any) => x.id === n),
        mine = net.users.find((x: any) => x.id === net.id);
      let key = s.seeds.find(
        (x) =>
          x !== mine?.offer &&
          s.plants[x].kind === u.want &&
          s.plants[x].origin === "starter",
      );
      if (!key)
        throw Error("Buy the requested basic seed or cancel your listing");
      if (
        confirm(
          "Exchange one " +
            templates[u.want].name +
            " for " +
            templates[u.kind].name +
            "?",
        )
      )
        await online(k, { id: n, key, offer: u.offer });
      break;
    }
    default: {
      let idx = k==="cross"
        ? a
        : ["buy", "quest", "sell", "festival", "order", "line"].includes(k)
          ? n
          : sel;
      let target = k === "plant" ? val("seedbag") : arg || "",
        x = s.plots[sel];
      if (
        (k === "whole" ||
          (k === "harvest" &&
            (s.plants[x.id]?.mode === "single" ||
              (s.plants[x.id]?.mode === "multiple" && x.harvests === 2))) ||
          k === "sellSeed") &&
        rare(k === "sellSeed" ? target : x.id) &&
        !confirm("This removes your last live copy. Continue?")
      )
        return;
      const action=k==="propagate"?"clone":k;
      const balanceBefore=s.coins;
      let child = net
        ? await online("act", { args: [action, idx, target, b] })
        : act(s, action, idx, target, b);
      if(k==="whole"&&s.plots[idx]?.id===""&&s.coins>balanceBefore){sold={plot:idx,coins:s.coins-balanceBefore};}
      if (child) {
        toast("Propagated seed saved");
      } else if(k==="cross"){a=b=-1;toast("Breeding started. Your seed will be saved when ready.");}
      else if (k === "harvest") toast("Harvest collected");
      else if (k === "buy" || k === "line" || k==="reseed")
        toast("Seed added to your seed box");
      if (["plant", "harvest", "decorate"].includes(k)) anim = sel;
      showPickup=k==="harvest"&&!matchMedia("(prefers-reduced-motion: reduce)").matches;
    }
  }
  if(!net&&!broken&&(!safeWhenBroken.has(k)||k==="reset"))await persist();
  const saleOrigin=sold?plotScreenPoint(sold.plot):null;
  ping();render(anim);
  if(sold){
    let played=false;
    try{if(saleOrigin)played=playSale(saleOrigin,sold.coins)}catch{document.querySelectorAll(".sale-fx").forEach(node=>node.remove())}
    if(!played)toast("Sold · +"+sold.coins.toLocaleString("en-US")+" coins");
  }
  if(showPickup){const o=document.createElement("b");o.className="pickup";o.textContent="Harvest collected";el("world").append(o);setTimeout(()=>o.remove(),1400)}
}
function failure(e: any) {
  toast(e.message || "Action failed");
}
document.addEventListener("click", async (e) => {
  if((e.target as HTMLElement).closest("#live-scanner")||(e.target as HTMLElement).closest("[data-genetics-viewer]"))return;
  let key = (e.target as HTMLElement).closest("button")?.dataset.key;
  if (!key || locked || !ready) return;
  locked=true;beginFeedback();
  try{
    await run(key);endFeedback(true);
  }catch(e){
    endFeedback(false);rollback();render();failure(e);
  }finally{locked=false}
});
el("settings").dataset.key = "tab:Settings";

document.addEventListener("pointerdown",e=>{
 if((e.target as HTMLElement).closest(".land-market"))marketInteracting=true;
 if((e.target as HTMLElement).id==="land-quantity"&&landFrame){cancelAnimationFrame(landFrame);landFrame=0;landTarget=0;updateLandSlider()}
});
for(const type of ["pointerup","pointercancel"])document.addEventListener(type,()=>{marketInteracting=false});
document.addEventListener("input", (e) => {
  if((e.target as HTMLElement).id==="land-quantity"){cancelAnimationFrame(landFrame);landFrame=0;landTarget=0;updateLandSlider();}
  if((e.target as HTMLElement).id==="journal-search"){dexQuery[dexTab]=(e.target as HTMLInputElement).value;journalPage=0;el("dex-results").innerHTML=dexResults();thumbnails();}
});
document.addEventListener("change", async (e) => {
  let node = e.target as HTMLInputElement,
    v = node.value;
  if(locked||visiting||!ready)return;
  locked=true;beginFeedback();
  try{
    if(broken&&!["import","journal-search","A","B","locus"].includes(node.id))throw Error("Local save unavailable. Reopen or restore a backup.");
    switch (node.id) {
      case "A":
        a = +v;
        inspect = "";
        break;
      case "B":
          b = +v;
        inspect = "";
        break;
      case "locus":
        locus = v as typeof locus;
        break;
      case "soil":
      case "habitat":
        await run(node.id + ":" + v);
        return;
      case "journal-search":return;
      case "rate":
        sync(s);
        s.rate = +v;
        break;
      case "import":
      {
        let file = node.files?.[0];
        node.value = "";
        if (!file || net) return;
        let incoming = decode(await file.text());
        if (confirm("Replace the local garden with this backup?")) {
          local = s = incoming;
          sel = 0;
          sync(s);
          broken = false;
          tab = "Garden";
          inspect = "";
        }
        break;
      }
      default:
        return;
    }
    if(!net&&!broken&&["rate","import"].includes(node.id))await persist();
    render();
  }catch(e){endFeedback(false);rollback();render();failure(e)}
  finally{endFeedback(true);locked=false}
});
async function init(){
  try{
    const restored=await load();
    if(restored){local=s=restored;lastCommitted=JSON.stringify(restored)}
    sync(s);
    // Migration and elapsed rewards are durable before input is enabled.
    await persist();
  }catch(e){
    broken=true;rollback();toast("Cannot open or save garden. Reopen or restore a backup. Existing files were not reset.");
  }
  ready=true;render();
  if(nativeAndroid){mode="world";void prepareModel()}else if(location.protocol!=="file:"){
    if("serviceWorker" in navigator&&!import.meta.env.DEV)navigator.serviceWorker.register("./sw.js").catch(()=>{});
    try{const config=await(await fetch("/api/mode")).json();mode=config.mode}catch{}
  }
}
void init();
/** Ticks, foreground resumes and background snapshots are serialized with
 * player actions. A forced close can lose only an unacknowledged operation;
 * elapsed time is always reconstructed from the last committed timestamp. */
async function checkpoint(refresh:boolean){
  if(!ready||locked||net||visiting||broken)return;
  locked=true;
  try{
    const before=s.plots.map(stage);
    const oldStamp=s.stamp;
    sync(s);
    if(s.stamp!==oldStamp)await persist();
    if(refresh&&!document.hidden&&!scanner.isOpen){
      const changed=s.plots.findIndex((b,i)=>stage(b)!==before[i]);
      if(!landFrame&&!marketInteracting&&!document.activeElement?.matches("input,select,textarea")&&!document.querySelector("details[open]"))render(changed);
      else header();
    }
  }catch(e){rollback();if(!document.hidden&&!scanner.isOpen)render();failure(e)}
  finally{locked=false}
}
setInterval(()=>{if(!document.hidden&&!scanner.isOpen)void checkpoint(true)},15000);
document.addEventListener("visibilitychange",()=>void checkpoint(!document.hidden));
window.addEventListener("pageshow",()=>void checkpoint(true));
window.addEventListener("pagehide",()=>void checkpoint(false));
