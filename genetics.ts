import {pairing, speciesPair, speciesCultivar, taxonHash} from './families'
import rules from "./genes.json";
import rows from "./species.json";
type Locus = keyof typeof rules.dominance;
type Stat = keyof typeof rules.bounds;
type Pair = [string, string];
export type ParentTraits = Record<Locus,string> & {colors:string[]};
const loci = Object.keys(rules.dominance) as Locus[];
const stats = Object.keys(rules.bounds) as Stat[];
function map<K extends string, V>(keys: K[], f: (k: K) => V) {
  return Object.fromEntries(keys.map((k) => [k, f(k)])) as Record<K, V>;
}
export function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}
export function express(k: Locus, [a, b]: Pair) {
  let order = rules.dominance[k];
  return order.indexOf(a) <= order.indexOf(b) ? a : b;
}
function genome(
  id: string,
  seed: number,
  pairs: Record<Locus, Pair>,
  colors: string[],
  values: Record<Stat, number>,
  effects: string[],
  mutations: string[],
) {
  return {
    id,
    seed,
    version: 1,
    ...({} as {family?:number; speciesPair?:[string,string];parentTraits?:[ParentTraits,ParentTraits]}),
    crest: null as null | {rank:number;style:number;count:number;color:string},
    pairs,
    form: map(loci, (k) => express(k, pairs[k])),
    colors,
    values,
    effects,
    mutations,
  };
}
type Genome = ReturnType<typeof genome>;
export type Plant = {
  kind?:number;
  /** Actual catalog name, independent of the low-poly rendering template. */
  taxon?: string;
  id: string;
  name: string;
  parents: [string | null, string | null];
  generation: number;
  g: Genome;
  origin: "starter" | "cross" | "clone" | "stable";
};
export const templates: Plant[] = rows.map((row, i) => ({
  kind:i,
  id: "p" + i,
  name: String(row[0]),
  parents: [null, null],
  generation: 0,
  origin: "starter",
  g: genome(
    "g" + i,
    i + 123,
    map(loci, (k) => {
      let a = String(row[1 + loci.indexOf(k)]);
      return [a, a] as Pair;
    }),
    row.slice(6, 9).map(String),
    map(stats, (k) => Number(row[9 + stats.indexOf(k)])),
    [],
    [],
  ),
}));
export function forecast(a: Plant, b: Plant) {
  let far = a.g.form.body !== b.g.form.body;
  return {
    cost: far ? 2 : 1,
    chance: far ? rules.far : rules.near,
    odds: map(loci, (k) => {
      let result: Record<string, number> = {};
      for (let x of a.g.pairs[k])
        for (let y of b.g.pairs[k]) {
          let z = express(k, [x, y]);
          result[z] = (result[z] || 0) + 25;
        }
      return result;
    }),
  };
}
export function cross(
  a: Plant,
  b: Plant,
  id: string,
  seed: number,
  force = "",
): Plant {
  if (a.id === b.id) throw Error("Choose different individuals");
  let r = random(seed),
    pick = <T>(v: T[]) => v[Math.floor(r() * v.length)],
    log: string[] = [];
  let pairs = map(
    loci,
    (k) => [pick(a.g.pairs[k]), pick(b.g.pairs[k])] as Pair,
  );
  let values = map(stats, (k) => {
    let [lo, hi] = rules.bounds[k],
      t = 0.25 + r() * 0.5,
      n = a.g.values[k] * t + b.g.values[k] * (1 - t);
    if (r() < rules.drift) {
      n += (r() - 0.5) * 0.25 * (hi - lo);
      log.push(k);
    }
    return Math.max(lo, Math.min(hi, n));
  });
  let colors = a.g.colors.map((x, i) => {
    let t = r();
    return (
      "#" +
      [1, 3, 5]
        .map((j) =>
          Math.round(
            parseInt(x.slice(j, j + 2), 16) * t +
              parseInt(b.g.colors[i].slice(j, j + 2), 16) * (1 - t),
          )
            .toString(16)
            .padStart(2, "0"),
        )
        .join("")
    );
  });
  let effects = [...new Set([...a.g.effects, ...b.g.effects])].filter(
    () => r() < 0.5,
  );
  if (force || r() < forecast(a, b).chance) {
    let e = force || pick(rules.effects.filter((x) => !effects.includes(x)));
    if (e && rules.effects.includes(e)) {
      effects = [e, ...effects.filter((x) => x !== e)];
      log.push(e);
    }
  }
  const generation=Math.max(a.generation,b.generation)+1
  const g=genome("g"+id,seed,pairs,colors,values,effects.slice(0,2),log)
  const rank=Math.min(4,generation)
  const style=(a.g.crest||b.g.crest)&&r()<.7?(pick([a.g.crest,b.g.crest].filter(Boolean))!.style):Math.floor(r()*4)
  g.crest={rank,style,count:4+Math.round(values.branching),color:pick([a.g.colors[1],b.g.colors[1],colors[2]])}
  const family=pairing(a,b)
  g.family=family.key
  const snapshot=(p:Plant):ParentTraits=>({...p.g.form,colors:[...p.g.colors]});
  g.parentTraits=[snapshot(a),snapshot(b)];
  // The rare crest uses an actual parental pigment or blended child pigment.
  // The family ID still controls the fictional form/collectible identity.
  g.crest.count=Math.min(12,g.crest.count+family.key%4)
  const catalogPair = speciesPair(a,b)
  if(catalogPair){
    g.speciesPair = catalogPair
    // Use a species-specific accent rather than collapsing to the 15 template pairings.
    const accent = taxonHash(JSON.stringify(catalogPair))
    g.crest.count = Math.min(12,4+Math.round(values.branching)+accent%4)
  }
  const name=catalogPair?speciesCultivar(catalogPair,generation).name:family.name+(generation>4?' G'+generation:'')
  return {
    id,name,
    origin: "cross",
    generation: Math.max(a.generation, b.generation) + 1,
    parents: [a.id, b.id],
    g,
  };
}
export function propagate(a: Plant, id: string, stable: boolean): Plant {
  let g = a.g;
  return {
    ...a,
    id,
    name: a.name + (stable ? " line" : " clone"),
    parents: [a.id, null],
    origin: stable ? "stable" : "clone",
    g: stable
      ? {...genome(
          "g" + id,
          g.seed,
          map(loci, (k) => [g.form[k], g.form[k]] as Pair),
          g.colors,
          g.values,
          g.effects,
          [],
        ),crest:g.crest,...(g.family===undefined?{}:{family:g.family}),...(g.speciesPair?{speciesPair:g.speciesPair}:{}),...(g.parentTraits?{parentTraits:structuredClone(g.parentTraits)}:{})}
      : g,
  };
}
export type Stock = { pollen: number; ready: number };
export function spend(stock: Stock[], cost: number, now: number) {
  if (stock.some((s) => s.ready > now || s.pollen < cost))
    throw Error("Rest the bench to replenish pollen");
  for (let s of stock) {
    s.ready = now + cost * 30000;
    s.pollen -= cost;
  }
}
export const founders = templates.slice(0, 6);
