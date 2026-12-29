import taxonomy from "./taxonomy.json";
import genusFallback from "./taxonomy-genus-fallback.json";
import type { Match } from "./photo";
export const ranks=["Kingdom","Phylum","Class","Order","Family","Genus","Species"] as const;
export type Lineage = (string|null)[];
export type ModelResult = {provider:string;metric?:string;results:Match[]};
export type Evidence = {labels:Lineage;support:number[];match:Match|null;score:number;metric:string;provider:string};
export type StableEvidence = Evidence & {deepest:number;canCapture:boolean};
const familyTable=taxonomy as Record<string,string[]>;
const genusTable=genusFallback as Record<string,string>;
const familyCase=new Map(Object.keys(familyTable).map(k=>[k.toLowerCase(),k]));
const clean=(v:unknown)=>typeof v==="string"?v.trim():"";
export function speciesIdentity(name:string){
 const n=clean(name).replace(/\s+/gu," ");
 if(!n||n.length>240||/[<>\p{Cc}]/u.test(n))return null;
 const words=n.split(" ").filter(w=>w!=="×");
 // Never turn a genus-only, unidentified, or uncertain name into a species.
 if(words.length<2||!/^\p{Lu}[\p{L}-]+$/u.test(words[0])||!/^\p{Ll}[\p{L}-]+$/u.test(words[1])||
 /^(sp|spp|cf|aff|indet|unknown|unidentified)$/i.test(words[1])||/\b(?:sp\.|spp\.|cf\.|aff\.|indet\.|unidentified)\b/i.test(n))return null;
 return n;
}
export function lineageFor(match:Match):Lineage{
 const name=clean(match.species);
 const genus=name.split(/\s+/).find(w=>w!=="×")||null;
 const given=clean(match.family)|| (genus?genusTable[genus]:"");
 const key=familyCase.get(given.toLowerCase());
 const family=key?familyTable[key]:null;
 // The index is Plantae-only. Higher ranks are from the actual GBIF family
 // backbone; a missing placement is never replaced with a guess.
 return [family?.[0]||null,family?.[1]||null,family?.[2]||null,family?.[3]||null,
  family?.[4]||null,genus,speciesIdentity(name)];
}
function blank(provider="",metric=""):Evidence{
 return {labels:Array(7).fill(null),support:Array(7).fill(0),match:null,score:0,metric,provider};
}
/**
 * The cosine model returns similarities, NOT probabilities. We use raw
 * similarity floors, a competing-species margin, agreement among the scored
 * candidates, and frame consensus. For classifiers with confidence scores we
 * use reported probability mass without renormalizing the truncated list.
 * Thresholds are conservative engineering defaults, not field calibration.
 */
export function assess(result:ModelResult):Evidence{
 const provider=clean(result.provider),metric=clean(result.metric)||"classifier";
 if(!provider||/mock|manual|demo|sample/i.test(provider)||!Array.isArray(result.results))return blank(provider,metric);
 const rows=result.results.filter(m=>m&&typeof m.species==="string"&&!m.manualOnly&&Number.isFinite(m.score)&&m.score>=0&&m.score<=1)
  .sort((a,b)=>b.score-a.score).slice(0,10);
 // A single returned label offers no evidence of separation from alternatives.
 if(rows.length<2)return blank(provider,metric);
 const top=rows[0],cosine=metric==="cosine";
 const score=top.score,paths=rows.map(lineageFor);
 const weights=rows.map(m=>cosine?Math.exp((m.score-score)/.013):m.score);
 const denominator=cosine?weights.reduce((a,b)=>a+b,0):Math.max(1,weights.reduce((a,b)=>a+b,0));
 const resultEvidence=blank(provider,metric);resultEvidence.score=score;
 const rawFloor=cosine?[.22,.22,.225,.23,.235,.245,.27]:[.35,.35,.38,.4,.43,.48,.80];
 const agreement=cosine?[.75,.75,.75,.76,.77,.78,.70]:[.45,.45,.49,.51,.55,.60,.80];
 for(let rank=0;rank<7;rank++){
   const value=paths[0][rank];if(!value||score<rawFloor[rank])continue;
   const same=weights.reduce((sum,w,i)=>sum+(paths[i][rank]===value?w:0),0)/denominator;
   resultEvidence.support[rank]=same;
   if(same<agreement[rank])continue;
   if(rank===6){
     const rival=rows.find((m,i)=>paths[i][6]!==value);
     if(!rival||score-rival.score<(cosine ? .018 : .20)||!paths[0][4])continue;
   }
   resultEvidence.labels[rank]=value;
 }
 if(resultEvidence.labels[6])resultEvidence.match={...top,species:resultEvidence.labels[6],family:paths[0][4]??top.family};
 return resultEvidence;
}
export class TaxonomyTracker{
 private history:Evidence[]=[];
 reset(){this.history=[]}
 push(result:ModelResult):StableEvidence{
  const current=assess(result);
  this.history.push(current);if(this.history.length>4)this.history.shift();
  const labels=current.labels.map((v,i)=>v&&this.history.filter(f=>f.labels[i]===v).length>=(i===6?3:2)?v:null);
  let deepest=-1;labels.forEach((v,i)=>{if(v!==null)deepest=i});
  const canCapture=Boolean(labels[6]&&current.match&&current.labels[6]===labels[6]);
  return {...current,labels,deepest,canCapture,match:canCapture?current.match:null};
 }
}
export function sceneDifference(a:Uint8Array,b:Uint8Array){
 if(a.length!==b.length||!a.length)return 1;
 let diff=0;for(let i=0;i<a.length;i++)diff+=Math.abs(a[i]-b[i]);
 return diff/(255*a.length);
}
