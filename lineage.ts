import type {Garden,Spec} from "./game";
// A bounded DAG viewport, not an exponential recursive copy of the pedigree.
// Earlier ancestors remain reachable by selecting any node.
export function pedigree(s:Garden,root:Spec,depth=4){
 const seen=new Set([root.id]);const levels:Spec[][]=[[root]];
 for(let i=0;i<Math.min(depth,6);i++){
  const next:Spec[]=[];
  for(const p of levels[i])for(const k of p.parents)if(k&&!seen.has(k)&&s.plants[k]){seen.add(k);next.push(s.plants[k])}
  if(!next.length)break;levels.push(next);
 }
 return levels;
}
