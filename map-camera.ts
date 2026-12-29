import * as T from "three";

/** Independent orbit state, in radians; world coordinates never rotate. */
export class MapCamera {
  yaw=.085;
  pitch=Math.atan2(49,61);
  zoom=1;
  readonly target=new T.Vector3();
  reset(){this.yaw=.085;this.pitch=Math.atan2(49,61);this.zoom=1;this.target.set(0,0,0);}
  orbit(dx:number,dy:number){
    this.yaw-=dx*.009;
    this.pitch=T.MathUtils.clamp(this.pitch+dy*.008,.22,Math.PI/2-.025);
  }
  scale(factor:number){this.zoom=T.MathUtils.clamp(this.zoom*factor,.55,12)}
  pan(dx:number,dy:number,camera:T.OrthographicCamera,height:number,W:number,D:number){
    const unit=(camera.top-camera.bottom)/Math.max(1,height);
    const right=new T.Vector3(Math.cos(this.yaw),0,-Math.sin(this.yaw));
    const back=new T.Vector3(Math.sin(this.yaw),0,Math.cos(this.yaw));
    this.target.addScaledVector(right,-dx*unit).addScaledVector(back,-dy*unit/Math.sin(this.pitch));
    this.target.x=T.MathUtils.clamp(this.target.x,-W-8,W+8);
    this.target.z=T.MathUtils.clamp(this.target.z,-D-8,D+8);
  }
  apply(camera:T.OrthographicCamera,width:number,height:number,W:number,D:number,preview:boolean,compare:boolean,garden:boolean){
    const a=width/height;
    // Preserve the initial whole-garden framing while allowing the view to
    // orbit freely about its current, panned center.
    const k=(preview?Math.max(2.37,(compare?3.25:1.8)/a):Math.max((W+1.5)/(a*(garden&&a>1.1?.65:1)),D*.7+2.1))/this.zoom;
    const verticalOffset=!preview&&garden&&a<1?-.23*k:0;
    Object.assign(camera,{left:-k*a,right:k*a,top:k+verticalOffset,bottom:-k+verticalOffset,far:500});
    const radius=170;
    camera.position.set(radius*Math.cos(this.pitch)*Math.sin(this.yaw),radius*Math.sin(this.pitch),radius*Math.cos(this.pitch)*Math.cos(this.yaw)).add(this.target);
    camera.lookAt(this.target);camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  }
}
type Gestures={camera:MapCamera;changed:()=>void;pan:(dx:number,dy:number)=>void;tap:(x:number,y:number)=>void};
export function attachMapGestures(canvas:HTMLCanvasElement,handlers:Gestures){
  const pointers=new Map<number,T.Vector2>();
  let moved=0, multi=false;
  const pair=()=>Array.from(pointers.values()).slice(0,2);
  canvas.onwheel=e=>{e.preventDefault();handlers.camera.scale(Math.exp(-e.deltaY*.001));handlers.changed()};
  canvas.onpointerdown=e=>{
    if(!pointers.size){moved=0;multi=false;}else{multi=true;}
    canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,new T.Vector2(e.clientX,e.clientY));
  };
  canvas.onpointermove=e=>{
    const p=pointers.get(e.pointerId);if(!p)return;
    const dx=e.clientX-p.x,dy=e.clientY-p.y;moved+=Math.hypot(dx,dy);
    const before=pair(),dist=before.length===2?before[0].distanceTo(before[1]):0;
    const center=dist?before[0].clone().add(before[1]).multiplyScalar(.5):null;
    p.set(e.clientX,e.clientY);
    if(center&&dist>2&&pointers.size===2){
      const [a,b]=pair(),c=a.clone().add(b).multiplyScalar(.5);
      handlers.pan(c.x-center.x,c.y-center.y);
      handlers.camera.scale(a.distanceTo(b)/dist);handlers.changed();
    }else if(pointers.size===1&&!multi&&moved>5){
      handlers.camera.orbit(dx,dy);handlers.changed();
    }
  };
  const cancel=(e:PointerEvent)=>{pointers.delete(e.pointerId);multi=true;};
  canvas.onpointercancel=canvas.onlostpointercapture=cancel;
  canvas.onpointerup=e=>{
    const valid=pointers.has(e.pointerId)&&!multi&&moved<=5;
    pointers.delete(e.pointerId);
    if(valid)handlers.tap(e.clientX,e.clientY);
  };
  return pointers;
}
export function plotAt(canvas:HTMLCanvasElement,camera:T.OrthographicCamera,world:T.Group,points:T.Vector3[],x:number,y:number){
  const r=canvas.getBoundingClientRect(),ray=new T.Raycaster();
  world.updateMatrixWorld(true);camera.updateMatrixWorld(true);
  ray.setFromCamera(new T.Vector2((x-r.left)/r.width*2-1,1-(y-r.top)/r.height*2),camera);
  const p=ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),-(world.position.y+.39)),new T.Vector3());
  if(!p)return -1;
  world.worldToLocal(p);
  return points.findIndex(q=>Math.abs(q.x-p.x)<1.06&&Math.abs(q.z-p.z)<1.14);
}
