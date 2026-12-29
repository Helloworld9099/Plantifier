import * as T from "three";
import {model,island} from "./model";
import type {Garden} from "./game";
import {stage} from "./game";
/** Static software fallback for devices without WebGL. Draw the same instanced
 * low-poly meshes, projected and depth-sorted; do not substitute icons. */
export function softwareView(original:HTMLCanvasElement){
 const canvas=original.cloneNode(false) as HTMLCanvasElement;
 original.replaceWith(canvas);
 const ctx=canvas.getContext("2d")!;
 let current:{s:Garden;sel:number;previewId:string|string[]}|undefined;
 let angle=-.085,zoom=1;
 function draw(){
  if(!current)return;
  const {s,sel,previewId}=current;
  const width=canvas.clientWidth,height=canvas.clientHeight;if(!width||!height)return;
  const dpr=Math.min(devicePixelRatio,1.5);canvas.width=width*dpr;canvas.height=height*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height);
  const compare=Array.isArray(previewId),ids=compare?previewId:previewId?[previewId]:[s.plots[sel]?.id];
  const camera=new T.OrthographicCamera(-1,1,1,-1,.1,100);
  const scene=new T.Group();
  const aspect=width/height, k=Math.max(2.2,(compare?3.1:1.65)/aspect)/zoom;
  Object.assign(camera,{left:-k*aspect,right:k*aspect,top:k,bottom:-k});camera.position.set(0,8,11);camera.lookAt(0,1.0,0);camera.updateProjectionMatrix();camera.updateMatrixWorld();
  for(const [i,id] of ids.entries()){
   const x=compare?(i===0?-1.42:1.42):0;
   const ground=island();ground.position.x=x;ground.scale.setScalar(compare?.75:.88);scene.add(ground);
   if(id&&s.plants[id]&&(previewId||stage(s.plots[sel])>=2)){
    const p=model(s.plants[id].g,!!previewId||stage(s.plots[sel])>=3);
    p.position.x=x;p.rotation.y=angle;p.scale.setScalar(compare?.91:1);scene.add(p);
   }
  }
  scene.updateMatrixWorld(true);
  type Tri={z:number;points:number[];color:string};
  const tris:Tri[]=[];const m=new T.Matrix4(),world=new T.Matrix4(),a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),normal=new T.Vector3(),q=new T.Vector3(),color=new T.Color(),shade=new T.Color(),light=new T.Vector3(-.4,.85,.42).normalize();
  scene.traverse(o=>{
   if(!(o instanceof T.InstancedMesh))return;
   const pos=o.geometry.getAttribute("position"),idx=o.geometry.index, count=idx?idx.count:pos.count;
   for(let j=0;j<o.count;j++){
    o.getMatrixAt(j,m);world.multiplyMatrices(o.matrixWorld,m);o.getColorAt(j,color);
    for(let i=0;i<count;i+=3){
     a.fromBufferAttribute(pos,idx?idx.getX(i):i).applyMatrix4(world);
     b.fromBufferAttribute(pos,idx?idx.getX(i+1):i+1).applyMatrix4(world);
     c.fromBufferAttribute(pos,idx?idx.getX(i+2):i+2).applyMatrix4(world);
     normal.subVectors(b,a).cross(q.subVectors(c,a)).normalize();
     q.copy(camera.position).sub(a);if(normal.dot(q)<0)continue;
     const v=.68+.37*Math.max(0,normal.dot(light));
     shade.copy(color).multiplyScalar(v);
     a.project(camera);b.project(camera);c.project(camera);
     tris.push({z:(a.z+b.z+c.z)/3,points:[(a.x+1)*width/2,(1-a.y)*height/2,(b.x+1)*width/2,(1-b.y)*height/2,(c.x+1)*width/2,(1-c.y)*height/2],color:shade.getStyle()});
    }
   }
   o.dispose();(o.material as T.Material).dispose();
  });
  tris.sort((a,b)=>b.z-a.z);
  for(const t of tris){const p=t.points;ctx.beginPath();ctx.moveTo(p[0],p[1]);ctx.lineTo(p[2],p[3]);ctx.lineTo(p[4],p[5]);ctx.closePath();ctx.fillStyle=t.color;ctx.strokeStyle=t.color;ctx.lineWidth=.5;ctx.fill();ctx.stroke()}
 }
 new ResizeObserver(draw).observe(canvas);
 let start=0;
 canvas.onpointerdown=e=>{start=e.clientX;canvas.setPointerCapture(e.pointerId)};
 canvas.onpointerup=e=>{angle+=(e.clientX-start)*.012;draw()};
 document.getElementById("plus")!.onclick=()=>{zoom=Math.min(2.5,zoom*1.2);draw()};
 document.getElementById("minus")!.onclick=()=>{zoom=Math.max(.6,zoom/1.2);draw()};
 document.getElementById("fit")!.onclick=()=>{zoom=1;angle=-.085;draw()};
 return (s:Garden,sel:number,_cols:number,_animate=-1,previewId:string|string[]="")=>{current={s,sel,previewId};draw()};
}
