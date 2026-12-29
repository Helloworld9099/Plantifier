import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { Spec } from "./game";
import type { Locus } from "./genetics";
import { model, type ModelPart } from "./model";
import "./genetics-viewer.css";

const labels: Record<ModelPart,string> = {flower:"Flower",leaf:"Leaves",stem:"Stem",fruit:"Fruit"};
const parts = ["flower","leaf","stem","fruit"] as const;
const title = (s:string)=>s.replace(/([a-z])([A-Z])/g,"$1 $2").replace(/^./,c=>c.toUpperCase());
const number = (n:number)=>Number(n.toFixed(2)).toString();
let active: (()=>void)|null=null;

export function openGenetics(spec: Spec,onClose?:()=>void) {
  active?.();
  const g = spec.g;
  const modal = document.createElement("dialog");
  modal.className="genetic-dialog";
  modal.setAttribute("aria-labelledby","genetic-name");
  modal.innerHTML=`<section class="genetic-shell"><div class="genetic-head"><div><span>Genetics</span><h2 id="genetic-name"></h2></div><button type="button" class="genetic-close" aria-label="Close genetics">×</button></div><div class="genetic-body"><div class="genetic-stage"><div class="genetic-canvas"></div><div class="genetic-tabs" role="group" aria-label="Select a plant part"></div></div><div class="genetic-data" aria-live="polite"></div></div></section>`;
  const name=modal.querySelector("#genetic-name")!;
  name.textContent=spec.name;
  const stage=modal.querySelector<HTMLElement>(".genetic-canvas")!;
  const tabs=modal.querySelector<HTMLElement>(".genetic-tabs")!;
  const data=modal.querySelector<HTMLElement>(".genetic-data")!;
  const restore=document.activeElement as HTMLElement|null;
  document.body.append(modal);
  if(typeof modal.showModal==="function")modal.showModal();
  else modal.setAttribute("open","");
  let selected: ModelPart="flower", renderer:T.WebGLRenderer|undefined, controls:OrbitControls|undefined;
  let root:T.Group|undefined, scene:T.Scene|undefined,camera:T.PerspectiveCamera|undefined, observer:ResizeObserver|undefined;
  let disposed=false, start:{x:number;y:number}|null=null;
  const pointers=new Set<number>();
  const buttons=new Map<ModelPart,HTMLButtonElement>(), meshes:T.InstancedMesh[]=[];
  const visible = new Set<ModelPart>();
  const originals = new Map<T.Material,{emissive:T.Color;metalness:number}>();
  const render=()=>{ if(!disposed && renderer&&scene&&camera) renderer.render(scene,camera); };
  function add(tag:string,htmlParent:HTMLElement,text:string,className?:string){
    const node=document.createElement(tag);
    node.textContent=text;
    if(className)node.className=className;
    htmlParent.append(node);
    return node;
  }
  function row(parent:HTMLElement,label:string,value:string){
    const r=document.createElement("div");
    r.className="genetic-row";
    add("span",r,label); add("span",r,value);
    parent.append(r);
  }
  function allele(parent:HTMLElement, l:Locus){
    const pair=g.pairs[l], expressed=g.form[l];
    const r=document.createElement("div"); r.className="genetic-alleles";
    add("span",r,title(l));
    const pairWrap=document.createElement("div");pairWrap.className="genetic-pair";
    pair.forEach(a=>{const node=add("span",pairWrap,title(a),"genetic-allele");if(a===expressed)node.classList.add("expressed");});
    r.append(pairWrap);parent.append(r);
    row(parent,"Expressed",title(expressed));
  }
  function select(part:ModelPart){
    selected=part;
    for(const [p,b] of buttons)b.setAttribute("aria-pressed",String(p===part));
    for(const mesh of meshes){
      const m=mesh.material as T.MeshStandardMaterial, original=originals.get(m)!;
      const bright=mesh.userData.organ===selected;
      m.color.set(bright?0xffffff:0x343d38);
      m.emissive.copy(original.emissive).multiplyScalar(bright?1:0);
      m.metalness=bright?original.metalness:0;
    }
    data.replaceChildren();
    add("h3",data,labels[part]);
    const noOrgan=part!=="stem"&&!(visible.has(part)||(!renderer&&g.organs[part].some(o=>o.shape!=="none")));
    if(noOrgan)add("p",data,`No ${part} expressed in this plant model.`,"genetic-empty");
    if(g.botany)add("p",data,"In-game genome and simulated traits, not measured DNA.","genetic-note");
    if(part==="stem"){
      add("h4",data,"Alleles");
      allele(data,"body");allele(data,"stem");
      add("h4",data,"Traits");
      row(data,"Height",number(g.values.height));row(data,"Thickness",number(g.values.thickness));row(data,"Branching",number(g.values.branching));row(data,"Durability",number(g.values.durability));
    } else {
      add("h4",data,"Alleles");
      const ls:Locus[]=part==="flower"?["petal","pattern"]:part==="leaf"?["leaf","arrangement","pattern"]:["fruit","texture"];
      ls.forEach(l=>allele(data,l));
      add("h4",data,"Inherited organ modules");
      g.organs[part].forEach((o,i)=>{
        const panel=document.createElement("div");panel.className="genetic-module";
        add("h5",panel,`Module ${i+1}`);
        row(panel,"Shape",title(o.shape));
        if(o.shape!=="none"){
          const colorRow=document.createElement("div");colorRow.className="genetic-row";
          add("span",colorRow,"Color");const chip=add("span",colorRow,o.color,"genetic-color");chip.style.setProperty("--swatch",o.color);panel.append(colorRow);
          row(panel,"Size",number(o.size));
          if(part==="flower"){row(panel,"Petal count",number(o.count));row(panel,"Pattern",title(o.pattern));}
          if(part==="leaf"){row(panel,"Arrangement",title(o.arrangement));row(panel,"Pattern",title(o.pattern));}
          if(part==="fruit")row(panel,"Texture",title(o.texture));
        }
        data.append(panel);
      });
      if(part==="fruit"){add("h4",data,"Harvest traits");row(data,"Yield",number(g.values.yield));row(data,"Regrowth",number(g.values.regrowth));}
    }
    if(g.effects.length){add("h4",data,"Plant effects");add("p",data,g.effects.map(title).join(", "));}
    if(g.mutations.length){add("h4",data,"Mutations");add("p",data,g.mutations.map(title).join(", "));}
    data.scrollTop=0;
    render();
  }
  for(const part of parts){
    const button=document.createElement("button");button.type="button";
    button.textContent=labels[part];button.addEventListener("click",()=>select(part));buttons.set(part,button);tabs.append(button);
  }
  function resize(){
    if(!camera||!renderer)return;
    const w=Math.max(1,stage.clientWidth),h=Math.max(1,stage.clientHeight);
    camera.aspect=w/h;camera.updateProjectionMatrix();
    renderer.setSize(w,h,false);render();
  }
  try{
    renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:"low-power"});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.75));
    renderer.outputColorSpace=T.SRGBColorSpace;
    stage.append(renderer.domElement);
    renderer.domElement.setAttribute("aria-label","Interactive plant model. Drag to orbit, tap a plant part to inspect it.");
    scene=new T.Scene();
    scene.add(new T.HemisphereLight(0xfff8df,0x6a765e,2.2));
    const sun=new T.DirectionalLight(0xfff4ce,2.5);sun.position.set(4,7,5);scene.add(sun);
    root=model(g,true,true);
    scene.add(root);
    root.traverse(o=>{
      if(o instanceof T.InstancedMesh){
        meshes.push(o);visible.add(o.userData.organ as ModelPart);
        const m=o.material as T.MeshStandardMaterial;
        originals.set(m,{emissive:m.emissive.clone(),metalness:m.metalness});
      }
    });
    root.updateMatrixWorld(true);
    const bounds=new T.Box3().setFromObject(root), center=bounds.getCenter(new T.Vector3()), size=bounds.getSize(new T.Vector3());
    const radius=Math.max(size.x,size.y,size.z,0.3);
    camera=new T.PerspectiveCamera(33,1,.02,100);
    camera.position.copy(center).add(new T.Vector3(1.3,.65,2.6).multiplyScalar(radius));
    controls=new OrbitControls(camera,renderer.domElement);
    controls.target.copy(center);controls.minDistance=radius*0.65;controls.maxDistance=radius*6;
    controls.enablePan=true;controls.enableDamping=false;
    controls.addEventListener("change",render);controls.update();
    const ray=new T.Raycaster();
    renderer.domElement.addEventListener("pointerdown",ev=>{pointers.add(ev.pointerId);start=pointers.size===1?{x:ev.clientX,y:ev.clientY}:null;});
    renderer.domElement.addEventListener("pointerup",ev=>{
      const multi=pointers.size>1;pointers.delete(ev.pointerId);
      if(multi||!start||Math.hypot(start.x-ev.clientX,start.y-ev.clientY)>9){start=null;return}
      start=null;const rect=renderer!.domElement.getBoundingClientRect();
      ray.setFromCamera(new T.Vector2((ev.clientX-rect.left)/rect.width*2-1,1-(ev.clientY-rect.top)/rect.height*2),camera!);
      const hit=ray.intersectObjects(meshes,false)[0];
      if(hit)select(hit.object.userData.organ);
    });
    renderer.domElement.addEventListener("pointercancel",ev=>{pointers.delete(ev.pointerId);start=null;});
    observer=new ResizeObserver(resize);observer.observe(stage);resize();
  }catch(err){
    console.warn("Genetics model unavailable",err);
    controls?.dispose();renderer?.dispose();renderer=undefined;controls=undefined;
    stage.replaceChildren();
    const fallback=add("div",stage,"3D preview unavailable on this device. Select a plant part below to inspect its genes.","genetic-fallback");
    fallback.setAttribute("role","status");
  }
  select("flower");
  function close(){
    if(disposed)return;disposed=true;
    observer?.disconnect();controls?.dispose();
    for(const m of originals.keys())m.dispose();
    renderer?.dispose();renderer?.forceContextLoss();
    modal.remove(); if(active===close)active=null;
    restore?.focus();onClose?.();
  }
  active=close;
  modal.querySelector(".genetic-close")!.addEventListener("click",close);
  modal.addEventListener("cancel",ev=>{ev.preventDefault();close();});
  modal.addEventListener("click",ev=>{if(ev.target===modal)close();});
}
