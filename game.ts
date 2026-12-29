import {
  type Plant,
  templates,
  cross,
  propagate,
  forecast,
  realGenome, realId, migrateGenome, validateGenome, freeze,
} from "./genetics";
import data from "./balance.json";
import rows from "./species.json";

import {canonicalTaxon} from "./families";
export const { tools, decor, quests } = data;
export const seasons = ["Spring", "Summer", "Autumn", "Winter"];
export const habitats = [
  "Garden",
  "Greenhouse",
  "Orchard",
  "Forest",
  "Pond",
  "Exotic",
];
export const days = (time: number) => Math.floor(time / data.minutesPerDay);
export const season = (t: number) =>
  seasons[Math.floor(days(t) / data.seasonDays) % 4];
export const weather = (t: number) =>
  ["Sunny", "Rain", "Cloudy", "Sunny", "Breezy", "Rain"][
    Math.floor(t / 360) % 6
  ];
export const stages = [
  "Seed",
  "Sprout",
  "Young",
  "Mature",
  "Flowering / fruiting",
];
export type Spec = Plant & {
  discoveredAt?: number;
  kind: number;
  minutes: number;
  mode: string;
  price: number;
  water: string;
  soil: string;
  sun: string;
};
export const plot = () => ({
  id: "",
  growth: 0,
  water: 100,
  quality: 0,
  soil: "loam",
  habitat: "Garden",
  decor: "",
  compost: false,
  harvests: 0,
  pollen: 4,
  ready: 0,
});
type Plot = ReturnType<typeof plot>;
type Entry = {
  name: string;
  date: string;
  photo: string;
  source: string;
  family: string;
  common?: string;
  taxonomy?: (string|null)[];
  line: string;
  count: number;
  last: number;
};
export type BreedingJob = {id:string; parents:[string,string]; seed:number; startedAt:number; readyAt:number; cost:number};
export type Garden = {
  version: 3;
  breedingJobs: BreedingJob[];
  stamp: number;
  time: number;
  coins: number;
  points: number;
  plots: Plot[];
  plants: Record<string, Spec>;
  seeds: string[];
  batches: { id: string; n: number; q: number }[];
  gear: string[];
  records: Entry[];
  counts: number[];
  claimed: number[];
  orders: number[];
  seq: number;
  sound: boolean;
  rate: number;
  unlocked: number[];
  paint: string;
};
function id(s: Garden) {
  return "p" + ++s.seq;
}
function spec(i:number,uid:string):Spec {
  const row=rows[i],p=templates[i];
  return {...p,id:uid,g:realGenome(i,p.name,uid),kind:i,minutes:Number(row[21]),price:data.prices[i],mode:String(row[22]),water:String(row[18]),sun:String(row[19]),soil:String(row[20])};
}
function store(s: Garden, p: Spec) {
  s.plants[p.id] = p;
  s.seeds.push(p.id);
  return p.id;
}
function plant(s: Garden, b: Plot, key: string) {
  let i = s.seeds.indexOf(key);
  check(!b.id && i >= 0, "Choose an empty plot and a seed");
  s.seeds.splice(i, 1);
  Object.assign(b, {
    id: key,
    growth: 0,
    quality: 0,
    harvests: 0,
    pollen: 4,
    ready: 0,
    water: 85,
  });
}
export function fresh(stamp = Date.now()): Garden {
  let s: Garden = {
    version: 3,
    breedingJobs: [],
    stamp,
    time: 0,
    coins: 100,
    points: 0,
    plots: Array.from({ length: 10 }, plot),
    plants: {},
    seeds: [],
    batches: [],
    gear: [],
    records: [],
    counts: [0, 0, 0, 0],
    claimed: [],
    orders: [],
    seq: 0,
    sound: true,
    rate: 1,
    unlocked: [0, 1, 2, 3, 4, 5],
    paint: "Meadow",
  };
  for (let i = 0; i < 6; i++) {
    let b = s.plots[[0, 2, 3, 5, 7, 9][i]];
    plant(s, b, store(s, spec(i, id(s))));
    b.growth = 1;
    b.quality = 0.95;
    b.soil = s.plants[b.id].soil;
    store(s, spec(i, id(s)));
  }
  return s;
}
export function stage(b: Plot) {
  return b.growth >= 1
    ? 4
    : b.growth >= 0.78
      ? 3
      : b.growth >= 0.38
        ? 2
        : b.growth >= 0.09
          ? 1
          : 0;
}
export function tier(s: Garden) {
  return data.tiers[
    Math.min(
      3,
      Math.floor(
        (s.claimed.length * 2 +
          (s.plots.length - 10) / 5 +
          s.counts.reduce((x, y) => x + Math.min(y, 15), 0) / 4) /
          5,
      ),
    )
  ];
}
export function conditions(s: Garden, i: number) {
  let b = s.plots[i],
    p = s.plants[b.id],
    near = s.plots.slice(Math.max(i - 1, 0), i + 2);
  if (!p) return { speed: 0, q: 0, tags: [] as string[] };
  let greenhouse = b.habitat === "Greenhouse",
    shade =
      b.habitat === "Forest" ||
      near.some(
        (x) =>
          x !== b && x.growth >= 0.75 && s.plants[x.id]?.g.form.body === "tree",
      ),
    bee = near.some((x) => x.decor === "Bee box"),
    butterfly = near.some((x) => x.decor === "Butterfly bush"),
    companion = near.some(
      (x) =>
        x !== b && x.id && s.plants[x.id].kind !== p.kind && x.growth >= 0.35,
    );
  let wet =
    b.water > 15 ||
    greenhouse ||
    s.gear.includes("Sprinklers") ||
    weather(s.time) === "Rain" ||
    b.habitat === "Pond";
  let niche =
    (b.habitat === "Orchard" && p.g.form.body === "tree") ||
    (b.habitat === "Pond" && p.kind === 8) ||
    (b.habitat === "Exotic" && p.generation > 0) ||
    (b.habitat === "Forest" && p.sun === "shade");
  let light =
    greenhouse ||
    (shade || weather(s.time) === "Cloudy") === (p.sun === "shade");
  let seasonRate = greenhouse
    ? 1
    : { Spring: 1.12, Summer: 1, Autumn: 0.93, Winter: 0.72 }[season(s.time)] ||
      1;
  let care =
    (wet ? 1 : 0.35 * p.g.values.durability) *
    (light ? 1 : 0.82) *
    (b.soil === p.soil ? 1 : 0.82);
  let bonus =
    1 +
    0.09 * Number(bee) +
    0.08 * Number(butterfly) +
    0.08 * Number(companion) +
    0.22 * Number(b.compost) +
    0.3 * Number(niche);
  return {
    speed:
      care *
      bonus *
      p.g.values.speed *
      seasonRate *
      (1 + 0.03 * p.g.effects.length),
    q: Math.min(1.4, (0.4 + 0.55 * care) * bonus),
    tags: [
      bee ? "Bees" : "",
      butterfly ? "Butterflies" : "",
      shade ? "Shade" : "",
      companion ? "Companion" : "",
      niche ? "Habitat bonus" : "",
      wet ? "" : "Dry",
    ].filter(Boolean),
  };
}
function harvest(s: Garden, b: Plot) {
  check(b.id && b.growth >= 1, "Wait for flowering");
  check(!isBreeding(s,b.id),"Wait for breeding to finish");
  let p = s.plants[b.id],
    q = Math.max(0.4, Math.min(1.4, b.quality)),
    n = Math.round(p.g.values.yield);
  let batch = s.batches.find(
    (x) => x.id === p.id && Math.round(x.q * 10) === Math.round(q * 10),
  );
  if (batch) batch.n += n;
  else s.batches.push({ id: p.id, n, q });
  s.counts[0]++;
  b.harvests++;
  b.compost = false;
  if (p.mode === "single" || (p.mode === "multiple" && b.harvests >= 3)) {
    b.id = "";
    b.growth = b.quality = 0;
  } else {
    b.growth = 0.36;
    b.quality = 0.36 * q;
  }
}
export function tick(s: Garden, minutes: number) {
  if(!Number.isFinite(minutes)||minutes<0)throw Error("Invalid elapsed time");
  let end = s.time + Math.min(minutes, 525600);
  while (s.time < end) {
    finishBreeding(s);
    let dt = Math.min(end - s.time, 360 - (s.time % 360));
    for(const j of s.breedingJobs)if(j.readyAt>s.time)dt=Math.min(dt,j.readyAt-s.time);
    let bot = s.gear.includes("Harvest bot");
    if (bot)
      for (let b of s.plots)
        if (b.id && b.growth >= 1 && !s.plants[b.id].generation && !isBreeding(s,b.id)) harvest(s, b);
    const drain = (b: Plot, p: Spec) =>
      (p.water === "low" ? 0.27 : 0.55) / p.g.values.durability;
    const irrigated = (b: Plot) =>
      s.gear.includes("Sprinklers") ||
      weather(s.time) === "Rain" ||
      b.habitat === "Pond";
    for (let b of s.plots)
      if (b.id && !irrigated(b) && b.water > 15)
        dt = Math.min(dt, (b.water - 15) / drain(b, s.plants[b.id]));

    let rates = s.plots.map((_, i) => conditions(s, i));
    for (let [i, b] of s.plots.entries()) {
      if (!b.id || b.growth >= 1) continue;
      let next = b.growth < 0.35 ? 0.35 : b.growth < 0.75 ? 0.75 : 1;
      dt = Math.min(
        dt,
        ((next - b.growth) * s.plants[b.id].minutes) / rates[i].speed,
      );
    }
    dt = Math.min(end - s.time, Math.max(0.000001, dt));
    s.plots.forEach((b, i) => {
      if (!b.id) return;
      let p = s.plants[b.id];
      if (b.ready && b.ready <= s.time + dt + 1e-8) {
        b.pollen = 4;
        b.ready = 0;
      }
      let gain = Math.min(1 - b.growth, (dt * rates[i].speed) / p.minutes);
      b.growth += gain;
      b.quality += gain * rates[i].q;
      b.water = irrigated(b) ? 100 : Math.max(0, b.water - dt * drain(b, p));
      if (Math.abs(b.water - 15) < 1e-8) b.water = 15;
      for (let point of [0.35, 0.75, 1])
        if (Math.abs(b.growth - point) < 1e-9) b.growth = point;
      if(stage(b)>=3&&p.generation&&!p.discovered){p.discovered=true;p.discoveredAt=s.time+Math.min(dt,Math.max(0,(.78-(b.growth-gain))*p.minutes/rates[i].speed));s.points+=5;}
      if (b.growth >= 1 && s.gear.includes("Harvest bot") && !p.generation && !isBreeding(s,b.id))
        harvest(s, b);
    });
    s.time += dt;
  }
  finishBreeding(s);
}
export function sync(s: Garden, stamp = Date.now()) {
  if(!Number.isFinite(stamp)||stamp<0)throw Error("Invalid device clock");
  // Never rewind the persisted wall-clock high-water mark.
  if (stamp > s.stamp) {
    tick(s, ((stamp - s.stamp) / 60000) * s.rate);
    s.stamp = stamp;
  }
}
export const demand = (s: Garden) => Math.floor(s.time / 720) % 9;
export function unit(s: Garden, p: Spec, q: number) {
  return Math.max(
    1,
    Math.round(
      p.price *
        p.g.values.value *
        q *
        (1 + 0.12 * p.g.effects.length + (p.g.rarity==="rare"?.15:p.g.rarity==="uncommon"?.08:0)) *
        (p.kind === demand(s) ? 1.35 : 1) *
        Math.min(1.4, Math.sqrt(4 / p.g.values.yield)),
    ),
  );
}
function check(ok: unknown, msg = "Unavailable") {
  if (!ok) throw Error(msg);
}
export function pay(s: Garden, cost: number) {
  check(
    Number.isFinite(cost) && cost >= 0 && s.coins >= cost,
    "Not enough coins",
  );
  s.coins -= cost;
}
export function order(s: Garden) {
  return Math.floor(s.time / 720);
}
export function event(s: Garden) {
  return Math.floor(days(s.time) / data.seasonDays);
}
export function validName(x: string) {
  return /^[\p{L}0-9 .’'×()-]{1,80}$/u.test(x);
}
export function validTaxon(x: string) {
  return x.trim().length > 0 && x.length <= 240 && !/[<>\p{Cc}]/u.test(x);
}
export function observe(
  s: Garden,
  name: string,
  photo: string,
  source: string,
  family: string,
  kind: number,
  colors: string[],
  shape?: { aspect: number; coverage: number; colorShare: number },
  details?: {common?:string;taxonomy?:(string|null)[]},
) {
  check(validTaxon(name), "Use a valid botanical name");
  let old = s.records.find((x) => canonicalTaxon(x.name) === canonicalTaxon(name));
  if (old && !old.line && kind >= 0) {
    s.records.splice(s.records.indexOf(old), 1);
    s.points -= 10;
    s.counts[2]--;
    old = undefined;
  }
  if (old) {
    old.count++;
    old.photo = photo;
    old.date = new Date().toISOString();
    if(details?.common)old.common=details.common;
    if(details?.taxonomy)old.taxonomy=[...details.taxonomy];
    if(family)old.family=family;
    if(details)old.source=source;
    if (old.line && days(s.time) > old.last) {
      old.last = days(s.time);
      let p = s.plants[old.line];
      store(s, { ...p, ...propagate(p, id(s), false), name: p.name });
      return "Daily repeat seed";
    }
    return "Observation updated";
  }
  let line = "";
  if (kind >= 0 && kind < rows.length) {
    let p = spec(kind, id(s));
    p.name = name;
    p.taxon = name;
    p.speciesId = realId(name);
    p.g = realGenome(kind,name,p.id,{colors,shape,family});
    line = store(s, p);
  }
  s.records.push({
    name,
    date: new Date().toISOString(),
    photo,
    source,
    family,
    ...(details?.common?{common:details.common}:{}),
    ...(details?.taxonomy?{taxonomy:[...details.taxonomy]}:{}),
    line,
    count: 1,
    last: days(s.time),
  });
  s.points += 10;
  s.counts[2]++;
  return line ? "New seed · +10 discovery" : "Cataloged · +10 discovery";
}
/** Land is priced in five-plot bands to preserve the old five-plot price.
 * Bounds protect local saves and the renderer from oversized purchases. */
export const MAX_PLOTS = 1009;
export const MAX_LAND_PURCHASE = 999;
export function landCost(current: number, quantity: number) {
  check(Number.isSafeInteger(current) && current >= 10 && current <= MAX_PLOTS &&
    Number.isSafeInteger(quantity) && quantity >= 1 && quantity <= Math.min(MAX_LAND_PURCHASE,MAX_PLOTS - current),
    "Choose a valid number of plots");
  let cost = 0;
  for (let i = 0; i < quantity; i++) cost += 6 * Math.floor((current + i) / 5);
  return cost;
}
export function act(
  s: Garden,
  key: string,
  i = 0,
  arg = "",
  extra = 0,
  seed = Math.floor(Math.random() * 4294967296),
) {
  let b = s.plots[i],
    p = b && s.plants[b.id],
    uid: string;
  switch (key) {
    case "reseed": {
      const line=s.plants[arg];
      check(line?.generation&&line.discovered,"Choose a discovered hybrid");
      check(!hasLiveCopy(s,line.speciesId),"A live copy already exists. Propagate it in the garden.");
      pay(s,12);
      store(s,{...line,...propagate(line,id(s)),name:line.name});
      break;
    }
    case "line": {
      let r = s.records[i];
      check(r?.line);
      let p = s.plants[r.line];
      pay(s, 12);
      store(s, { ...p, ...propagate(p, id(s), false), name: p.name });
      break;
    }
    case "plant":
      plant(s, b, arg);
      break;
    case "water":
      b.water = 100;
      break;
    case "soil":
      check(["loam", "sand", "clay"].includes(arg));
      b.soil = arg;
      break;
    case "fertilize":
      check(!b.compost);
      pay(s, 3);
      b.compost = true;
      break;
    case "harvest":
      harvest(s, b);
      break;
    case "batch":
      check(s.gear.includes("Watering cart"));
      s.plots.forEach((x) => (x.water = 100));
      break;
    case "buy":
      check(Number.isInteger(i) && i >= 0 && i < 9);
      pay(s, data.seeds[i]);
      if (!s.unlocked.includes(i)) s.unlocked.push(i);
      store(s, spec(i, id(s)));
      break;
    case "land": {
      // Old clients without an explicit quantity still buy five plots.
      const quantity = arg === "" ? 5 : Number(arg);
      check(arg === "" || /^[1-9]\d*$/.test(arg), "Choose a valid number of plots");
      const cost = landCost(s.plots.length, quantity);
      pay(s, cost);
      s.plots.push(...Array.from({ length: quantity }, plot));
      break;
    }
    case "tool":
      check(Object.hasOwn(tools, arg) && !s.gear.includes(arg));
      pay(s, tools[arg as keyof typeof tools]);
      s.gear.push(arg);
      break;
    case "habitat":
      check(
        habitats.includes(arg) && (arg === "Garden" || s.gear.includes(arg)),
      );
      b.habitat = arg;
      break;
    case "decorate":
      check(Object.hasOwn(decor, arg));
      pay(s, decor[arg as keyof typeof decor]);
      if (!b.decor) s.counts[3]++;
      b.decor = arg;
      break;
    case "paint":
      check(["Meadow", "Peach", "Twilight"].includes(arg));
      s.paint = arg;
      break;
    case "sell": {
      let x = s.batches[i];
      s.coins += unit(s, s.plants[x.id], x.q) * x.n;
      s.batches.splice(i, 1);
      break;
    }
    case "order": {
      let x = s.batches[i],
        o = order(s);
      check(
        x &&
          x.n >= 2 &&
          s.plants[x.id].kind === demand(s) &&
          !s.orders.includes(o),
      );
      x.n -= 2;
      if (!x.n) s.batches.splice(i, 1);
      s.coins += 2 * unit(s, s.plants[x.id], x.q) + 20;
      s.orders.push(o);
      break;
    }
    case "sellSeed":
      check(s.seeds.includes(arg));
      s.coins += Math.floor(data.seeds[s.plants[arg].kind] * 0.4);
      s.seeds.splice(s.seeds.indexOf(arg), 1);
      break;
    case "whole":
      check(p && stage(b) >= 3);
      check(!isBreeding(s,p.id),"Wait for breeding to finish");
      s.coins += unit(s, p, b.quality) * 2;
      b.id = "";
      b.growth = b.quality = 0;
      break;
    case "quest":
      check(
        quests[i] &&
          s.counts[i] >= Number(quests[i][2]) &&
          !s.claimed.includes(i),
      );
      s.claimed.push(i);
      if (!s.gear.includes(String(quests[i][3])))
        s.gear.push(String(quests[i][3]));
      else s.coins += 35;
      break;
    case "festival": {
      let k = -event(s) - 1,
        x = s.batches[i];
      check(x && x.n >= 3 && !s.orders.includes(k));
      x.n -= 3;
      if (!x.n) s.batches.splice(i, 1);
      s.orders.push(k);
      s.coins += 50;
      break;
    }
    case "name":
      check(
        Object.hasOwn(s.plants, arg) &&
          s.plants[arg].generation && s.plants[arg].discovered &&
          validName(String(extra)),
      );
      for(const copy of Object.values(s.plants))if(copy.speciesId===s.plants[arg].speciesId)copy.name=String(extra);
      break;
    case "cross": {
      check(p&&stage(b)>=3,"Select a mature parent");
      const other=s.plots[extra],q=other&&s.plants[other.id];
      check(q&&stage(other)>=3,"Select two mature parents (self-cross is allowed)");
      check(p.breedReadyAt<=s.time&&q.breedReadyAt<=s.time&&!isBreeding(s,p.id)&&!isBreeding(s,q.id),"Parents are resting");
      const f=forecast(p,q);
      // Validate all prerequisites before spending or allocating any IDs.
      check(Number.isInteger(seed)&&seed>=0&&seed<=0xffffffff,"Invalid breeding seed");
      pay(s,f.cost);
      uid=id(s);
      const job:BreedingJob={id:uid,parents:[p.id,q.id],seed:seed>>>0,startedAt:s.time,readyAt:s.time+f.minutes,cost:f.cost};
      s.breedingJobs.push(job);
      for(const x of new Set([p,q]))x.breedReadyAt=job.readyAt+f.cooldown;
      return ""; // no offspring/recipe exposed until the job completes
    }
    case "clone": {
      check(p&&stage(b)>=3,"Select a mature plant");
      check(p.discovered,"Grow the hybrid to maturity first");
      check(p.breedReadyAt<=s.time&&!isBreeding(s,p.id),"Parent is resting");
      // Propagation is a renewable, exact copy; never edits an existing genome.
      pay(s,2);p.breedReadyAt=s.time+3;
      uid=id(s);store(s,{...p,...propagate(p,uid),name:p.name});
      return uid;
    }
    default:
      throw Error("Unknown action");
  }
  return "";
}
export function hasLiveCopy(s:Garden,speciesId:string){
 return s.seeds.some(k=>s.plants[k]?.speciesId===speciesId)||s.plots.some(b=>s.plants[b.id]?.speciesId===speciesId);
}
export function isBreeding(s:Garden,plantId:string){
 return s.breedingJobs.some(j=>j.parents.includes(plantId));
}
function finishBreeding(s:Garden){
 // Jobs and inventory share one atomic save. Reserved event ID is also the
 // offspring ID, making settlement idempotent on reload/retry.
 const pending:BreedingJob[]=[];
 for(const j of s.breedingJobs){
  if(j.readyAt>s.time){pending.push(j);continue}
  if(s.plants[j.id])continue;
  const a=s.plants[j.parents[0]],b=s.plants[j.parents[1]];
  const child=cross(a,b,j.id,j.seed);
  const v=child.g.values;
  const spec:Spec={...child,kind:child.g.form.body===b.g.form.body?b.kind:a.kind,
   minutes:v.growthMinutes,price:Math.max(3,Math.min(12,(a.price+b.price)/2)),
   mode:v.regrowth<.25?"single":v.regrowth<.75?"multiple":"regrowing",
   water:v.durability>1.25?"low":"medium",sun:a.sun===b.sun?a.sun:"full",soil:a.soil===b.soil?a.soil:"loam"};
  store(s,spec);s.counts[1]++;
 }
 s.breedingJobs=pending;
}
export function decode(raw:string):Garden{
 const s:any=JSON.parse(raw);
 check(s&&[2,3].includes(s.version)&&Number.isSafeInteger(s.seq)&&s.seq>=0&&Array.isArray(s.plots)&&s.plots.length>=10&&s.plots.length<=MAX_PLOTS&&Number.isFinite(s.stamp)&&Number.isFinite(s.coins)&&s.coins>=0&&Number.isFinite(s.time)&&s.time>=0&&s.time<1e9&&[1,10,60].includes(s.rate)
 &&s.plants&&typeof s.plants==="object"&&Array.isArray(s.seeds)&&Array.isArray(s.records)&&Array.isArray(s.batches)&&Array.isArray(s.gear)&&Array.isArray(s.claimed)&&Array.isArray(s.orders)&&Array.isArray(s.counts)&&s.counts.length===4,"Invalid garden version or clock");
 const legacy=s.version===2;
 if(legacy){
  for(const r of s.records){const p=s.plants[r.line];if(p&&p.generation===0&&!p.taxon&&validTaxon(r.name))p.taxon=r.name}
  for(const p of Object.values(s.plants) as any[]){
   p.speciesId=p.generation?"hybrid:legacy:"+p.g.id:p.taxon?realId(p.taxon):templates[p.kind]?.speciesId??realId(p.name);
   p.discovered=true;p.breedReadyAt=0;p.legacy=true;
   p.g=migrateGenome(p.g,p.kind,p.taxon||p.name,p.id,!p.generation);
  }
  for(const b of s.plots)if(b.id&&s.plants[b.id])s.plants[b.id].breedReadyAt=Math.max(0,Number(b.ready)||0);
  s.breedingJobs=[];s.version=3;
 }
 check(Array.isArray(s.breedingJobs));
 let highest=0;
 for(const [k,p] of Object.entries(s.plants) as [string,Spec][]){
  check(/^p\d+$/.test(k)&&k===p.id&&Number.isSafeInteger(Number(k.slice(1)))&&typeof p.name==="string"&&p.name.length<=240&&typeof p.speciesId==="string"&&/^(real|hybrid):/.test(p.speciesId)&&p.speciesId.length<=300&&typeof p.discovered==="boolean"&&(p.discoveredAt===undefined||Number.isFinite(p.discoveredAt)&&p.discoveredAt>=0)&&Number.isFinite(p.breedReadyAt)&&p.breedReadyAt>=0&&Number.isSafeInteger(p.generation)&&p.generation>=0&&Number.isInteger(p.kind)&&rows[p.kind]&&Number.isFinite(p.minutes)&&p.minutes>=1&&p.minutes<=240&&Number.isFinite(p.price)&&p.price>=1&&p.price<=12&&validateGenome(p.g)&&Array.isArray(p.parents)&&p.parents.length===2&&p.parents.every(a=>a===null||Object.hasOwn(s.plants,a)&&Number(a.slice(1))<Number(k.slice(1))),"Invalid plant genome or lineage");
  if(p.taxon!==undefined)check(typeof p.taxon==="string"&&validTaxon(p.taxon));
  freeze(p.g);highest=Math.max(highest,Number(k.slice(1)));
 }
 const active=new Set<string>();
 for(const b of s.plots){
  check(Number.isFinite(b.water)&&Number.isFinite(b.quality)&&Number.isFinite(b.growth)&&b.growth>=0&&b.growth<=1&&(!b.id||Object.hasOwn(s.plants,b.id)&&!active.has(b.id)));
  if(b.id)active.add(b.id);
 }
 for(const k of s.seeds){check(Object.hasOwn(s.plants,k)&&!active.has(k),"Duplicate plant or seed");active.add(k)}
 for(const x of s.batches)check(Object.hasOwn(s.plants,x.id)&&Number.isFinite(x.n)&&x.n>0);
 const jobIds=new Set<string>(),busy=new Set<string>();
 for(const j of s.breedingJobs as BreedingJob[]){
  check(/^p\d+$/.test(j.id)&&!jobIds.has(j.id)&&!Object.hasOwn(s.plants,j.id)&&Number.isSafeInteger(Number(j.id.slice(1)))&&Array.isArray(j.parents)&&j.parents.length===2&&j.parents.every(k=>Object.hasOwn(s.plants,k)&&active.has(k)&&!busy.has(k)&&Number(k.slice(1))<Number(j.id.slice(1)))&&Number.isInteger(j.seed)&&j.seed>=0&&j.seed<=0xffffffff&&Number.isFinite(j.startedAt)&&j.startedAt>=0&&j.startedAt<=s.time&&Number.isFinite(j.readyAt)&&j.readyAt>j.startedAt&&[4,8].includes(j.cost),"Invalid breeding job");
  for(const k of j.parents)busy.add(k);highest=Math.max(highest,Number(j.id.slice(1)));jobIds.add(j.id);
 }
 check(s.seq>=highest,"Invalid ID sequence");
 for(const r of s.records){
  check(!r.photo||/^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(r.photo));
  if(r.common!==undefined)check(typeof r.common==="string"&&r.common.length<=240);
  if(r.taxonomy!==undefined)check(Array.isArray(r.taxonomy)&&r.taxonomy.length===7&&r.taxonomy.every((v:any)=>v===null||typeof v==="string"&&v.length<=240));
 }
 finishBreeding(s);
 return s;
}
