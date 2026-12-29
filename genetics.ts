import rules from "./genes.json";
import rows from "./species.json";
import {canonicalTaxon,taxonHash} from "./families";
export type Locus = keyof typeof rules.dominance;
type Stat = keyof typeof rules.bounds;
type Pair = [string,string];
export type Form = Record<Locus,string>;
export type ParentTraits = Form & {colors:string[]};
export type Organ = {shape:string;color:string;size:number;pattern:string;count:number;texture:string;arrangement:string};
export type Organs = Record<"leaf"|"flower"|"fruit",[Organ,Organ]>;
export type Botany = {source:string|null; scope:"species"|"genus"|"unknown"; known:Partial<Record<Locus|"flowerColor"|"leafColor"|"fruitColor"|"petalCount",string|number>>};
export type Genome = {
 id:string; seed:number; version:2; pairs:Record<Locus,Pair>; form:Form; colors:string[];
 values:Record<Stat,number>; organs:Organs; effects:string[]; mutations:string[]; rarity:"common"|"uncommon"|"rare";
 /** Only directly inherited modules; no recursive copies of ancestor genomes. */
 parentTraits?:[ParentTraits,ParentTraits];
 botany:Botany|null;
};
export type Plant = {
 kind?:number; taxon?:string; speciesId:string; id:string; name:string;
 parents:[string|null,string|null];generation:number; g:Genome;
 origin:"starter"|"cross"|"clone"|"stable"; discovered:boolean;
 breedReadyAt:number; legacy?:boolean;
};
export const loci=Object.keys(rules.dominance) as Locus[];
export const stats=Object.keys(rules.bounds) as Stat[];
const map=<K extends string,V>(keys:readonly K[],f:(k:K)=>V)=>Object.fromEntries(keys.map(k=>[k,f(k)])) as Record<K,V>;
const clamp=(k:Stat,n:number)=>Math.min(rules.bounds[k][1],Math.max(rules.bounds[k][0],n));
export function random(seed:number){return ()=>{seed=(seed+0x6d2b79f5)|0;let x=Math.imul(seed^(seed>>>15),1|seed);x^=x+Math.imul(x^(x>>>7),61|x);return ((x^(x>>>14))>>>0)/4294967296}}
export function express(k:Locus,[a,b]:Pair){const d=rules.dominance[k];return d.indexOf(a)<=d.indexOf(b)?a:b}
export function freeze<T>(x:T):T{if(x&&typeof x==="object"&&!Object.isFrozen(x)){Object.values(x).forEach(freeze);Object.freeze(x)}return x}
const baseLoci=["body","leaf","petal","fruit","pattern"] as const;
const oldStats=["height","thickness","branching","leafSize","flowerSize","yield","speed","durability","value"] as const;
const unknown=():Botany=>({source:null,scope:"unknown",known:{}});
function botanical(name:string):Botany{
 const n=canonicalTaxon(name);
 const entry=(slug:string,scope:Botany["scope"],known:Botany["known"]):Botany=>({source:"https://plants.ces.ncsu.edu/plants/"+slug+"/",scope,known});
 if(n==="helianthus annuus"||n==="sunflower")return entry("helianthus-annuus","species",{body:"herb",stem:"upright",leaf:"oval",arrangement:"alternate",petal:"ray",flowerColor:"#ffb51e",leafColor:"#589638"});
 if(n.startsWith("helianthus "))return entry("helianthus","genus",{petal:"ray"});
 if(n==="prickly pear"||n.startsWith("opuntia "))return entry("opuntia","genus",{body:"succulent",stem:"segmented",leaf:"none",petal:"round",fruit:"pear"});
 if(n==="strawberry"||n==="fragaria virginiana")return entry("fragaria-virginiana","species",{body:"herb",leaf:"lobed",petal:"round",petalCount:5,arrangement:"alternate",fruit:"berry",texture:"dotted",flowerColor:"#fffdf0",fruitColor:"#f52b40"});
 if(n==="lavender"||n==="lavandula angustifolia")return entry("lavandula-angustifolia","species",{body:"shrub",leaf:"blade",petal:"spike",leafColor:"#659980"});
 if(n==="apple"||n.startsWith("malus "))return entry("malus","genus",{body:"tree",stem:"woody",petal:"round",fruit:"apple"});
 if(n==="salix babylonica")return entry("salix-babylonica","species",{body:"tree",stem:"weeping",leaf:"blade"});
 return unknown();
}
function organ(f:Form,v:Genome["values"],colors:string[],key:keyof Organs):Organ{
 const i=key==="leaf"?0:key==="flower"?1:2;
 return {shape:key==="leaf"?f.leaf:key==="flower"?f.petal:f.fruit,color:colors[i],size:key==="leaf"?v.leafSize:key==="flower"?v.flowerSize:v.fruitSize,pattern:f.pattern,count:v.petalCount,texture:f.texture,arrangement:f.arrangement};
}
function makeOrgans(f:Form,v:Genome["values"],colors:string[]):Organs{return map(["leaf","flower","fruit"] as const,k=>[organ(f,v,colors,k),organ(f,v,colors,k)] as [Organ,Organ])}
function morphology(i:number,name:string,family=""){
 const row=rows[i], form=map(baseLoci,k=>String(row[1+baseLoci.indexOf(k)])) as Form;
 if(i===13){form.body="fern";form.leaf="frond";form.petal="none"}
 // Family is an available catalog clue, not a species-level morphology claim.
 if(/^(Poaceae|Cyperaceae|Juncaceae)$/.test(family)){form.body="grass";form.leaf="blade";form.petal="spike";form.fruit="none"}
 if(/^(Pinaceae|Cupressaceae|Taxaceae|Araucariaceae)$/.test(family)){form.body="tree";form.leaf="needle";form.petal="none";form.fruit="none"}
 if(/^(Cactaceae)$/.test(family)&&!/^opuntia /i.test(name)){form.body="succulent";form.leaf="none"}
 if(/^salix babylonica$/i.test(name))form.petal="none";
 form.stem=form.body==="tree"?"woody":form.body==="vine"?"twining":form.body==="succulent"?"segmented":form.body==="fern"?"rosette":"upright";
 form.arrangement=form.body==="fern"?"basal":"alternate";
 form.texture=form.fruit==="berry"?"dotted":"smooth";
 const values={...map([...oldStats],k=>Number(row[9+oldStats.indexOf(k)])),petalCount:form.petal==="ray"?18:6,fruitSize:1,growthMinutes:Number(row[21]),regrowth:row[22]==="single"?0:row[22]==="multiple"?.5:1};
 const botany=botanical(name);
 const colors=row.slice(6,9).map(String);
 for(const k of loci)if(typeof botany.known[k]==="string")form[k]=String(botany.known[k]);
 if(typeof botany.known.petalCount==="number")values.petalCount=botany.known.petalCount;
 for(const [index,k] of (["leafColor","flowerColor","fruitColor"] as const).entries())if(typeof botany.known[k]==="string")colors[index]=String(botany.known[k]);
 return {form,values,colors,botany};
}
const starterTaxa=["Helianthus annuus","Opuntia","Fragaria virginiana","Lavandula angustifolia","Vitis","Malus","Bellis","Mentha","Nymphaea"];
export const realId=(name:string)=>"real:"+canonicalTaxon(name);
export function realGenome(kind:number,name:string,uid:string,observed?:{colors:string[];family?:string;shape?:{aspect:number;coverage:number;colorShare:number}}):Genome{
 const {form,values,colors,botany}=morphology(kind,name,observed?.family);
 if(observed){
  // The scan's palette and silhouette are rendering hints, not measured botanical facts.
  const shape=observed.shape;
  if(shape){values.height=clamp("height",values.height*(.75+.25*Math.min(shape.aspect,2)));values.leafSize=clamp("leafSize",values.leafSize*(.8+.45*shape.coverage));values.flowerSize=clamp("flowerSize",values.flowerSize*(.85+.55*shape.colorShare));values.thickness=clamp("thickness",values.thickness*(.9+.21*shape.coverage))}
  observed.colors.forEach((c,i)=>{if(i<3&&/^#[0-9a-f]{6}$/i.test(c)&&!botany.known[(["leafColor","flowerColor","fruitColor"] as const)[i]])colors[i]=c});
 }
 return freeze({version:2,id:"g:"+uid,seed:taxonHash(canonicalTaxon(name)+"|"+uid),pairs:map(loci,k=>[form[k],form[k]] as Pair),form,colors,values,organs:makeOrgans(form,values,colors),effects:[],mutations:[],rarity:"common",botany});
}
export const templates:Plant[]=rows.map((row,i)=>({kind:i,id:"template:"+i,name:String(row[0]),speciesId:realId(starterTaxa[i]??String(row[0])),parents:[null,null],generation:0,origin:"starter",discovered:true,breedReadyAt:0,g:realGenome(i,String(row[0]),"template:"+i)}));
export const founders=templates.slice(0,6);
export function forecast(a:Plant,b:Plant){
 const far=a.g.form.body!==b.g.form.body;
 return {cost:far?8:4,minutes:far?8:4,cooldown:far?12:6,chance:far?rules.far:rules.near,
  odds:map(loci,k=>{const result:Record<string,number>={};for(const x of a.g.pairs[k])for(const y of b.g.pairs[k]){const z=express(k,[x,y]);result[z]=(result[z]||0)+25}return result}),
  ranges:map(stats,k=>[Math.min(a.g.values[k],b.g.values[k]),Math.max(a.g.values[k],b.g.values[k])] as [number,number])};
}
function mix(a:string,b:string,t:number){return "#"+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*t+parseInt(b.slice(i,i+2),16)*(1-t)).toString(16).padStart(2,"0")).join("")}
export function cross(a:Plant,b:Plant,id:string,seed:number):Plant{
 const r=random(seed),pick=<T>(x:readonly T[])=>x[Math.floor(r()*x.length)];
 const pairs=map(loci,k=>[pick(a.g.pairs[k]),pick(b.g.pairs[k])] as Pair);
 const form=map(loci,k=>express(k,pairs[k]));
 // Encode the gametes as renderable organ modules as well as diploid shape loci.
 // Each module is reconstructed from a parent's *visible* organs and transmitted allele;
 // primary/recessive features both remain visible (dominance controls the principal form).
 const parents=[a,b] as const;
 const mutations:string[]=[];
 const values=map(stats,k=>{
  const x=a.g.values[k],y=b.g.values[k],q=.2+.6*r();
  // Small bounded symmetric drift supplies sibling variation even in self-crosses.
  const variation=r()<rules.drift?(r()-.5)*.1*(rules.bounds[k][1]-rules.bounds[k][0]):0;
  return clamp(k,x*q+y*(1-q)+variation);
 });
 values.petalCount=Math.round(values.petalCount);values.branching=Math.round(values.branching);values.yield=Math.round(values.yield);
 const colors=a.g.colors.map((c,i)=>mix(c,b.g.colors[i],.25+r()*.5));
 const organs=map(["leaf","flower","fruit"] as const,k=>{
  const locus=k==="leaf"?"leaf":k==="flower"?"petal":"fruit";
  return parents.map((p,i)=>{
   const expressed=p.g.organs[k];
   const allele=pairs[locus][i];
   // Prefer a matching expressed organ. Preserve additional visible modules
   // as a combined trait instead of replacing a non-flowering parent by a random flower.
   const o=pick(expressed.filter(m=>m.shape===allele).length?expressed.filter(m=>m.shape===allele):expressed);
   return {...o,shape:allele,size:Math.max(.4,Math.min(1.6,(o.size*.68+values[k==="leaf"?"leafSize":k==="flower"?"flowerSize":"fruitSize"]*.32)*(.93+r()*.14))),count:Math.max(4,Math.min(24,Math.round(o.count+(r()<.25?(r()<.5?-1:1):0))))};
  }) as [Organ,Organ];
 });
 // A structural parent always supplies the main silhouette; the other supplies
 // at least an accessory organ or its branching/stem silhouette. No forced crest.
 const effects=[...new Set([...a.g.effects,...b.g.effects])].filter(()=>r()<.5).slice(0,2);
 if(r()<forecast(a,b).chance){
  const mutation=pick(rules.effects);
  mutations.push(mutation);
  if(!effects.includes(mutation)){if(effects.length===2)effects.pop();effects.push(mutation)}
 }
 const generation=Math.max(a.generation,b.generation)+1;
 const novelty=loci.filter(k=>a.g.form[k]!==b.g.form[k]).length;
 const rarity=effects.length?"rare":novelty>=3?"uncommon":"common";
 const g:Genome=freeze({version:2,id:"g:"+id,seed:seed>>>0,pairs,form,colors,values,organs,effects,mutations,rarity,botany:null,parentTraits:parents.map(p=>({...p.g.form,colors:[...p.g.colors]})) as [ParentTraits,ParentTraits]});
 return {id,name:"Unnamed hybrid",speciesId:"hybrid:"+id,origin:"cross",generation,parents:[a.id,b.id],g,discovered:false,breedReadyAt:0};
}
export function propagate(a:Plant,id:string,_stable=false):Plant{
 return {...a,id,parents:[a.id,null],origin:"clone",breedReadyAt:0};
}
/** Convert a v1 save exactly once. Preserve lineage, IDs, old form and palette;
 * old decorative crests are retired, and no old hybrid is lost. */
export function migrateGenome(old:any,kind:number,name:string,uid:string,isReal:boolean):Genome{
 if(old.version===2)return freeze(old);
 const base=realGenome(kind,name,uid);
 const form={...base.form,...old.form};
 const pairs=map(loci,k=>Array.isArray(old.pairs?.[k])&&old.pairs[k].length===2?old.pairs[k] as Pair:[form[k],form[k]] as Pair);
 for(const k of loci){if(!rules.dominance[k].includes(form[k]))form[k]=base.form[k];if(!pairs[k].every(x=>rules.dominance[k].includes(x)))pairs[k]=[form[k],form[k]]}
 const values=map(stats,k=>clamp(k,Number.isFinite(old.values?.[k])?old.values[k]:base.values[k]));
 const colors=old.colors;
 const organs=makeOrgans(form,values,colors);
 if(old.parentTraits?.length===2)for(const [i,p] of old.parentTraits.entries())for(const k of ["leaf","flower","fruit"] as const){
  const inherited={...form,...p};organs[k][i]=organ(inherited,values,p.colors,k);
 }
 return freeze({version:2,id:old.id,seed:old.seed>>>0,pairs,form,colors,values,organs,effects:(old.effects||[]).filter((x:string)=>rules.effects.includes(x)).slice(0,2),mutations:[],rarity:old.effects?.length?"rare":isReal?"common":"uncommon",botany:isReal?base.botany:null});
}
export function validateGenome(g:Genome){
 if(!g||g.version!==2||!["common","uncommon","rare"].includes(g.rarity)||!Number.isInteger(g.seed)||g.seed<0||g.seed>0xffffffff||typeof g.id!=="string"||!Array.isArray(g.colors)||g.colors.length!==3||!g.colors.every(validColor)||!Array.isArray(g.effects)||g.effects.length>2||!g.effects.every(e=>rules.effects.includes(e))||!Array.isArray(g.mutations)||!g.mutations.every(e=>rules.effects.includes(e)))return false;
 for(const k of loci)if(!rules.dominance[k].includes(g.form?.[k])||!Array.isArray(g.pairs?.[k])||g.pairs[k].length!==2||!g.pairs[k].every(x=>rules.dominance[k].includes(x)))return false;
 for(const k of stats)if(!Number.isFinite(g.values?.[k])||g.values[k]<rules.bounds[k][0]||g.values[k]>rules.bounds[k][1])return false;
 for(const k of ["leaf","flower","fruit"] as const){
  const l=k==="flower"?"petal":k;
  if(!Array.isArray(g.organs?.[k])||g.organs[k].length!==2||!g.organs[k].every(o=>o&&rules.dominance[l].includes(o.shape)&&validColor(o.color)&&Number.isFinite(o.size)&&o.size>=.4&&o.size<=1.6&&Number.isFinite(o.count)&&o.count>=4&&o.count<=24&&rules.dominance.pattern.includes(o.pattern)&&rules.dominance.texture.includes(o.texture)&&rules.dominance.arrangement.includes(o.arrangement)))return false;
 }
 if(g.parentTraits&&(!Array.isArray(g.parentTraits)||g.parentTraits.length!==2||!g.parentTraits.every(p=>p&&Array.isArray(p.colors)&&p.colors.length===3&&p.colors.every(validColor)&&loci.every(k=>rules.dominance[k].includes(p[k])))))return false;
 if(g.botany!==null&&(!g.botany||!["species","genus","unknown"].includes(g.botany.scope)||!g.botany.known||!(g.botany.source===null||typeof g.botany.source==="string"&&g.botany.source.startsWith("https://plants.ces.ncsu.edu/plants/"))))return false;
 return true;
}
function validColor(v:unknown){return typeof v==="string"&&/^#[0-9a-f]{6}$/i.test(v)}
