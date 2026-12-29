import {test} from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {founders,templates,cross,forecast,express,propagate,realGenome,realId,validateGenome,type Plant} from "./genetics";
import {model} from "./model";
import {InstancedMesh} from "three";
import rules from "./genes.json";
import {fresh,act,tick,decode,sync,observe,unit,conditions,stage,hasLiveCopy} from "./game";
import {pedigree} from "./lineage";
import {catalogTemplate} from "./photo";
import {WORLD_CATALOG_TAXA} from "./families";
const [sun,pear,berry,lavender,vine,apple]=founders;
function breed(s:ReturnType<typeof fresh>,a:number,b:number,seed=42){
 const f=forecast(s.plants[s.plots[a].id],s.plants[s.plots[b].id]);act(s,"cross",a,"",b,seed);
 const j=s.breedingJobs.at(-1)!;tick(s,f.minutes);return j.id;
}
function signature(p:Plant){
 return model(p.g).children.filter(m=>m instanceof InstancedMesh).map(m=>{assert.ok(m.instanceMatrix.array.every(Number.isFinite));return [Array.from(m.instanceMatrix.array),Array.from(m.instanceColor!.array)]});
}
test("all 225 ordered template pairs including self-crosses produce valid, deterministic, visible genomes",()=>{
 for(const a of templates)for(const b of templates){
  const p=cross(a,b,"child",8);
  assert.ok(validateGenome(p.g));assert.deepEqual(p.parents,[a.id,b.id]);
  assert.deepEqual(p,cross(a,b,"child",8));
  assert.deepEqual(signature(p),signature(JSON.parse(JSON.stringify(p))));
  assert.ok(signature(p).length);
  for(const k of Object.keys(rules.dominance) as (keyof typeof rules.dominance)[]){
   assert.ok(a.g.pairs[k].includes(p.g.pairs[k][0]));assert.ok(b.g.pairs[k].includes(p.g.pairs[k][1]));
   assert.equal(p.g.form[k],express(k,p.g.pairs[k]));
  }
 }
});
test("recessive traits reappear at forecast rates; sibling recombination is varied",()=>{
 const a=cross(sun,apple,"a",3),b=cross(sun,apple,"b",4);
 assert.deepEqual(forecast(a,b).odds.body,{tree:75,herb:25});
 let count=0;const signatures=new Set();
 for(let i=0;i<4000;i++){const c=cross(a,b,"sibling"+i,i);if(c.g.form.body==="herb")count++;signatures.add(JSON.stringify(c.g.pairs)+JSON.stringify(c.g.values))}
 assert.ok(count>900&&count<1100,String(count));assert.ok(signatures.size>3000);
});
test("example crosses exhibit physically inherited body and organ characteristics",()=>{
 const cactus=cross(sun,pear,"cactus",19);assert.equal(cactus.g.form.body,"succulent");assert.equal(cactus.g.organs.flower[0].shape,"ray");assert.equal(cactus.g.organs.leaf[1].shape,"none");assert.equal(cactus.g.organs.flower[0].color,sun.g.colors[1]);
 const tree=cross(berry,apple,"fruit",19);assert.equal(tree.g.form.body,"tree");assert.equal(tree.g.organs.fruit[0].shape,"berry");assert.equal(tree.g.organs.fruit[1].shape,"apple");
 const willow={...templates[9],g:realGenome(9,"Salix babylonica","willow"),id:"willow"};
 const w=cross(willow,lavender,"willow-lav",19);assert.equal(w.g.form.stem,"weeping");assert.equal(w.g.organs.flower[1].shape,"spike");
 for(const child of [cactus,tree,w]){assert.ok(signature(child).length);assert.notDeepEqual(signature(child),signature(sun))}
});
test("genomes are immutable and clones preserve exact appearance and species identity",()=>{
 const p=cross(sun,pear,"a",24);
 assert.ok(Object.isFrozen(p.g)&&Object.isFrozen(p.g.organs.leaf[0]));
 assert.throws(()=>{p.g.values.height=99});
 const c=propagate(p,"clone");assert.equal(c.g,p.g);assert.equal(c.speciesId,p.speciesId);assert.deepEqual(signature(c),signature(p));
});
test("mutation rolls match configured probabilities",()=>{
 for(const [a,b] of [[sun,berry],[sun,pear]]){
  let count=0;const N=16000;
  for(let seed=0;seed<N;seed++)if(cross(a,b,"x",seed).g.mutations.length)count++;
  const rate=forecast(a,b).chance;assert.ok(Math.abs(count/N-rate)<.008,JSON.stringify({count,rate}));
 }
});
test("5000 generations remain bounded with no generation limit and no nested ancestry",()=>{
 let a=cross(sun,apple,"start",3);
 for(let i=0;i<5000;i++){a=cross(a,founders[i%6],"x"+i,i);assert.ok(validateGenome(a.g));assert.ok(JSON.stringify(a.g).length<9000)}
 assert.equal(a.generation,5001);
});
test("breeding jobs charge once, persist offline, do not allow duplicate parent use, and award one seed",()=>{
 const s=fresh(0);const f=forecast(s.plants[s.plots[0].id],s.plants[s.plots[9].id]);
 act(s,"cross",0,"",9,74);const j=s.breedingJobs[0];assert.equal(s.coins,100-f.cost);assert.equal(s.seeds.length,6);assert.equal(s.plants[j.id],undefined);
 const saved=JSON.stringify(s);assert.throws(()=>act(s,"cross",0,"",9,74));assert.equal(JSON.stringify(s),saved);
 assert.throws(()=>act(s,"whole",0));assert.throws(()=>act(s,"harvest",0));
 const copy=decode(saved);sync(copy,(f.minutes-.1)*60000);assert.equal(copy.seeds.length,6);
 sync(copy,(f.minutes+1)*60000);assert.equal(copy.seeds.filter(k=>k===j.id).length,1);assert.equal(copy.breedingJobs.length,0);assert.equal(copy.coins,100-f.cost);
 const p=copy.plants[j.id];assert.ok(!p.discovered);assert.deepEqual(p.parents,j.parents);
 sync(copy,(f.minutes+2)*60000);assert.equal(copy.seeds.filter(k=>k===j.id).length,1);
 act(copy,"plant",1,j.id);assert.throws(()=>act(copy,"plant",4,j.id));assert.throws(()=>act(copy,"name",0,j.id,"Early" as any));
 tick(copy,1440);assert.ok(p.discovered);act(copy,"name",0,j.id,"Golden Branch" as any);assert.equal(p.name,"Golden Branch");
 assert.deepEqual(decode(JSON.stringify(copy)),copy);
});
test("self-cross, hybrid × real, hybrid × hybrid and lineage are supported",()=>{
 const s=fresh(0);let a=breed(s,0,0,1);tick(s,100);let b=breed(s,0,9,2);
 act(s,"plant",1,a);act(s,"plant",4,b);tick(s,1440);
 let child=breed(s,1,4,3);assert.equal(s.plants[child].generation,2);
 act(s,"plant",6,child);tick(s,1440);
 const next=breed(s,6,9,4);assert.equal(s.plants[next].generation,3);
 const levels=pedigree(s,s.plants[next]);assert.ok(levels.length>=3);
 assert.ok(new Set(levels.flat().map(p=>p.id)).size===levels.flat().length);
});
test("bounded pedigree view permits traversing earlier ancestors without exponential duplication",()=>{
 const s=fresh(0);let root=s.plants[s.plots[0].id];for(let i=0;i<10000;i++){
 const id="p"+(++s.seq),p={...root,...cross(root,root,id,i),kind:0};
 s.plants[id]=p;root=p;
 }
 const levels=pedigree(s,root);assert.equal(levels.flat().length,5);assert.equal(root.generation,10000);
});
test("preserve, propagate, sell and recover without losing lineage or trapping player",()=>{
 const s=fresh(0),key=breed(s,0,9);act(s,"plant",1,key);tick(s,1440);
 act(s,"clone",1);const cl=s.seeds.at(-1)!;assert.equal(s.plants[cl].g,s.plants[key].g);assert.throws(()=>act(s,"reseed",0,key));
 act(s,"sellSeed",0,cl);act(s,"whole",1);assert.ok(!hasLiveCopy(s,s.plants[key].speciesId));act(s,"reseed",0,key);
 assert.ok(hasLiveCopy(s,s.plants[key].speciesId));s.coins=0;act(s,"buy",0);assert.ok(s.seeds.length);
});
test("botanical evidence is scoped and unknown species are explicitly marked unknown",()=>{
 const g=realGenome(14,"Unclassified mystery species","one");
 assert.equal(g.botany?.scope,"unknown");assert.deepEqual(g.botany?.known,{});assert.ok(validateGenome(g));
 assert.equal(realGenome(0,"Helianthus annuus","a").botany?.scope,"species");assert.equal(realGenome(5,"Malus domestica","a").botany?.scope,"genus");
});
test("all 350364 catalog names have exact IDs, usable templates, and arbitrary representative crosses",async()=>{
 let primary:string;try{primary=await readFile(new URL("./world/plants.tsv",import.meta.url),"utf8")}catch{return}
 const manual=await readFile(new URL("./world/manual.tsv",import.meta.url),"utf8");
 const all=[...primary.trimEnd().split("\n"),...manual.trimEnd().split("\n")];assert.equal(all.length,WORLD_CATALOG_TAXA);
 const ids=new Set<string>();
 for(let i=0;i<all.length;i++){const [name,family=""]=all[i].split("\t");const kind=catalogTemplate(name,family),key=realId(name);
 assert.ok(!ids.has(key),name);ids.add(key);assert.ok(kind>=0&&kind<templates.length);
 if(process.env.FULL_CATALOG_TEST==="1"||i%97===0){const p={...templates[kind],id:"catalog"+i,speciesId:key,g:realGenome(kind,name,key,{colors:[],family})};assert.ok(validateGenome(cross(p,founders[i%6],"child"+i,i).g))}
 }
 assert.equal(ids.size,WORLD_CATALOG_TAXA);
});
test("demand, quality, rarity and quantity influence bounded price",()=>{
 const s=fresh(),p=s.plants.p1;const hot=unit(s,p,1);tick(s,720);assert.ok(unit(s,p,1)<hot);assert.ok(unit(s,p,.5)<unit(s,p,1));assert.ok(unit(s,p,1.4)<100);
 act(s,"harvest",0);const x=s.batches[0],total=x.n*unit(s,p,x.q);act(s,"sell",0);assert.equal(s.coins,total+100);
});
test("old saves migrate without losing named plants, seeds or parents",()=>{
 const s:any=fresh(0);s.version=2;delete s.breedingJobs;
 for(const p of Object.values(s.plants) as any[]){p.g={...p.g,version:1};delete p.speciesId;delete p.discovered;delete p.breedReadyAt}
 const restored=decode(JSON.stringify(s));assert.equal(restored.version,3);assert.equal(restored.seeds.length,6);assert.equal(restored.plots[0].id,s.plots[0].id);assert.ok(validateGenome(restored.plants.p1.g));
});
test("invalid seed IDs, duplicate inventory, cyclic ancestry and bad jobs are rejected",()=>{
 const s=fresh(0);assert.throws(()=>decode(JSON.stringify({...s,seeds:[...s.seeds,s.seeds[0]]})));
 const x=structuredClone(s);x.plants.p1.parents=["p1",null];assert.throws(()=>decode(JSON.stringify(x)));
 act(s,"cross",0,"",9,9);const y=structuredClone(s);y.breedingJobs.push(y.breedingJobs[0]);assert.throws(()=>decode(JSON.stringify(y)));
});
test("garden starts with 10 beds, free renewable packet and six founders", () => {
  let s = fresh(0);
  assert.equal(s.plots.length, 10);
  assert.equal(s.coins, 100);
  assert.equal(s.unlocked.length, 6);
  s.coins = 0;
  act(s, "buy", 0);
  act(s, "plant", 1, s.seeds.at(-1)!);
  assert.equal(stage(s.plots[1]), 0);
  sync(s, 86400000);
  assert.equal(stage(s.plots[1]), 4);
  act(s, "harvest", 1);
  assert.equal(s.plots[1].id, "");
  assert.throws(() => act(s, "harvest", 1));
});
test("repeat discoveries have a daily seed limit and no coin payout", () => {
  let s = fresh(),
    add = () =>
      observe(s, "Wild mint", "", "Manual", "", 7, [
        "#228833",
        "#dfdaae",
        "#ffacbe",
      ]);
  add();
  add();
  assert.equal(s.seeds.length, 7);
  tick(s, 1440);
  add();
  add();
  assert.equal(s.seeds.length, 8);
  assert.equal(s.points, 10);
  assert.equal(s.coins, 100);
});
test("bee neighbors, climate, decoration, finite harvest and expansion", () => {
  let s = fresh();
  let speed = conditions(s, 0).speed;
  act(s, "decorate", 1, "Bee box");
  assert.ok(conditions(s, 0).speed > speed);
  act(s, "land");
  assert.equal(s.plots.length, 15);
  for (let j = 0; j < 3; j++) {
    act(s, "harvest", 3);
    tick(s, 500);
  }
  assert.equal(s.plots[3].id, "");
});
test("a long absence and frequent updates give the same growth as water runs out", () => {
  let s = fresh(0);
  act(s, "plant", 1, "p12");
  s.plots[1].water = 19;
  let t = structuredClone(s);
  tick(t, 300);
  for (let i = 0; i < 300; i++) tick(s, 1);
  assert.ok(Math.abs(s.plots[1].growth - t.plots[1].growth) < 1e-8);
  assert.ok(Math.abs(s.plots[1].quality - t.plots[1].quality) < 1e-8);
});
test("observation silhouette affects form, survives export, and only creates a seed after confirmation", () => {
  let s = fresh();
  observe(
    s,
    "Serapias neglecta",
    "",
    "PlantCLEF",
    "Orchidaceae",
    10,
    ["#568541", "#aa1155", "#db3b21"],
    { aspect: 2, coverage: 0.4, colorShare: 0.16 },
  );
  let p = s.plants[s.records[0].line];
  assert.equal(p.g.colors[0], "#568541");
  assert.ok(p.g.values.height > 1.3);
  assert.equal(decode(JSON.stringify(s)).records.length, 1);
});
import {MAX_PLOTS,landCost} from "./game"
test("land purchase presets, custom amounts, and old five-plot price are supported",()=>{
  const s=fresh(0);s.coins=1e9;
  assert.equal(landCost(10,5),60);
  assert.equal(landCost(10,1),12);
  for(const qty of [1,5,10,100,37]){
    const prior=s.plots.length,coins=s.coins,price=landCost(prior,qty);
    act(s,"land",0,String(qty));
    assert.equal(s.plots.length,prior+qty);
    assert.equal(s.coins,coins-price);
    assert.ok(s.plots.slice(prior).every(p=>!p.id&&p.water===100));
  }
  assert.equal(decode(JSON.stringify(s)).plots.length,163);
})
test("land purchase validates bounds and funds atomically; bulk pricing cannot be exploited",()=>{
  const s=fresh(0);
  const old=JSON.stringify(s);
  for(const invalid of ["0","-1","3.5","1e2","NaN","1000","1001","Infinity"])
    assert.throws(()=>act(s,"land",0,invalid));
  assert.throws(()=>act(s,"land",0,"100"));
  assert.equal(JSON.stringify(s),old);
  assert.equal(landCost(10,100),Array.from({length:100},(_,i)=>landCost(10+i,1)).reduce((a,b)=>a+b,0));
  s.coins=1e9;assert.equal(MAX_PLOTS-s.plots.length,999);act(s,"land",0,String(MAX_PLOTS-s.plots.length));
  const atLimit=JSON.stringify(s);
  assert.throws(()=>act(s,"land",0,"1"));assert.equal(JSON.stringify(s),atLimit);
  assert.equal(decode(atLimit).plots.length,MAX_PLOTS);
})

import {assess,TaxonomyTracker,lineageFor,sceneDifference,speciesIdentity} from "./scanner-confidence"
const prediction=(primary="Helianthus annuus",family="Asteraceae",top=.43,rival=.34)=>({provider:"BioCLIP 2 · Worldwide",metric:"cosine",results:[{species:primary,family,common:"Sunflower",score:top},{species:"Helianthus tuberosus",family:"Asteraceae",score:rival},{species:"Bellis perennis",family:"Asteraceae",score:rival-.01}]})
test("taxonomy meter gets actual family backbone ranks and waits for multiple real predictions",()=>{
 const tracker=new TaxonomyTracker()
 assert.deepEqual(lineageFor(prediction().results[0]),["Plantae","Tracheophyta","Magnoliopsida","Asterales","Asteraceae","Helianthus","Helianthus annuus"])
 assert.equal(tracker.push(prediction()).canCapture,false)
 assert.equal(tracker.push(prediction()).canCapture,false)
 const stable=tracker.push(prediction())
 assert.equal(stable.canCapture,true);assert.equal(stable.deepest,6);assert.equal(stable.labels.length,7)
 tracker.reset()
 assert.equal(tracker.push(prediction()).canCapture,false)
})
test("ambiguous near-identical species preserve broad classification without awarding a seed",()=>{
 const t=new TaxonomyTracker()
 let result=prediction("Helianthus annuus","Asteraceae",.40,.397)
 for(let i=0;i<4;i++)t.push(result)
 const stable=t.push(result)
 assert.equal(stable.canCapture,false);assert.equal(stable.labels[6],null);assert.equal(stable.labels[4],"Asteraceae")
 assert.equal(assess({...result,provider:"Mock · sample only"}).match,null)
 assert.equal(assess(prediction("Helianthus annuus","Asteraceae",.17,.15)).match,null)
 assert.equal(assess({...result,results:[result.results[0]]}).match,null)
 assert.equal(speciesIdentity("Helianthus sp."),null);assert.equal(speciesIdentity("Helianthus"),null)
})
test("subject changes, conflicting current results and low confidence clear capture eligibility",()=>{
 const t=new TaxonomyTracker()
 for(let i=0;i<3;i++)t.push(prediction())
 assert.equal(t.push(prediction()).canCapture,true)
 const changed=prediction("Quercus alba","Fagaceae",.44,.30)
 assert.equal(t.push(changed).canCapture,false)
 assert.equal(t.push(changed).canCapture,false)
 assert.equal(t.push(changed).canCapture,true)
 assert.equal(t.push(prediction("Quercus alba","Fagaceae",.13,.10)).canCapture,false)
 assert.equal(sceneDifference(new Uint8Array([0,0,0]),new Uint8Array([255,255,255])),1)
})
test("real catalog family map contains all known families and missing ranks remain unfilled",async()=>{
 const {readFile}=await import("node:fs/promises")
 const rows=(await readFile(new URL("./world/manual.tsv",import.meta.url),"utf8")).trimEnd().split("\n")
 for(const row of rows){const [species,family=""]=row.split("\t");if(!family)continue;assert.equal(lineageFor({species,family,score:.9})[0],"Plantae",family)}
 assert.equal(lineageFor({species:"Unknownus example",family:"Unmappedfamily",score:.99})[0],null)
})

test("offline autosave resumes from a single saved clock: costs, rewards, and reserved ID are atomic",()=>{
 const original=fresh(100000);
 const parentA=original.plots[0].id,parentB=original.plots[9].id;
 act(original,"cross",0,"",9);
 const job=original.breedingJobs[0],coins=original.coins,baseSeeds=original.seeds.length,baseCount=original.counts[1];
 const saved=JSON.stringify(original);
 const returnAt=original.stamp+Math.ceil((job.readyAt-original.time+2)*60000);
 // A close before committing elapsed growth recomputes the exact same seed,
 // never appends the completion to a separately persisted inventory.
 const a=decode(saved),b=decode(saved);
 sync(a,returnAt);sync(b,returnAt);
 assert.deepEqual(a,b);
 assert.equal(a.plants[job.id].parents[0],parentA);
 assert.equal(a.plants[job.id].parents[1],parentB);
 assert.equal(a.coins,coins);assert.equal(a.seeds.length,baseSeeds+1);
 assert.equal(a.counts[1],baseCount+1);assert.equal(a.breedingJobs.length,0);
 const durablyRestored=decode(JSON.stringify(a));sync(durablyRestored,returnAt);sync(durablyRestored,returnAt-60000);
 assert.deepEqual(durablyRestored,a);
 sync(durablyRestored,returnAt+60000);
 assert.equal(durablyRestored.seeds.filter(v=>v===job.id).length,1);
 assert.equal(durablyRestored.counts[1],baseCount+1);
});
test("offline plant growth survives repeated reloads and grants hybrid discovery once",()=>{
 const s=fresh(100000);
 act(s,"cross",0,"",9);
 const job=s.breedingJobs[0];
 sync(s,s.stamp+60*60000);
 const free=s.plots.findIndex(p=>!p.id);
 act(s,"plant",free,job.id);
 const checkpoint=JSON.stringify(s),future=s.stamp+24*60*60000;
 let a=decode(checkpoint);sync(a,future);
 assert.ok(a.plots[free].growth>=.78);
 assert.ok(a.plants[job.id].discovered);
 const points=a.points;
 a=decode(JSON.stringify(a));sync(a,future);sync(a,future+10*60000);
 assert.equal(a.points,points);assert.ok(!a.seeds.includes(job.id));
 assert.equal(a.plots[free].id,job.id);
});
test("clock rollback cannot replay elapsed time or rewind saved timestamps",()=>{
 const s=fresh(100000);sync(s,160000);const time=s.time;
 sync(s,110000);sync(s,160000);
 assert.equal(s.stamp,160000);assert.equal(s.time,time);
 sync(s,220000);assert.equal(s.time,time+1);
 assert.throws(()=>sync(s,NaN));
});

test("fog uses identical one-cell clouds, including partial rows and distant chunks",async()=>{
 const T=await import("three");
 const {tiledFog,FOG_TILE_WIDTH,FOG_TILE_DEPTH,isOwnedFogCell}=await import("./fog-tiles");
 const root=new T.Group(),cols=5,rows=3,count=12,W=cols*FOG_TILE_WIDTH/2,D=rows*FOG_TILE_DEPTH/2;
 const fog=tiledFog(root,W,D,rows,cols,count,110);
 const view=new T.OrthographicCamera(-20,20,12,-12,.1,500);
 const checks=()=>{
  const all=new Set<string>(),m=new T.Matrix4(),v=new T.Vector3(),q=new T.Quaternion(),scale=new T.Vector3();
  let coverageChecked=false;
  root.traverse(mesh=>{
   if(!(mesh instanceof T.InstancedMesh))return;
   mesh.geometry.computeBoundingBox();
   const size=mesh.geometry.boundingBox!.getSize(new T.Vector3());
   assert.ok(Math.abs(size.x-FOG_TILE_WIDTH)<1e-6);
   assert.ok(Math.abs(size.z-FOG_TILE_DEPTH)<1e-6);
   // Test the full top footprint, not merely the geometry bounding box:
   // even near all four corners there must be an opaque upward surface.
   if(!coverageChecked){
    const tile=new T.Mesh(mesh.geometry,new T.MeshBasicMaterial());
    const ray=new T.Raycaster();
    for(let a=0;a<=10;a++)for(let b=0;b<=10;b++){
     const x=((a/10)-.5)*FOG_TILE_WIDTH*.999,z=((b/10)-.5)*FOG_TILE_DEPTH*.999;
     ray.set(new T.Vector3(x,2,z),new T.Vector3(0,-1,0));
     assert.ok(ray.intersectObject(tile).length>0,`uncovered cloud tile at ${x},${z}`);
    }
    tile.material.dispose();coverageChecked=true;
   }
   for(let i=0;i<mesh.count;i++){
    mesh.getMatrixAt(i,m);m.decompose(v,q,scale);
    assert.deepEqual(scale.toArray(),[1,1,1]);
    const col=Math.round((v.x+W)/FOG_TILE_WIDTH-.5),row=Math.round((v.z+D)/FOG_TILE_DEPTH-.5),key=row+":"+col;
    assert.ok(Math.abs(v.x-((col+.5)*FOG_TILE_WIDTH-W))<1e-5);
    assert.ok(Math.abs(v.z-((row+.5)*FOG_TILE_DEPTH-D))<1e-5);
    assert.ok(!isOwnedFogCell(row,col,rows,cols,count));
    assert.ok(!all.has(key));all.add(key);
   }
  });
  return all;
 };
 view.position.set(0,49,61);view.lookAt(0,0,0);view.updateProjectionMatrix();fog.update(view,-1.02);
 let all=checks();assert.ok(all.size>10);assert.ok(all.has("2:2")&&all.has("2:3")&&all.has("2:4"));
 view.position.set(70,49,61);view.lookAt(70,0,0);view.updateProjectionMatrix();fog.update(view,-1.02);
 all=checks();assert.ok(all.size>10);assert.ok([...all].some(k=>Number(k.split(":")[1])>20));
});
