import * as T from "three";
import { kit, model, island } from "./model";
import { random } from "./genetics";
import { stage, type Garden } from "./game";
import { MapCamera, attachMapGestures, plotAt } from "./map-camera";
const V = T.Vector3;
export type Picker = {selected:number[];eligible:boolean[]};
export function landscape(s: Garden, selected: number, cols: number, picker?:Picker) {
  const root = new T.Group(),
    { part, finish } = kit(root),
    r = random(27),
    rows = Math.ceil(s.plots.length / cols);
  const W = cols * 1.06,
    D = rows * 1.15,
    points: T.Vector3[] = [];
  const box = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: string,
  ) => part("box", c, new V(x, y, z), w, h, d);
  const turf =
    s.paint === "Peach"
      ? "#f8be87"
      : s.paint === "Twilight"
        ? "#7fb4b1"
        : "#a5cb60";
  // The purchased garden is a clearing within a continuous landscape.
  // Coarse cloud tiles cover the outer world, finer tiles fill its boundaries
  // and the unpurchased cells in a partially filled final row.
  const extent=Math.max(W,D)*5+100, distant=random(173);
  const fog=new T.Group(),fogKit=kit(fog);
  box(0,-.55,0,extent,.27,extent,"#83a95f");
  function cloud(x:number,z:number,rx:number,rz:number,edge=false){
    const y=edge?-.14:.68+distant()*.15, depth=edge?.19:Math.min(1.55,.52+Math.min(rx,rz)*.12);
    // A continuous soft blanket with smaller overlapping puffs; its raised
    // edges reveal the land underneath without leaving forgotten empty tiles.
    fogKit.part("ball","#a9b7c7",new V(x,y,z),rx*(edge?1.04:1.28),depth,rz*(edge?1.04:1.28));
    for(let i=0;i<3;i++)
      fogKit.part("ball",i===0?"#becbd7":"#d0dae4",new V(x+(i-1)*rx*(edge?.31:.53),y+(edge?.1:.4)+distant()*(edge?.06:.18),z+(distant()-.5)*rz*(edge?.08:.3)),rx*(edge?.68:.89),depth*1.15,rz*(edge?.93:.96));
  }
  // Surround every plot-edge square, including unpurchased final-row cells.
  for(let row=-2;row<rows+2;row++)for(let col=-2;col<cols+2;col++){
    if(row>=0&&col>=0&&row<rows&&col<cols&&row*cols+col<s.plots.length)continue;
    const edge=row>=-1&&row<=rows&&col>=-1&&col<=cols;
    cloud((col+.5)*2.12-W,(row+.5)*2.3-D,1.05,1.14,edge);
  }
  // An adaptive, larger scale outer blanket. Four rectangular bands extend
  // to the visible horizon even in wide landscape and fully zoomed-out views.
  const X=W+4.24,Z=D+4.6;
  function band(x0:number,x1:number,z0:number,z1:number){
    const step=Math.max(6,extent/12), nx=Math.ceil((x1-x0)/step),nz=Math.ceil((z1-z0)/step);
    const rx=(x1-x0)/nx/2,rz=(z1-z0)/nz/2;
    for(let row=0;row<nz;row++)for(let col=0;col<nx;col++)
      cloud(x0+(2*col+1)*rx,z0+(2*row+1)*rz,rx,rz);
  }
  band(-extent,-X,-extent,extent);band(X,extent,-extent,extent);
  band(-X,X,-extent,-Z);band(-X,X,Z,extent);
  fogKit.finish();
  fog.traverse(o=>{if(o instanceof T.InstancedMesh){o.material.flatShading=false;o.material.emissive.set("#c9d9ea");o.material.emissiveIntensity=.06;}});
  root.add(fog);
  box(0, -0.41, 0, W + 0.64, 0.29, D + 0.78, "#986032");
  box(0, -0.12, 0, W + 0.73, 0.18, D + 0.86, turf);
  for (let j = 0; j < 2; j++)
    box(0, 0.45 + j * 0.38, -D - 0.43, W + 0.45, 0.072, 0.075, "#ffedbe");
  for (let i = 0; i <= cols * 2; i++)
    box(i * 1.06 - W, 0.47, -D - 0.43, 0.091, 0.49, 0.1, "#fff0c8");
  for (let j = 0; j < cols * 12; j++) {
    let x = (r() - 0.5) * 2 * (W + 0.5),
      z = r() > 0.35 ? D + 0.13 + r() * 0.57 : -D - 0.19;
    if (j % 5 === 0)
      part("rock", "#e7c792", new V(x, 0.08, z), 0.23, 0.07, 0.18);
    else {
      part("gem", "#6ba74b", new V(x, 0.15, z), 0.087, 0.18, 0.09);
      part("ball", j % 3 ? "#fff6ca" : "#ff8e75", new V(x, 0.32, z), 0.08);
    }
  }
  s.plots.forEach((b, i) => {
    let x = (i % cols) * 2.12 - W + 1.06,
      z = Math.floor(i / cols) * 2.3 - D + 1.15;
    points.push(new V(x, 0.39, z));
    const chosen=picker?picker.selected.includes(i):i===selected;
    if (chosen) box(x, 0.126, z, 1.033, 0.045, 1.04, "#ffe978");
    let border = chosen ? "#ffca51" : picker ? picker.eligible[i]?"#90c765":"#a29a89" : "#d99a5e";
    box(x, 0.24, z, 0.94, 0.14, 0.94, "#935632");
    box(
      x,
      0.36,
      z,
      0.9,
      0.055,
      0.9,
      b.habitat === "Pond"
        ? "#62bfd3"
        : b.soil === "sand"
          ? "#d59e62"
          : b.compost
            ? "#583524"
            : b.water > 12
              ? "#815036"
              : "#ac7350",
    );
    for (let d of [-1, 1]) {
      box(x + d * 0.922, 0.37, z, 0.057, 0.116, 0.98, border);
      box(x, 0.37, z + d * 0.922, 0.87, 0.116, 0.057, border);
      for (let k of [-1, 1])
        box(x + 0.89 * d, 0.345, z + 0.89 * k, 0.09, 0.182, 0.09, "#be7641");
    }
    for (let k = 0; k < (s.plots.length>180?2:s.plots.length>60?6:15); k++)
      part(
        "rock",
        k % 2 ? "#a96d40" : "#633d2d",
        new V(x + r() * 1.6 - 0.8, 0.42, z + r() * 1.6 - 0.8),
        0.085,
        0.04,
        0.08,
      );
    if (!b.id) {
      box(x, 0.45, z, 0.3, 0.022, 0.06, "#ffdda0");
      box(x, 0.45, z, 0.06, 0.022, 0.3, "#ffdda0");
    }
    if (b.decor) {
      let a = x + 0.65,
        d = z + 0.62;
      if (b.decor === "Bee box")
        for (let j = 0; j < 4; j++)
          box(
            a,
            0.51 + j * 0.12,
            d,
            0.21,
            0.06,
            0.2,
            j % 2 ? "#ffc741" : "#6d3c23",
          );
      if (b.decor === "Lantern") {
        box(a, 0.81, d, 0.04, 0.44, 0.04, "#693e32");
        box(a, 1.26, d, 0.16, 0.19, 0.16, "#ffe478");
        box(a, 1.48, d, 0.2, 0.045, 0.2, "#875234");
      }
      if (b.decor === "Butterfly bush")
        for (let j = 0; j < 6; j++)
          part(
            "rock",
            j % 2 ? "#d289e9" : "#619b49",
            new V(a + r() * 0.3 - 0.15, 0.55 + r() * 0.31, d),
            0.15,
          );
      if (b.decor === "Mushrooms")
        for (let j = 0; j < 2; j++) {
          box(a - j * 0.34, 0.56, d, 0.07, 0.16, 0.07, "#fff0c8");
          part("ball", "#fa6246", new V(a - j * 0.34, 0.74, d), 0.2, 0.14, 0.2);
        }
    }
    if (b.habitat !== "Garden")
      box(
        x,
        0.53,
        z - 0.86,
        0.65,
        0.09,
        0.05,
        (
          {
            Greenhouse: "#91f5e3",
            Orchard: "#ff9966",
            Exotic: "#ad75ce",
            Pond: "#70cef9",
            Forest: "#315d3b",
          } as Record<string, string>
        )[b.habitat],
      );
  });
  return { ground: finish(), points, W, D };
}
export function view(canvas: HTMLCanvasElement, tap: (i: number) => void, harvest:(i:number)=>void) {
  let renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true }),
    scene = new T.Scene(),
    cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 180),
    world = new T.Group();
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
  world.position.set(0,-1.02,0);
  scene.add(world, new T.HemisphereLight(0xfffbed, 0xffdabe, 1.77));
  let sun = new T.DirectionalLight(0xfff2cd, 2.05);
  sun.position.set(-5, 12, 6);
  scene.add(sun);
  let preview = false, comparison=false;
  let pts: T.Vector3[] = [],
    plants: T.Group[] = [],
    orbit = new MapCamera(),
    specimenOrbit = new MapCamera(),
    W = 1,
    D = 1,
    focus = 0,
    start = 0,
    changed = -1;
  let projectionDirty=true;
  function resize() {
    let w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    (preview?specimenOrbit:orbit).apply(cam,w,h,W,D,preview,comparison,document.body.dataset.garden==="true");
    projectionDirty=true;
  }
  new ResizeObserver(resize).observe(canvas);
  function scale(d:number){(preview?specimenOrbit:orbit).scale(d);resize()}
  let lastTap=-1,lastTapAt=0;
  const pointers=attachMapGestures(canvas,{
    get camera(){return preview?specimenOrbit:orbit},
    changed:resize,
    pan:(dx,dy)=>{if(!preview)orbit.pan(dx,dy,cam,canvas.clientHeight,W,D)},
    tap:(x,y)=>{
      if(preview)return;
      const i=plotAt(canvas,cam,world,pts,x,y);
      if(i>=0){const now=performance.now(),double=document.body.dataset.picking!=="true"&&lastTap===i&&now-lastTapAt<350;
        lastTap=double?-1:i;lastTapAt=now;if(double)harvest(i);else tap(i);}
      else lastTap=-1;
    }
  });
  let keyboardPlot=0;
  canvas.onkeydown=e=>{if(["+","=","-","Home"].includes(e.key)){e.preventDefault();if(e.key==="Home"){(preview?specimenOrbit:orbit).reset();resize()}else scale(e.key==="-"?1/1.3:1.3);return;}if(preview)return;if(e.key==="Enter"||e.key===" "){e.preventDefault();tap(keyboardPlot)}else if(["ArrowRight","ArrowLeft","ArrowUp","ArrowDown"].includes(e.key)){e.preventDefault();keyboardPlot=Math.max(0,Math.min(pts.length-1,keyboardPlot+(e.key==="ArrowRight"||e.key==="ArrowDown"?1:-1)));tap(keyboardPlot)}};
  let last = -100,
    reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  renderer.setAnimationLoop((t) => {
    if (document.body.dataset.scanning==="true"||document.getElementById("world")?.hidden) return;
    if (t - last < (pointers.size ? 16 : 48)) return;
    last = t;
    world.rotation.y = 0;
    world.position.set(0, -1.02, 0);
    plants.forEach((p, i) => {
      p.rotation.y=0;
      p.rotation.z = reduced ? 0 : 0.023 * Math.sin(i * 7 + t * 0.0016);
      p.scale.setScalar(
        p.userData.size *
          (i === changed && !reduced
            ? 1 - Math.pow(1 - Math.min(1, Math.max(0, t - start) / 480), 3)
            : 1),
      );
    });
    renderer.render(scene, cam);
    if(projectionDirty){
      projectionDirty=false;
      canvas.dataset.plotPositions=JSON.stringify(pts.map(p=>{const q=world.localToWorld(p.clone()).project(cam);return [(q.x+1)/2,(1-q.y)/2]}));
    }
  });
  return (
    s: Garden,
    sel: number,
    cols: number,
    animate = -1,
    previewId: string|string[] = "",
    picker?:Picker,
  ) => {
    world.traverse((x) => {
      if (x instanceof T.InstancedMesh) {
        x.dispose();
        x.material.dispose();
      }
    });
    world.clear();
    if (preview !== !!previewId || comparison!==Array.isArray(previewId)) {
      specimenOrbit.reset();
    }
    preview = !!previewId;
    comparison=Array.isArray(previewId);
    if (preview) {
      const ids=Array.isArray(previewId)?previewId:[previewId];
      plants=[];
      ids.forEach((id,index)=>{
        const p=model(s.plants[id].g),ground=island();
        const x=comparison?(index===0?-1.5:1.5):0;
        p.position.x=ground.position.x=x;
        p.userData.size=1;world.add(ground,p);plants.push(p);
      });
      pts = [];
      focus = 0;
      start = performance.now();
      changed = -1;
      resize();
      return;
    }
    let l = landscape(s, sel, cols,picker);
    pts = l.points;
    focus = sel;
    W = l.W;
    D = l.D;
    world.add(l.ground);
    plants = [];
    start = performance.now();
    changed = animate;
    let lights = 0;
    s.plots.forEach((b, i) => {
      if (!b.id) return;
      let g = s.plants[b.id].g,
        k = stage(b),
        p = new T.Group();
      if (k < 2 || (s.plots.length > 35 && orbit.zoom < 1.3 && k < 3)) {
        let { part, finish } = kit(p);
        part(
          "rock",
          k ? "#5b9c43" : "#ffe3ac",
          new V(0, 0.12, 0),
          0.18,
          0.16,
          0.15,
        );
        if (k)
          for (let j of [-1, 1])
            part(
              "ball",
              g.colors[0],
              new V(0.17 * j, 0.34, 0),
              0.13,
              0.29,
              0.09,
              new V(j, 0.6, 0),
            );
        finish();
      } else p = model(g, k === 4);
      p.children
        .filter((o) => o instanceof T.PointLight)
        .forEach((o) => {
          if (lights++ >= 2) p.remove(o);
        });
      p.position.copy(pts[i]);
      p.userData.size = [0.75, 1, 0.45, 0.73, 0.85][k];
      const bounds=new T.Box3().setFromObject(p),size=bounds.getSize(new V());
      if(k>=2)p.userData.size=Math.min(p.userData.size,1.77/Math.max(size.x,size.z,.01));
      world.add(p);
      plants[i] = p;
    });
    resize();
  };
}
