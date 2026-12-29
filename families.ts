const roots=['Sun','Opal','Ruby','Violet','Amethyst','Honey','Pearl','Mint','Lotus','Amber','Iris','Rose','Jade','Fern','Azure']
const tails=['flare','thorn','berry','mist','vine','pome','ray','frost','tide','leaf','veil','briar','twine','frond','bell']
const stages=[['Bud','Lantern','Cup','Sprig'],['Wing','Plume','Spire','Fan'],['Veil','Crown','Star','Crest'],['Nova','Comet','Halo','Aurora']]
export function cultivar(i:number,j:number,gen:number){
 const a=Math.min(i,j),b=Math.max(i,j),key=a*15+b,rank=Math.min(gen,4)
 const hue=(key*137+rank*17)%360
 const color='#'+[0,240,120].map(offset=>Math.round(155+87*Math.cos((hue+offset)*Math.PI/180)).toString(16).padStart(2,'0')).join('')
 return {a,b,key,rank,color,name:roots[a]+tails[b]+' '+stages[rank-1][(key+rank)%4]}
}
type Parent={kind?:number,generation:number,g:{family?:number}}
export function pairing(x:Parent,y:Parent){
 const side=(p:Parent)=>p.g.family===undefined?[p.kind??0]:[Math.floor(p.g.family/15),p.g.family%15]
 const ids=[...new Set([...side(x),...side(y)])].sort((a,b)=>a-b)
 return cultivar(ids[0],ids.at(-1)!,1+Math.max(x.generation,y.generation))
}


// The template family above is a rendering/legacy journal grouping, not a
// botanical identity. All catalog taxa use exact canonical names as their keys.
export const WORLD_IMAGE_TAXA = 335853
export const WORLD_CATALOG_TAXA = 350364
export const WORLD_F1_PAIRS = WORLD_CATALOG_TAXA * (WORLD_CATALOG_TAXA + 1) / 2
export function canonicalTaxon(name:string){
 return name.normalize('NFKC').trim().replace(/\s+/gu,' ').toLowerCase()
}
export function taxonHash(name:string){
 let h=2166136261
 for(const c of name){h=Math.imul(h^c.codePointAt(0)!,16777619)}
 return h>>>0
}
type TaxonParent={name:string;taxon?:string;generation:number;g:{speciesPair?:[string,string]}}
export function speciesPair(a:TaxonParent,b:TaxonParent):[string,string]|undefined{
 if(!a.taxon&&!b.taxon&&!a.g.speciesPair&&!b.g.speciesPair)return
 const side=(p:TaxonParent)=>p.g.speciesPair??[canonicalTaxon(p.taxon??p.name)]
 const taxa=[...side(a),...side(b)].sort()
 return [taxa[0],taxa[taxa.length-1]]
}
export function speciesCultivar(pair:[string,string],generation:number){
 const key=JSON.stringify(pair)
 const hue=(taxonHash(key)+generation*17)%360
 const color='#'+[0,240,120].map(offset=>Math.round(155+87*Math.cos((hue+offset)*Math.PI/180)).toString(16).padStart(2,'0')).join('')
 const name=pair.map(x=>x.charAt(0).toUpperCase()+x.slice(1)).join(' × ')+(generation>1?' G'+generation:'')
 return {key,color,name}
}
