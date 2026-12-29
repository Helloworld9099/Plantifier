import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/** The same world-grid dimensions as the garden plots, never rescaled. */
export const FOG_TILE_WIDTH=2.12, FOG_TILE_DEPTH=2.3;
const CHUNK=10;
const V=T.Vector3;
const MID_Y=-.13;
const white=new T.Color("#d0dae4");
// One identical cloud cluster per grid square. Overlapping soft puffs
// form a single instance; all dimensions are normalized to one cell.
const puff=(x:number,y:number,z:number,rx:number,ry:number,rz:number,detail=1)=>
 new T.IcosahedronGeometry(1,detail).scale(rx,ry,rz).translate(x,y,z);
// Opaque cloud floor follows the exact cell boundaries. Every border
// vertex is at the same height, so adjacent cells meet without green
// corners or seams. Keep a gently raised top and soft puffs within it.
const blanket=new T.PlaneGeometry(FOG_TILE_WIDTH,FOG_TILE_DEPTH,6,6).rotateX(-Math.PI/2);
const blanketPosition=blanket.getAttribute("position");
for(let i=0;i<blanketPosition.count;i++){
 const x=blanketPosition.getX(i),z=blanketPosition.getZ(i);
 const u=x/FOG_TILE_WIDTH+.5,v=z/FOG_TILE_DEPTH+.5;
 blanketPosition.setY(i,.24+.07*Math.sin(Math.PI*u)*Math.sin(Math.PI*v));
}
blanket.computeVertexNormals();
const floor=blanket.toNonIndexed();blanket.dispose();
const puffs=[
 floor,
 puff(0,.19,0,1.06,.19,1.15),
 puff(-.40,.29,.09,.66,.28,.86),
 puff(.40,.26,.09,.66,.29,.86),
 puff(0,.36,-.24,.65,.36,.89)
];
const cloudGeometry=mergeGeometries(puffs)!;
puffs.forEach(p=>p.dispose());
cloudGeometry.computeBoundingBox();
const tileBounds=cloudGeometry.boundingBox!.getSize(new V());
cloudGeometry.scale(FOG_TILE_WIDTH/tileBounds.x,1,FOG_TILE_DEPTH/tileBounds.z);
cloudGeometry.computeBoundingSphere();

export function isOwnedFogCell(row:number,col:number,rows:number,cols:number,count:number){
 return row>=0&&col>=0&&row<rows&&col<cols&&row*cols+col<count;
}

/** Grid coordinates are anchored to the plots, including the partly owned last row.
 * Only chunks which can be seen by the current camera are created; no coarse
 * larger cloud meshes are used at the horizon. */
export function tiledFog(root:T.Group,W:number,D:number,rows:number,cols:number,count:number,extent:number){
 const fog=new T.Group();root.add(fog);
 const chunks=new Map<string,T.InstancedMesh<T.BufferGeometry,T.MeshStandardMaterial>|null>(),m=new T.Matrix4(),planeRay=new T.Raycaster();
 const minCol=Math.floor((-extent+W)/FOG_TILE_WIDTH),maxCol=Math.ceil((extent+W)/FOG_TILE_WIDTH)-1;
 const minRow=Math.floor((-extent+D)/FOG_TILE_DEPTH),maxRow=Math.ceil((extent+D)/FOG_TILE_DEPTH)-1;
 const div=(a:number)=>Math.floor(a/CHUNK);
 function update(camera:T.OrthographicCamera,worldY:number){
  camera.updateMatrixWorld(true);
  // Intersect all four view corners with the top and bottom of the cloud
  // slab. This includes the opposite horizon when the view is tilted low.
  let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;
  for(const x of [-1,1])for(const z of [-1,1]){
   planeRay.setFromCamera(new T.Vector2(x,z),camera);
   const {origin,direction}=planeRay.ray;
   for(const level of [worldY+MID_Y-.4,worldY+MID_Y+.78]){
    const t=(level-origin.y)/direction.y,p=origin.clone().addScaledVector(direction,t);
    x0=Math.min(x0,p.x);x1=Math.max(x1,p.x);z0=Math.min(z0,p.z);z1=Math.max(z1,p.z);
   }
  }
  const loC=div(Math.max(minCol,Math.floor((x0+W)/FOG_TILE_WIDTH)-1)),hiC=div(Math.min(maxCol,Math.floor((x1+W)/FOG_TILE_WIDTH)+1));
  const loR=div(Math.max(minRow,Math.floor((z0+D)/FOG_TILE_DEPTH)-1)),hiR=div(Math.min(maxRow,Math.floor((z1+D)/FOG_TILE_DEPTH)+1));
  const keep=new Set<string>();
  for(let cr=loR;cr<=hiR;cr++)for(let cc=loC;cc<=hiC;cc++){
   const key=cr+":"+cc;keep.add(key);
   if(chunks.has(key))continue;
   const cells:number[][]=[];
   for(let row=Math.max(cr*CHUNK,minRow);row<=Math.min((cr+1)*CHUNK-1,maxRow);row++)
    for(let col=Math.max(cc*CHUNK,minCol);col<=Math.min((cc+1)*CHUNK-1,maxCol);col++)
     if(!isOwnedFogCell(row,col,rows,cols,count))cells.push([row,col]);
   // Remember empty chunks as well: no cloud may overlie an owned plot.
   if(!cells.length){chunks.set(key,null);continue;}
   const mesh=new T.InstancedMesh(cloudGeometry,new T.MeshStandardMaterial({color:0xffffff,roughness:.95,flatShading:false,emissive:0xc9d9ea,emissiveIntensity:.06}),cells.length);
   mesh.userData.fogTile=true;
   cells.forEach(([row,col],i)=>{
    mesh.setMatrixAt(i,m.makeTranslation((col+.5)*FOG_TILE_WIDTH-W,MID_Y,(row+.5)*FOG_TILE_DEPTH-D));
    mesh.setColorAt(i,white);
   });
   mesh.computeBoundingSphere();fog.add(mesh);
   chunks.set(key,mesh);
  }
  for(const [key,mesh] of chunks)if(!keep.has(key)){if(mesh){fog.remove(mesh);mesh.dispose();mesh.material.dispose();}chunks.delete(key);}
 }
 return {update};
}
