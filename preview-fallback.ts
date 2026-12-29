import * as T from "three";
import {model,island,kit} from "./model";
import type {Garden} from "./game";
import {stage} from "./game";
import {landscape,type Picker} from "./view";
import type {Genome} from "./genetics";
import { MapCamera, attachMapGestures, plotAt } from "./map-camera";
const V=T.Vector3;
function paint(ctx:CanvasRenderingContext2D,scene:T.Group,camera:T.OrthographicCamera,width:number,height:number,land=false){
 scene.updateMatrixWorld(true);
 type Tri={z:number;points:number[];color:string;layer:number};
 const tris:Tri[]=[];const m=new T.Matrix4(),world=new T.Matrix4(),a=new V(),b=new V(),c=new V(),normal=new V(),q=new V(),color=new T.Color(),shade=new T.Color(),light=new V(-.4,.85,.42).normalize();
 scene.traverse(o=>{
  if(!(o instanceof T.InstancedMesh))return;
  const pos=o.geometry.getAttribute("position"),idx=o.geometry.index,count=idx?idx.count:pos.count;
  for(let j=0;j<o.count;j++){
   o.getMatrixAt(j,m);world.multiplyMatrices(o.matrixWorld,m);o.getColorAt(j,color);
   if(o.userData.fogTile){
    q.setFromMatrixPosition(world).project(camera);
    const rx=3/(camera.right-camera.left)*2,ry=3/(camera.top-camera.bottom)*2;
    if(q.x+rx< -1||q.x-rx>1||q.y+ry< -1||q.y-ry>1)continue;
    if(rx*width<13&&ry*height<13){
     const corners=[[-1.06,-1.15],[1.06,-1.15],[1.06,1.15],[-1.06,1.15]].map(([x,z])=>new V(x,.24,z).applyMatrix4(world).project(camera));
     for(const [i,j,k] of [[0,1,2],[0,2,3]]){const a=corners[i],b=corners[j],c=corners[k];tris.push({layer:1,z:(a.z+b.z+c.z)/3,points:[(a.x+1)*width/2,(1-a.y)*height/2,(b.x+1)*width/2,(1-b.y)*height/2,(c.x+1)*width/2,(1-c.y)*height/2],color:color.getStyle()})}
     continue;
    }
   }
   for(let i=0;i<count;i+=3){
    a.fromBufferAttribute(pos,idx?idx.getX(i):i).applyMatrix4(world);b.fromBufferAttribute(pos,idx?idx.getX(i+1):i+1).applyMatrix4(world);c.fromBufferAttribute(pos,idx?idx.getX(i+2):i+2).applyMatrix4(world);
    normal.subVectors(b,a).cross(q.subVectors(c,a)).normalize();q.copy(camera.position).sub(a);if(normal.dot(q)<0)continue;
    shade.copy(color).multiplyScalar(.68+.37*Math.max(0,normal.dot(light)));
    const layer=land&&Math.max(a.y,b.y,c.y)<-.9?0:1;
    a.project(camera);b.project(camera);c.project(camera);
    if(Math.min(a.x,b.x,c.x)>1||Math.max(a.x,b.x,c.x)<-1||Math.min(a.y,b.y,c.y)>1||Math.max(a.y,b.y,c.y)<-1)continue;
    tris.push({layer,z:(a.z+b.z+c.z)/3,points:[(a.x+1)*width/2,(1-a.y)*height/2,(b.x+1)*width/2,(1-b.y)*height/2,(c.x+1)*width/2,(1-c.y)*height/2],color:shade.getStyle()});
   }
  }
  o.dispose();(o.material as T.Material).dispose();
 });
 tris.sort((a,b)=>a.layer-b.layer||b.z-a.z);
 for(const t of tris){const p=t.points;ctx.beginPath();ctx.moveTo(p[0],p[1]);ctx.lineTo(p[2],p[3]);ctx.lineTo(p[4],p[5]);ctx.closePath();ctx.fillStyle=t.color;ctx.strokeStyle=t.color;ctx.lineWidth=.5;ctx.fill();ctx.stroke()}
}
function cameraFor(width:number,height:number,k:number,targetY=0){
 const a=width/height;const camera=new T.OrthographicCamera(-k*a,k*a,k,-k,.1,250);
 camera.position.set(0,49,61);camera.lookAt(0,targetY,0);camera.updateProjectionMatrix();camera.updateMatrixWorld();return camera;
}
const thumbs=new Map<string,string>();
export function specimenThumbnail(canvas:HTMLCanvasElement,g:Genome){
 canvas.width=160;canvas.height=160;const c=canvas.getContext("2d")!;
 const old=thumbs.get(g.id);
 if(old){const image=new Image();image.onload=()=>c.drawImage(image,0,0);image.src=old;return;}
 const group=new T.Group(),p=model(g,true);const box=new T.Box3().setFromObject(p),size=box.getSize(new V()),center=box.getCenter(new V());
 p.position.sub(center);p.rotation.y=-.35;group.add(p);
 paint(c,group,cameraFor(160,160,Math.max(size.x,size.y,size.z)*.69),160,160);
 if(thumbs.size>=96)thumbs.delete(thumbs.keys().next().value!);
 thumbs.set(g.id,canvas.toDataURL());
}
export function softwareView(original:HTMLCanvasElement,tap:(i:number)=>void,harvest:(i:number)=>void){
 const canvas=original.cloneNode(false) as HTMLCanvasElement;original.replaceWith(canvas);
 const ctx=canvas.getContext("2d")!;
 let current:{s:Garden;sel:number;cols:number;previewId:string|string[];picker?:Picker}|undefined;
 const orbit=new MapCamera(),specimenOrbit=new MapCamera();
 let points:T.Vector3[]=[],world=new T.Group(),camera=new T.OrthographicCamera(),W=1,D=1;
 function draw(){
  if(!current)return;const {s,sel,cols,previewId,picker}=current;
  const width=canvas.clientWidth,height=canvas.clientHeight;if(!width||!height)return;
  const dpr=Math.min(devicePixelRatio,1.5);canvas.width=width*dpr;canvas.height=height*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height);
  const scene=new T.Group(),compare=Array.isArray(previewId);let pts:T.Vector3[]=[];let currentFog:ReturnType<typeof landscape>["fog"]|undefined;
  if(previewId){
   const ids=compare?previewId:[previewId as string];
   ids.forEach((id,i)=>{const x=compare?(i===0?-1.5:1.5):0,p=model(s.plants[id].g,true),ground=island();p.position.x=ground.position.x=x;scene.add(p,ground)});
  }else{
   const l=landscape(s,sel,cols,picker);pts=l.points;scene.add(l.ground);W=l.W;D=l.D;currentFog=l.fog;
   s.plots.forEach((b,i)=>{if(!b.id)return;const st=stage(b),g=s.plants[b.id].g;if(st<2){const p=new T.Group(),{part,finish}=kit(p);part("rock",st?"#5b9c43":"#ffe3ac",new V(0,.13,0),.18,.16,.15);if(st)part("ball",g.colors[0],new V(.1,.3,0),.13,.29,.09);finish();p.position.copy(pts[i]);scene.add(p);return;}
    const p=model(g,st===4);p.position.copy(pts[i]);const size=new T.Box3().setFromObject(p).getSize(new V());p.scale.setScalar(Math.min([0,0,.45,.73,.85][st],1.77/Math.max(size.x,size.z,.01)));scene.add(p);
   });scene.position.set(0,-1.02,0);
  }
  (previewId?specimenOrbit:orbit).apply(camera,width,height,W,D,!!previewId,compare,document.body.dataset.garden==="true");currentFog?.update(camera,scene.position.y);scene.updateMatrixWorld(true);
  world=scene;points=pts;canvas.dataset.plotPositions=JSON.stringify(pts.map(pt=>{const q=scene.localToWorld(pt.clone()).project(camera);return [(q.x+1)/2,(1-q.y)/2]}));
  paint(ctx,scene,camera,width,height,!previewId);
 }
 new ResizeObserver(draw).observe(canvas);
 let lastTap=-1,lastTapAt=0,frame=0;
 const scheduleDraw=()=>{if(!frame)frame=requestAnimationFrame(()=>{frame=0;draw()})};
 const scale=(d:number)=>{(current?.previewId?specimenOrbit:orbit).scale(d);scheduleDraw()};
 attachMapGestures(canvas,{
   get camera(){return current?.previewId?specimenOrbit:orbit},
   changed:scheduleDraw,
   pan:(dx,dy)=>{if(!current?.previewId)orbit.pan(dx,dy,camera,canvas.clientHeight,W,D)},
   tap:(x,y)=>{
     if(current?.previewId)return;
     const best=plotAt(canvas,camera,world,points,x,y);
     if(best>=0){const now=performance.now(),double=!current?.picker&&lastTap===best&&now-lastTapAt<350;lastTap=double?-1:best;lastTapAt=now;if(double)harvest(best);else tap(best)}else lastTap=-1;
   }
 });
 let keyboardPlot=0;canvas.onkeydown=e=>{if(["+","=","-","Home"].includes(e.key)){e.preventDefault();if(e.key==="Home"){(current?.previewId?specimenOrbit:orbit).reset();scheduleDraw()}else scale(e.key==="-"?1/1.3:1.3);return;}if(current?.previewId)return;if(e.key==="Enter"||e.key===" "){e.preventDefault();tap(keyboardPlot)}else if(e.key.startsWith("Arrow")){e.preventDefault();keyboardPlot=Math.max(0,Math.min(points.length-1,keyboardPlot+(e.key==="ArrowRight"||e.key==="ArrowDown"?1:-1)));tap(keyboardPlot)}};
 return(s:Garden,sel:number,cols:number,_animate=-1,previewId:string|string[]="",picker?:Picker)=>{if(!!current?.previewId!==!!previewId||Array.isArray(current?.previewId)!==Array.isArray(previewId))specimenOrbit.reset();current={s,sel,cols,previewId,picker};draw()};
}
