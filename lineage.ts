import {cross,type Plant} from './genetics'
import type {Garden,Spec} from './game'
// Each node points to the two actual parents. Limit the viewport, never the saved pedigree.
export function pedigree(s:Garden,root:Spec,depth=4){
 let levels:Spec[][]=[[root]]
 for(let i=0;i<depth;i++){
 const next=levels[i].flatMap(p=>p.parents.flatMap(k=>k&&Object.hasOwn(s.plants,k)?[s.plants[k]]:[]))
 if(!next.length)break
 levels.push(next)
 }
 return levels
}
export function paths(a:Plant,b:Plant){
 return [0,1,2].map(branch=>{
 let result:Plant[]=[], pool=[a,b]
 for(let i=1;i<=4;i++){
 const mate=branch===0?a:branch===1?b:pool[1]
 const make=(j:number)=>cross(pool[0],i===1?b:mate,'preview'+branch+i+j,(a.g.seed*31+b.g.seed*53+branch*997+i*43+j*113)>>>0)
 pool=[make(0),make(1)];result.push(pool[0])
 }
 return result
 })
}
