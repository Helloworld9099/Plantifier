import { test } from "node:test";
import assert from "node:assert/strict";
import {
  founders,
  cross,
  forecast,
  propagate,
  spend,
  type Plant,
} from "./genetics";
import { model } from "./model";
import { InstancedMesh } from "three";
import rules from "./genes.json";
const [sun, pear, berry, lavender, vine, apple] = founders;
const first = cross(sun, apple, "one", 3),
  second = cross(sun, apple, "two", 4);
test("recessive tree returns in sibling crosses at predicted rate", () => {
  assert.equal(first.g.form.body, "herb");
  assert.deepEqual(forecast(first, second).odds.body, { herb: 75, tree: 25 });
  let count = 0;
  for (let i = 0; i < 4000; i++)
    if (cross(first, second, String(i), i).g.form.body === "tree") count++;
  assert.ok(count > 900 && count < 1100, String(count));
});
test("same inputs reproduce a genome without changing parents", () => {
  let copy = structuredClone(first);
  assert.deepEqual(cross(sun, apple, "one", 3), first);
  cross(first, second, "new", 5);
  assert.deepEqual(first, copy);
  assert.throws(() => cross(first, first, "bad", 0));
});
test("all 15 pairs and founders have reproducible geometry after JSON round trip", () => {
  function signature(p: Plant) {
    return model(p.g).children.map((m) => {
      assert.ok(m instanceof InstancedMesh);
      assert.ok(m.instanceMatrix.array.every(Number.isFinite));
      return [m.instanceMatrix.array, m.instanceColor?.array];
    });
  }
  for (let [i, a] of founders.entries())
    for (let b of founders.slice(i)) {
      let p = a === b ? a : cross(a, b, "child", 8);
      assert.deepEqual(signature(p), signature(JSON.parse(JSON.stringify(p))));
    }
});
test("stat and effect limits over 2000 generations", () => {
  let a = first;
  for (let i = 0; i < 2000; i++) {
    a = cross(a, founders[i % 6], "x" + i, i, rules.effects[i % 4]);
    assert.ok(a.g.effects.length <= 2);
    assert.ok(a.g.effects.includes(rules.effects[i % 4]));
    for (let [k, v] of Object.entries(a.g.values)) {
      let [lo, hi] = rules.bounds[k as keyof typeof rules.bounds];
      assert.ok(v >= lo && v <= hi);
    }
  }
  assert.equal(a.generation, 2001);
});
test("clones preserve and stable lines fix alleles", () => {
  assert.equal(propagate(first, "clone", false).g, first.g);
  assert.deepEqual(propagate(first, "stable", true).g.pairs.body, [
    "herb",
    "herb",
  ]);
});
test("distant crosses cost more, spend atomically and respect cooldowns", () => {
  assert.ok(forecast(sun, pear).cost > forecast(sun, berry).cost);
  let a = { ready: 0, pollen: 4 },
    b = { ready: 0, pollen: 2 };
  spend([a, b], 2, 0);
  assert.equal(b.ready, 60000);
  assert.throws(() => spend([a], 1, 5000));
  assert.throws(() => spend([a, b], 1, 61000));
  assert.equal(a.pollen, 2);
});
import {
  fresh,
  act,
  tick,
  decode,
  sync,
  observe,
  unit,
  conditions,
  stage,
} from "./game";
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
test("versioned save preserves a crossed seed, rejects bad schema and duplicate spending", () => {
  let s = fresh(0);
  let uid = act(s, "cross", 0, "", 9, 74);
  assert.throws(() => act(s, "cross", 0, "", 9, 74));
  let copy = decode(JSON.stringify(s));
  assert.deepEqual(copy, s);
  act(copy, "plant", 4, uid);
  assert.throws(() => act(copy, "plant", 6, uid));
  assert.throws(() => decode(JSON.stringify({ ...s, version: 3 })));
  tick(s, 11);
  assert.ok(act(s, "cross", 0, "", 9, 75));
});
test("demand, quality, rarity and quantity are separate", () => {
  let s = fresh(),
    p = s.plants.p1;
  let hot = unit(s, p, 1);
  tick(s, 720);
  assert.ok(unit(s, p, 1) < hot);
  assert.ok(unit(s, p, 0.5) < unit(s, p, 1));
  p.g.effects = ["crystal", "glow"];
  assert.ok(unit(s, p, 1) > unit(s, p, 0.9));
  act(s, "harvest", 0);
  let x = s.batches[0],
    total = x.n * unit(s, p, x.q);
  act(s, "sell", 0);
  assert.equal(s.coins, total + 100);
  assert.throws(() => act(s, "sell", 0));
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
import {templates} from './genetics'
import {pedigree,paths} from './lineage'
test('all 225 ordered template pairs grow and breed through G4, then stabilize and reproduce',()=>{
 for(let i=0;i<templates.length;i++)for(let j=0;j<templates.length;j++){
 let s=fresh(0)
 for(let [k,idx] of [i,j].entries()){
 observe(s,'Trial '+k,'','manual','',idx,templates[idx].g.colors)
 act(s,'plant',[1,4][k],s.seeds.at(-1)!)
 }
 tick(s,1440)
 let a=1,b=4
 let u=s.plants[s.plots[a].id],v=s.plants[s.plots[b].id]
 for(let route of paths(u,v))assert.deepEqual(route.map(x=>x.generation),[1,2,3,4])
 for(let gen=1;gen<=4;gen++){
 let uid=act(s,'cross',a,'',b,gen+100*i+17*j),child=s.plants[uid]
 assert.equal(child.generation,gen);assert.equal(child.g.crest?.rank,gen)
 assert.deepEqual(child.parents,[s.plots[a].id,s.plots[b].id])
 assert.ok(!child.name.startsWith('Hybrid '))
 assert.ok(model(child.g).children.length)
 let next=s.plots.findIndex(x=>!x.id);if(next<0){act(s,'whole',0);next=0}
 act(s,'plant',next,uid);tick(s,1440);assert.equal(stage(s.plots[next]),4);a=next
 }
 let last=s.plants[s.plots[a].id];assert.equal(pedigree(s,last).length,5)
 let fix=act(s,'stable',a);act(s,'reseed',0,fix);assert.equal(s.plants[s.seeds.at(-1)!].generation,4)
 let restored=decode(JSON.stringify(s));assert.deepEqual(restored.plants[last.id],last)
 }
})
test('complete sibling pedigree with sixteen founder positions survives a reload',()=>{
 let s=fresh(0)
 let a=0,b=9
 for(let gen=1;gen<=4;gen++){
 let x=act(s,'cross',a,'',b,33+gen);tick(s,30)
 let y=act(s,'cross',a,'',b,77+gen);tick(s,30)
 act(s,'whole',a);act(s,'whole',b)
 act(s,'plant',a,x);act(s,'plant',b,y);tick(s,1440)
 }
 let copy=decode(JSON.stringify(s))
 assert.deepEqual(pedigree(copy,copy.plants[copy.plots[0].id]).map(x=>x.length),[1,2,4,8,16])
})
import {cultivar} from './families'
test('480 distinct collectible names reachable by crossing either way',()=>{
 const names=new Set<string>()
 for(const [i,a] of templates.entries())for(const [j,b] of templates.entries()){
 let p={...a,id:'other'}
 for(let n=1;n<=4;n++){
 p=cross(b,p,'x'+n,123+n)
 assert.equal(p.name,cultivar(i,j,n).name)
 names.add(p.name)
 }
 }
 assert.equal(names.size,480)
})

import {catalogTemplate} from './photo'
import {canonicalTaxon, WORLD_CATALOG_TAXA, WORLD_F1_PAIRS} from './families'
test('worldwide G1 pairs have exact species identities even with identical geometry templates',()=>{
 const s=fresh(0)
 const taxa=['Solanum pilcomayense','Solanum piluliferum','Solanum pimpinellifolium']
 for(const name of taxa) observe(s,name,'','Catalog','Solanaceae',0,[])
 const [a,b,c]=s.records.map(x=>s.plants[x.line])
 const ab=cross(a,b,'first',10), ac=cross(a,c,'second',10), ba=cross(b,a,'reversed',10)
 assert.equal(ab.generation,1)
 assert.deepEqual(ab.g.speciesPair,[canonicalTaxon(a.name),canonicalTaxon(b.name)])
 assert.deepEqual(ab.g.speciesPair,ba.g.speciesPair)
 assert.equal(ab.name,ba.name)
 assert.notEqual(ab.name,ac.name)
 assert.ok(model(ab.g).children.length)
 assert.deepEqual(propagate(ab,'stable',true).g.speciesPair,ab.g.speciesPair)
 assert.ok(cross(a,{...a,id:'sameSpecies'},'self',10).g.speciesPair)
 assert.equal(catalogTemplate('Unclassified species','Unknownaceae'),catalogTemplate('Unclassified species','Unknownaceae'))
 assert.equal(WORLD_F1_PAIRS,WORLD_CATALOG_TAXA*(WORLD_CATALOG_TAXA+1)/2)
})
test('actual discovered species grow, cross through the game actions, and preserve G1 identity after save',()=>{
 const s=fresh(0)
 for(const [name,bed] of [['Quercus alba',1],['Quercus rubra',4]] as const){
  observe(s,name,'','Catalog','Fagaceae',catalogTemplate(name,'Fagaceae'),[])
  act(s,'plant',bed,s.seeds.at(-1)!)
 }
 tick(s,1440)
 const uid=act(s,'cross',1,'',4,55)
 const child=s.plants[uid]
 assert.equal(child.generation,1)
 assert.equal(child.taxon,undefined)
 assert.deepEqual(child.g.speciesPair,['quercus alba','quercus rubra'])
 assert.deepEqual(decode(JSON.stringify(s)).plants[uid],child)
})
test('every bundled name gets a stable valid template without precomputing pairs',async()=>{
 const {readFile}=await import('node:fs/promises')
 const rows=(await readFile(new URL('./world/manual.tsv',import.meta.url),'utf8')).trimEnd().split('\n')
 assert.equal(rows.length,14511)
 for(const row of rows){
  const [name,family='']=row.split('\t')
  const type=catalogTemplate(name,family)
  assert.ok(Number.isInteger(type)&&type>=0&&type<templates.length,name)
 }
})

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
  for(const invalid of ["0","-1","3.5","1e2","NaN","1001","Infinity"])
    assert.throws(()=>act(s,"land",0,invalid));
  assert.throws(()=>act(s,"land",0,"100"));
  assert.equal(JSON.stringify(s),old);
  assert.equal(landCost(10,100),Array.from({length:100},(_,i)=>landCost(10+i,1)).reduce((a,b)=>a+b,0));
  s.coins=1e9;act(s,"land",0,String(MAX_PLOTS-s.plots.length));
  const atLimit=JSON.stringify(s);
  assert.throws(()=>act(s,"land",0,"1"));assert.equal(JSON.stringify(s),atLimit);
  assert.equal(decode(atLimit).plots.length,MAX_PLOTS);
})

test("hybrids retain both parent phenotypes, palettes and blended inherited dimensions",()=>{
 const a=templates[0], b=templates[5], child=cross(a,b,'heritage',7)
 assert.deepEqual(child.g.parentTraits?.map(p=>p.body),[a.g.form.body,b.g.form.body])
 assert.deepEqual(child.g.parentTraits?.map(p=>p.colors),[a.g.colors,b.g.colors])
 assert.notEqual(child.g.parentTraits![0].colors,a.g.colors)
 assert.ok([a.g.colors[1],b.g.colors[1],child.g.colors[2]].includes(child.g.crest!.color))
 assert.deepEqual(propagate(child,'stable-heritage',true).g.parentTraits,child.g.parentTraits)
 assert.ok(model(child.g).children.length)
})

test("full APK catalog maps all 350,364 names to distinct exact G1 keys",async(t)=>{
 const {readFile}=await import("node:fs/promises")
 const {validTaxon}=await import("./game")
 const {speciesPair}=await import("./families")
 let primary:string
 try {primary=await readFile(new URL("./world/plants.tsv",import.meta.url),"utf8")}
 catch {t.skip("Full image-index catalog supplied by the Android or worldwide package");return}
 const manual=await readFile(new URL("./world/manual.tsv",import.meta.url),"utf8")
 const rows=[...primary.trimEnd().split("\n"),...manual.trimEnd().split("\n")]
 assert.equal(rows.length,WORLD_CATALOG_TAXA)
 const ref={...templates[0],id:"reference",taxon:"Plantifier reference species"}
 const pairs=new Set<string>()
 for(const row of rows){
  const [name,family=""]=row.split("\t")
  assert.ok(validTaxon(name),name)
  const kind=catalogTemplate(name,family),p={...templates[kind],id:"catalog",taxon:name}
  const key=JSON.stringify(speciesPair(ref,p))
  assert.ok(!pairs.has(key),name);pairs.add(key)
 }
 assert.equal(pairs.size,WORLD_CATALOG_TAXA)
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
