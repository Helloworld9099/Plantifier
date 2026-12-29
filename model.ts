import * as T from "three";
import { random, type Plant, type Organ } from "./genetics";
const V = T.Vector3,
  Y = new V(0, 1, 0);
const shapes = {
  box: new T.BoxGeometry(2, 2, 2),
  ball: new T.IcosahedronGeometry(1, 1),
  gem: new T.OctahedronGeometry(),
  rock: new T.DodecahedronGeometry(),
  rod: new T.CylinderGeometry(0.82, 1, 1, 8),
  disc: new T.CylinderGeometry(1, 1, 1, 10),
};
type Shape = keyof typeof shapes;
export type ModelPart = "stem" | "leaf" | "flower" | "fruit";
export function kit(root: T.Group, fx: string[] = [], getOrgan?:()=>ModelPart) {
  let batches = new Map<
    string,
    { shape: Shape; matrices: T.Matrix4[]; colors: T.Color[]; organ?: ModelPart }
  >();
  function part(
    shape: Shape,
    c: string,
    p: T.Vector3,
    x: number,
    y = x,
    z = x,
    dir = Y,
    flat = false,
  ) {
    if (fx.includes("crystal") && shape === "ball") shape = "gem";
    const organ=getOrgan?.(), key=organ?organ+":"+shape:shape;
    let b = batches.get(key);
    if (!b) {
      b = { shape, matrices: [], colors: [], organ };
      batches.set(key, b);
    }
    let axis = dir.clone().normalize(),
      rot = new T.Quaternion().setFromUnitVectors(Y, axis);
    if (flat && Math.abs(axis.dot(Y))<.999) {
      let side = new V().crossVectors(axis, Y).normalize();
      rot.setFromRotationMatrix(
        new T.Matrix4().makeBasis(side, axis, new V().crossVectors(side, axis)),
      );
    }
    b.matrices.push(new T.Matrix4().compose(p, rot, new V(x, y, z)));
    b.colors.push(new T.Color(c));
  }
  function rod(a: T.Vector3, b: T.Vector3, w: number, c: string) {
    let d = b.clone().sub(a);
    part("rod", c, a.clone().lerp(b, 0.5), w, d.length(), w, d);
  }
  function finish() {
    for (let { shape, matrices, colors, organ } of batches.values()) {
      let metal = fx.includes("metallic"),
        glow = fx.includes("glow");
      let mesh = new T.InstancedMesh(
        shapes[shape],
        new T.MeshStandardMaterial({
          flatShading: true,
          roughness: metal ? 0.21 : 0.86,
          metalness: metal ? 0.58 : 0,
          emissive: glow ? 0x80501a : 0,
        }),
        matrices.length,
      );
      matrices.forEach((m, i) => {
        mesh.setMatrixAt(i, m);
        mesh.setColorAt(i, colors[i]);
      });
      if(organ)mesh.userData.organ=organ;
      mesh.castShadow = mesh.receiveShadow = true;
      root.add(mesh);
    }
    return root;
  }
  return { part, rod, finish };
}
export function island() {
  let root = new T.Group(),
    { part, rod, finish } = kit(root),
    r = random(411);
  part("disc", "#834c38", new V(0, -0.31, 0), 1.37, 0.32, 1.37);
  part("disc", "#b8784a", new V(0, -0.18, 0), 1.44, 0.24, 1.44);
  part("disc", "#80af49", new V(0, -0.065, 0), 1.48, 0.17, 1.48);
  part("disc", "#acd65c", new V(0, 0.01, 0), 1.45, 0.06, 1.45);
  part("disc", "#875338", new V(0, 0.046, 0), 0.61, 0.05, 0.61);
  for (let i = 0; i < 95; i++) {
    let t = r() * 6.28,
      d = 0.59 + r() * 0.76,
      p = new V(Math.sin(t) * d, 0.045, Math.cos(t) * d);
    if (i < 15) {
      part(
        "rock",
        i % 2 ? "#efcd96" : "#b3ad8c",
        p,
        0.05 + r() * 0.09,
        0.04 + r() * 0.08,
        0.08,
      );
      continue;
    }
    if (i < 29) {
      let q = p.clone().add(new V(0, 0.1 + r() * 0.12, 0));
      rod(p, q, 0.012, "#63953d");
      for (let j = 0; j < 5; j++)
        part(
          "rock",
          i % 3 ? "#fffbea" : "#ff9383",
          q
            .clone()
            .add(
              new V(
                0.046 * Math.cos(j * 1.257),
                0,
                0.046 * Math.sin(j * 1.257),
              ),
            ),
          0.036,
          0.026,
          0.036,
        );
      part("rock", "#ffb524", q.add(new V(0, 0.023, 0)), 0.035);
      continue;
    }
    for (let j = -1; j < 2; j++)
      part(
        "gem",
        i % 2 ? "#73b446" : "#c8e865",
        p,
        0.03,
        0.07 + r() * 0.115,
        0.034,
        new V(j * 0.66, 1, r() - 0.5),
      );
  }
  return finish();
}
/** Connected, seed-stable modular plant. No recipe-, generation- or name-specific mesh. */
export function model(g:Plant["g"], blooming=true, tagOrgans=false){
 if(g.version!==2)throw Error("Unsupported genome");
 let currentOrgan:ModelPart="stem";
 const withOrgan=(organ:ModelPart,fn:()=>void)=>{const prev=currentOrgan;currentOrgan=organ;try{fn()}finally{currentOrgan=prev}};
 const root=new T.Group(), {part,rod,finish}=kit(root,g.effects,tagOrgans?()=>currentOrgan:undefined), r=random(g.seed);
 const f=g.form,v=g.values,h=v.height,w=.042*v.thickness, n=Math.max(1,Math.round(v.branching));
 const green=g.colors[0], wood=f.body==="tree"||f.stem==="woody"||f.stem==="weeping";
 const stem=wood?"#855033":new T.Color(green).multiplyScalar(.72).getStyle();
 const has=(k:"body"|"stem",value:string)=>f[k]===value||g.parentTraits?.some(p=>p[k]===value);
 const base=new V(0,.055,0), ends:{p:T.Vector3;dir:T.Vector3}[]=[];
 let leafIndex=0, flowerIndex=0, fruitIndex=0;
 const choose=(key:"leaf"|"flower"|"fruit",index:number)=>{
  const [a,b]=g.organs[key];
  // Alternate the two gamete modules. If one lacks the organ, retain the
  // other on its sites; the absence allele remains available for recombination.
  return index%2?b:a;
 };
 const tint=(c:string,k:number)=>new T.Color(c).multiplyScalar(k).getStyle();
 function leaf(anchor:T.Vector3,t:number,m:Organ,scale=1){
  if(m.shape==="none")return;
  const size=.22*m.size*scale,dir=new V(Math.cos(t),.22+r()*.2,Math.sin(t)).normalize();
  const tip=anchor.clone().addScaledVector(dir,size*.93);
  const width=size*({needle:.12,blade:.16,oval:.45,heart:.60,lobed:.62,pad:.7,frond:.42}[m.shape]??.46);
  const col=tint(m.color,.83+r()*.23);
  rod(anchor,tip,.012,stem);
  if(m.shape==="frond"){
   for(let j=1;j<=6;j++)for(const sign of [-1,1]){
    const q=anchor.clone().lerp(tip,j/6), d=new V(-dir.z*sign,.25,dir.x*sign).normalize();
    const len=width*(1.2-j*.10);
    part("ball",col,q.clone().addScaledVector(d,len*.75),len*.26,len,.022,d,true);
   }
  }else{
   part("ball",col,tip,width,size,.025+Number(m.shape==="pad")*.055,dir,true);
   if(m.shape==="heart"||m.shape==="lobed")for(const sign of [-1,1]){
    const q=tip.clone().add(new V(-dir.z*sign*width*.6,0,dir.x*sign*width*.6)).addScaledVector(dir,-size*.25);
    part("ball",col,q,width*.52,size*.53,.025,dir,true);
   }
  }
  if(m.pattern==="veins"||m.pattern==="striped"||g.effects.includes("patterned")){
   const end=tip.clone().addScaledVector(dir,size*.73).add(new V(0,.027,0));
   rod(anchor.clone().add(new V(0,.027,0)),end,.009,tint(m.color,1.65));
  }
  if(m.pattern==="dots"||g.effects.includes("patterned"))
   for(let j=0;j<3;j++)part("gem","#ffe9b0",tip.clone().addScaledVector(dir,(j-1)*size*.46).add(new V(0,.028,0)),.017);
 }
 function bloom(p:T.Vector3,dir:T.Vector3,m:Organ){
  if(!blooming||m.shape==="none")return;
  const s=m.size*.78,stemTip=p.clone().addScaledVector(dir,.09*s);
  rod(p,stemTip,.014,stem);
  const normal=new V(dir.x*.4,.65,dir.z*.4+.65).normalize();
  const side=new V().crossVectors(normal,Y).normalize(),up=new V().crossVectors(side,normal).normalize();
  if(m.shape==="spike"){
   const tip=stemTip.clone().add(new V(0,.32*s,0));rod(stemTip,tip,.017,stem);
   for(let j=0;j<Math.min(20,Math.max(8,m.count));j++){
    const a=j*2.4, q=stemTip.clone().lerp(tip,(j+1)/Math.min(20,Math.max(8,m.count))).add(new V(.04*s*Math.cos(a),0,.04*s*Math.sin(a)));
    part("ball",m.color,q,.071*s,.095*s,.071*s,Y);
   }
   return;
  }
  const ray=m.shape==="ray",bell=m.shape==="bell",count=Math.max(4,Math.min(24,Math.round(m.count)));
  const radius=s*(ray?.28:.15);
  for(let j=0;j<count;j++){
   const t=j*2*Math.PI/count, d=side.clone().multiplyScalar(Math.cos(t)).addScaledVector(up,Math.sin(t));
   if(bell)d.addScaledVector(normal,-.65).normalize();
   const c=tint(m.color,j%2?.93:1.04);
   part("ball",c,stemTip.clone().addScaledVector(d,radius),s*(ray?.065:.103),s*(ray?.175:.125),s*.044,d);
  }
  part("ball",ray?"#80512a":"#ffc154",stemTip.clone().addScaledVector(normal,.02),s*(ray?.19:.075),s*.07,s*(ray?.19:.075),normal);
 }
 function fruit(p:T.Vector3,m:Organ){
  if(!blooming||m.shape==="none")return;
  const s=.13*m.size, q=p.clone().add(new V(.07,-s*1.4,.08));rod(p,q,.012,stem);
  if(m.shape==="cluster"){for(let i=0;i<9;i++){
   const t=i*2.4;part("ball",m.color,q.clone().add(new V(Math.cos(t)*s*.63,-i*s*.19,Math.sin(t)*s*.63)),s*.59);
  }return}
  const elongated=m.shape==="pear"||m.shape==="berry";
  part("ball",m.color,q,s,elongated?s*1.32:s*.9,s);
  if(m.shape==="berry"||m.texture==="dotted"||m.texture==="ribbed")for(let j=0;j<9;j++){
   const t=j*2.4;part("gem",tint(m.color,1.5),q.clone().add(new V(Math.cos(t)*s*.91,(j%3-1)*s*.42,Math.sin(t)*s*.91)),.012);
  }
  part("gem",green,q.clone().add(new V(0,s*(elongated?1.28:.88),0)),.085,.027,.08);
 }
 function foliage(a:T.Vector3,b:T.Vector3,t:number,scale=1){
  const count=f.body==="tree"?5:4;
  for(let j=1;j<=count;j++){
   const p=a.clone().lerp(b,j/(count+1)),m=choose("leaf",leafIndex++);
   const angle=t+j*(m.arrangement==="opposite"?Math.PI:m.arrangement==="whorled"?2.094:2.4);
   withOrgan("leaf",()=>{leaf(p,angle,m,scale);
   if(m.arrangement==="opposite")leaf(p,angle+Math.PI,m,scale)});
  }
 }
 function branch(a:T.Vector3,p:T.Vector3,t:number,width:number){
  const dir=p.clone().sub(a).normalize();
  // Every hanging or curling segment begins at an existing branch endpoint.
  if(has("stem","weeping")&&f.body==="tree"){
   const mid=a.clone().lerp(p,.65).add(new V(0,.18*h,0));rod(a,mid,width,stem);rod(mid,p,width*.72,stem);foliage(a,mid,t);foliage(mid,p,t+1);
   const tail=p.clone().add(new V(.13*Math.cos(t),-.37*h,.13*Math.sin(t)));rod(p,tail,width*.46,stem);foliage(p,tail,t+2);ends.push({p:tail,dir:new V(Math.cos(t),.4,Math.sin(t))});
  }else{rod(a,p,width,stem);foliage(a,p,t);ends.push({p,dir});}
 }
 if(f.body==="succulent"){
  const pad=(start:T.Vector3,d:T.Vector3,length:number,width:number)=>{
   const dir=d.clone().normalize(),end=start.clone().addScaledVector(dir,length);
   const center=start.clone().lerp(end,.52);
   part("ball",green,center,width,length*.62,w*2.4,dir,false);
   for(let j=0;j<7;j++){const z=(j%2?1:-1)*w*2;part("gem","#ead59f",center.clone().add(new V(Math.sin(j*2.4)*width*.65,(j/7-.5)*length*.67,z)),.024,.033,.024);}
   foliage(start,end,Math.atan2(d.z,d.x),.78);ends.push({p:end,dir});return end;
  };
  const top=pad(base,Y,h*.58,.28*v.leafSize);
  for(let i=0;i<Math.max(2,n);i++){
   const angle=i*2.4,at=base.clone().lerp(top,.42+.45*(i%3)/2);
   pad(at,new V(Math.cos(angle)*.65,1,Math.sin(angle)*.65),h*.43,.19*v.leafSize);
  }
 }else if(f.body==="fern"||f.body==="grass"){
  for(let i=0;i<Math.max(n+2,5);i++){
   const t=i*2.4,dir=new V(Math.cos(t)*.73,1,Math.sin(t)*.73).normalize();
   const end=base.clone().addScaledVector(dir,h*.86),mid=base.clone().lerp(end,.55).add(new V(0,.13*h,0));
   rod(base,mid,w*.52,stem);rod(mid,end,w*.36,stem);foliage(base,mid,t,.82);foliage(mid,end,t,.85);
   ends.push({p:end,dir});
  }
 }else{
  let trunkTop=base.clone().add(new V(0,h*.9,0));
  if(f.body==="vine"||f.stem==="twining"){
   let prev=base;
   for(let i=1;i<=8;i++){const t=i*.83,p=new V(.15*Math.sin(t),h*i/8,.15*Math.cos(t));rod(prev,p,w,stem);foliage(prev,p,t,.8);prev=p}
   trunkTop=prev;
  }else if(f.body!=="shrub")rod(base,trunkTop,w*(wood?2:1),stem);
  if(f.body!=="shrub")ends.push({p:trunkTop,dir:Y});
  for(let i=0;i<n;i++){
   const t=i*2.4,wide=f.body==="tree"?.49:f.body==="vine"?.39:.36;
   const a=f.body==="shrub"?base:base.clone().lerp(trunkTop,.23+.5*(i%4)/3);
   const p=new V(Math.cos(t)*wide*(.8+r()*.25),h*(.67+r()*.29),Math.sin(t)*wide*(.8+r()*.25));
   branch(a,p,t,w*(wood?.9:.52));
   // A succulent ancestry remains physically evident even if the woody/tree
   // body allele dominates: fleshy stem pads grow directly on its branches.
   if(has("body","succulent")&&i%2===0){const d=p.clone().sub(a).normalize(),center=a.clone().lerp(p,.73);part("ball",green,center,.13,.23,w*1.7,d);}
  }
 }
 // Organ placement follows actual connected endpoints; both inherited modules
 // get sites even for a one-stem plant. Their sizes/petal counts are genetic.
 for(let i=0;i<ends.length;i++){
  const {p,dir}=ends[i];
  withOrgan("flower",()=>bloom(p,dir,choose("flower",flowerIndex++)));
  if(i%2===0||ends.length<3)withOrgan("fruit",()=>fruit(p,choose("fruit",fruitIndex++)));
 }
 // Some genomes express a leafy organ on an otherwise bare/padded stem.
 // Use the other module when the alternating placement had only a single site.
 if(ends.length===1){const {p,dir}=ends[0];withOrgan("flower",()=>bloom(p,dir,g.organs.flower[1]));withOrgan("fruit",()=>fruit(p,g.organs.fruit[1]));}
 return finish();
}
