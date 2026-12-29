/** Sale feedback is presentation-only, invoked after a durable transaction.
 * The smoke masks the removed model; pixel coins then follow a bowed path
 * to the actual coin icon, without changing or delaying the game balance. */
type Point={x:number;y:number};
export function plotScreenPoint(index:number):Point|null{
 const canvas=document.getElementById("garden-canvas");
 if(!canvas)return null;
 try{
  const pair=JSON.parse(canvas.dataset.plotPositions||"[]")[index],r=canvas.getBoundingClientRect();
  if(!pair||!r.width||!r.height||!pair.every(Number.isFinite))return null;
  const x=r.left+pair[0]*r.width,y=r.top+pair[1]*r.height;
  return x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom?{x,y}:null;
 }catch{return null}
}
export function playSale(origin:Point,amount:number){
 if(amount<=0||matchMedia("(prefers-reduced-motion: reduce)").matches||document.hidden||typeof Element.prototype.animate!=="function")return false;
 const icon=document.querySelector<SVGElement>(".coin-icon");
 if(!icon)return false;
 const rect=icon.getBoundingClientRect(),target={x:rect.left+rect.width/2,y:rect.top+rect.height/2};
 if(!rect.width)return false;
 const layer=document.createElement("div");layer.className="sale-fx";layer.setAttribute("aria-hidden","true");
 layer.dataset.amount=String(amount);
 document.body.append(layer);
 const animations:Animation[]=[];
 const running=new Set<Animation>();
 let finished=false;
 const clean=()=>{if(finished)return;finished=true;for(const a of running)a.cancel();layer.remove();window.removeEventListener("resize",clean);document.removeEventListener("visibilitychange",visibility)};
 const visibility=()=>{if(document.hidden)clean()};
 window.addEventListener("resize",clean,{once:true});document.addEventListener("visibilitychange",visibility);
 const mount=(node:HTMLElement,x:number,y:number)=>{node.style.left=x+"px";node.style.top=y+"px";layer.append(node)};
 for(let i=0;i<8;i++){
  const smoke=document.createElement("span");smoke.className="sale-smoke";const angle=i*Math.PI/4;
  const x=Math.cos(angle)*29,y=Math.sin(angle)*16-18;
  mount(smoke,origin.x,origin.y-18);
  const puff=smoke.animate([
   {transform:"translate(-50%,-50%) scale(.25)",opacity:.88},
   {transform:`translate(calc(-50% + ${x*.67}px),calc(-50% + ${y*.67}px)) scale(1.18)`,opacity:.88,offset:.42},
   {transform:`translate(calc(-50% + ${x}px),calc(-50% + ${y-12}px)) scale(1.6)`,opacity:0}
  ],{duration:420+i%3*35,delay:i%3*15,easing:"cubic-bezier(.18,.72,.25,1)",fill:"forwards"});
  animations.push(puff);
 }
 const count=Math.min(7,Math.max(3,Math.ceil(Math.sqrt(amount))));
 for(let i=0;i<count;i++){
  const div=document.createElement("span");div.className="sale-coin";
  div.append(icon.cloneNode(true));mount(div,origin.x,origin.y-18);
  const end={x:target.x-origin.x,y:target.y-origin.y+18};
  const cx=end.x*.44+(i%3-1)*28,cy=Math.max(14-(origin.y-18),Math.min(end.y,0)-Math.min(115,Math.hypot(end.x,end.y)*.27+42)-i*4);
  const frames=Array.from({length:21},(_,j)=>{const t=j/20,u=1-t;const x=2*u*t*cx+t*t*end.x,y=2*u*t*cy+t*t*end.y;return {transform:`translate(calc(-50% + ${x}px),calc(-50% + ${y}px)) scale(${1-.27*t})`,opacity:j===0?0:j===20?.15:1,offset:t}});
  const flight=div.animate(frames,{duration:480+i*8,delay:200+i*29,easing:"cubic-bezier(.22,.54,.43,1)",fill:"both"});
  animations.push(flight);
 }
 for(const a of animations)running.add(a);
 void Promise.allSettled(animations.map(a=>a.finished)).then(()=>{
  if(finished)return;
  icon.animate([{transform:"scale(1)"},{transform:"scale(1.18)"},{transform:"scale(1)"}],{duration:170,easing:"ease-out"});
  clean();
 });
 // Reclaim even if the WebView interrupts its animation scheduler.
 window.setTimeout(clean,1500);
 return true;
}
