import * as T from "three";
import { random, type Plant } from "./genetics";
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
export function kit(root: T.Group, fx: string[] = []) {
  let batches = new Map<
    string,
    { shape: Shape; matrices: T.Matrix4[]; colors: T.Color[] }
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
    let b = batches.get(shape);
    if (!b) {
      b = { shape, matrices: [], colors: [] };
      batches.set(shape, b);
    }
    let axis = dir.clone().normalize(),
      rot = new T.Quaternion().setFromUnitVectors(Y, axis);
    if (flat) {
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
    for (let { shape, matrices, colors } of batches.values()) {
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
export function model(g: Plant["g"], blooming = true) {
  if (g.version !== 1) throw Error("Unsupported model version");
  let root = new T.Group(),
    { part, rod, finish } = kit(root, g.effects),
    r = random(g.seed),
    f = g.form,
    v = g.values,
    [green, bloom, ripe] = g.colors;
  let tree = f.body === "tree",
    vine = f.body === "vine",
    shrub = f.body === "shrub",
    pad = f.body === "succulent",
    h = v.height,
    w = 0.043 * v.thickness,
    wood = tree || vine || g.effects.includes("woody"),
    stem = wood ? "#8d5032" : "#488435";
  // Keep the dominant genotype as the main silhouette while periodically
  // expressing the other parent's visible leaf, flower and fruit features.
  const heritage = g.parentTraits;
  const alternate = <K extends "leaf"|"petal"|"fruit"|"pattern">(trait:K, index:number) => {
    if(!heritage || index%3!==1)return undefined;
    return heritage.find(p=>p[trait]!==f[trait]) ?? heritage[index%2];
  };
  let leafIndex=0, flowerIndex=0, fruitIndex=0;
  function leaf(p: T.Vector3, t: number, size = 1) {
    const parent=alternate("leaf",leafIndex++);
    const leafShape=parent?.leaf??f.leaf, pattern=parent?.pattern??f.pattern;
    const leafColor=parent?.colors[0]??green;
    let dir = new V(Math.cos(t), 0.22 + r() * 0.5, Math.sin(t)).normalize(),
      s = size * v.leafSize * 0.235;
    let q = p.clone().addScaledVector(dir, s * 0.91),
      width =
        s *
        ({ needle: 0.15, oval: 0.55, heart: 0.61, pad: 0.69, lobed: 0.65 }[
          leafShape
        ] || 0.5);
    let c = new T.Color(leafColor).multiplyScalar(0.67 + r() * 0.6).getStyle();
    part("ball", c, q, width, s, width * 0.24, dir, true);
    if (leafShape === "heart" || leafShape === "lobed")
      for (let j of [-1, 1])
        part(
          "rock",
          c,
          q
            .clone()
            .addScaledVector(new V(-dir.z, 0, dir.x), j * width * 0.68)
            .addScaledVector(dir, -s * 0.23),
          width * 0.51,
          s * 0.59,
          width * 0.22,
          dir,
          true,
        );
    if (pattern === "veins")
      rod(
        p.clone().add(new V(0, width * 0.07, 0)),
        q
          .clone()
          .addScaledVector(dir, s * 0.7)
          .add(new V(0, width * 0.2, 0)),
        0.012,
        "#b6cf56",
      );
    if (pattern === "dots")
      for (let i = 0; i < 3; i++)
        part(
          "ball",
          "#ffe6a6",
          q
            .clone()
            .addScaledVector(dir, s * (i - 1) * 0.45)
            .add(new V(0, 0, width * 0.6)),
          0.018,
        );
  }
  function flower(p: T.Vector3) {
    if (!blooming) return;
    const parent=alternate("petal",flowerIndex++);
    const petal=parent?.petal==="none"&&f.petal!=="none"?f.petal:parent?.petal??f.petal;
    const flowerColor=parent?.colors[1]??bloom;
    let s = v.flowerSize;
    if (petal === "none") return;
    if (petal === "spike") {
      for (let i = 0; i < 16; i++)
        part(
          "rock",
          i % 3 ? flowerColor : "#c5a1ff",
          p
            .clone()
            .add(
              new V(
                0.051 * Math.cos(i * 2.4),
                i * 0.028 * s,
                0.051 * Math.sin(i * 2.4),
              ),
            ),
          0.078 * s,
          0.1 * s,
          0.076 * s,
        );
      return;
    }
    if (petal === "bell") {
      for (let j = 0; j < 7; j++) {
        let a = (2 * Math.PI * j) / 7;
        let d = new V(0.4 * Math.sin(a), -1, 0.4 * Math.cos(a) + 0.45);
        part(
          "ball",
          flowerColor,
          p.clone().addScaledVector(d, 0.15 * s),
          s * 0.078,
          0.205 * s,
          0.079 * s,
          d,
        );
      }
      part(
        "ball",
        "#ffc855",
        p.clone().add(new V(0, -0.31 * s, 0.16 * s)),
        s * 0.064,
      );
      return;
    }
    let ray = petal === "ray",
      n = ray ? 18 : 6;
    for (let i = 0; i < n; i++) {
      let t = (i * 6.283) / n,
        d = new V(
          Math.sin(t),
          Math.cos(t),
          -0.28 * Math.cos(t) + (i % 2) * 0.18,
        );
      part(
        "ball",
        new T.Color(heritage&&i%3===0?heritage[(Math.floor(i/3))%2].colors[1]:flowerColor).multiplyScalar(i % 2 ? 1 : 0.83).getStyle(),
        p.clone().addScaledVector(d, s * (ray ? 0.295 : 0.14)),
        s * (ray ? 0.081 : 0.117),
        s * (ray ? 0.187 : 0.163),
        s * 0.056,
        d,
      );
    }
    let normal = new V(0, 0.28, 1);
    part(
      "ball",
      ray ? "#69341b" : "#ffae16",
      p.clone().addScaledVector(normal, 0.05 * s),
      s * (ray ? 0.22 : 0.095),
      0.095 * s,
      s * (ray ? 0.22 : 0.095),
      normal,
    );
    if (ray)
      for (let j = 0; j < 44; j++) {
        let t = j * 2.4,
          d = 0.027 * Math.sqrt(j);
        part(
          "rock",
          j % 3 ? "#904722" : "#c57a29",
          p
            .clone()
            .addScaledVector(
              new V(
                d * Math.cos(t),
                d * Math.sin(t) + 0.033,
                0.144 - d * 0.16 - 0.28 * d * Math.sin(t),
              ),
              s,
            ),
          0.022 * s,
        );
      }
  }
  function fruit(p: T.Vector3) {
    if (!blooming) return;
    const parent=alternate("fruit",fruitIndex++);
    const fruitShape=parent?.fruit==="none"&&f.fruit!=="none"?f.fruit:parent?.fruit??f.fruit;
    const fruitColor=parent?.colors[2]??ripe;
    if (fruitShape === "none") return;
    let q = p.clone().add(new V(0, -0.19, 0.09));
    rod(p, q, 0.018, stem);
    if (fruitShape === "cluster") {
      for (let i = 0; i < 14; i++)
        part(
          "ball",
          fruitColor,
          q
            .clone()
            .add(
              new V(
                0.125 * Math.cos(i * 2.4) * (1 - i / 19),
                -i * 0.026,
                0.115 * Math.sin(i * 2.4),
              ),
            ),
          0.094,
        );
      return;
    }
    let berry = fruitShape === "berry";
    part(
      berry ? "rock" : "ball",
      fruitColor,
      q,
      0.145,
      fruitShape === "pear" ? 0.21 : 0.156,
      0.143,
    );
    if (berry) {
      part(
        "rod",
        fruitColor,
        q.clone().add(new V(0, -0.062, 0)),
        0.11,
        0.17,
        0.11,
        new V(0, -1, 0),
      );
      for (let i = 0; i < 8; i++)
        part(
          "rock",
          "#ffdf86",
          q
            .clone()
            .add(new V(0.091 * Math.sin(i * 2.4), 0.1 - i * 0.028, 0.122)),
          0.013,
        );
    }
    part("gem", green, q.clone().add(new V(0, 0.14, 0)), 0.131, 0.056, 0.11);
  }
  let base = new V(0, 0.055, 0),
    top = new V(0, h, 0),
    n = Math.round(v.branching);
  if (pad) {
    for (let i = 0; i < n; i++) {
      let t = i === 0 ? 0 : (i % 2 ? 1 : -1) * (0.36 + i * 0.056),
        d = new V(t, 1, 0.13 * Math.sin(i)),
        p = new V(t * 0.9, h * (i === 0 ? 0.45 : 0.66), 0.12 * Math.sin(i));
      part("ball", green, p, 0.29 * v.leafSize, h * 0.49, w * 2.8, d);
      for (let j = 0; j < 13; j++)
        part(
          "gem",
          f.pattern === "dots" ? "#ffe791" : "#a4cd74",
          p
            .clone()
            .add(new V((r() - 0.5) * 0.4, (r() - 0.5) * h * 0.57, w * 2.65)),
          0.026,
          0.038,
          0.03,
        );
      let tip = p.clone().addScaledVector(d, h * 0.44);
      flower(tip);
      fruit(tip.clone().add(new V(0.13, 0.29, 0.09)));
      if (f.leaf !== "pad") leaf(p, i);
    }
  } else {
    if (!shrub) rod(base, top, tree ? w * 2 : w, stem);
    if (vine)
      for (let i = -1; i <= 1; i += 2)
        rod(new V(i * 0.52, 0, 0), new V(i * 0.52, h, 0.0), 0.035, "#ae7843");
    if (vine)
      rod(
        new V(-0.63, h * 0.87, 0),
        new V(0.63, h * 0.87, 0),
        0.033,
        "#ae7843",
      );
    for (let i = 0; i < n; i++) {
      let t = i * 2.4 + 0.6,
        d = n === 1 ? 0 : (tree || vine ? 0.69 : 0.43) * (0.68 + r() * 0.4);
      let p =
        i === 0 && !shrub
          ? top
          : new V(d * Math.cos(t), h * (0.66 + r() * 0.34), d * Math.sin(t));
      let a = shrub ? base : new V(0, p.y * 0.58, 0);
      rod(a, p, w * (tree ? 1 : 0.73), stem);
      if (tree) part("rock", green, p, 0.48 * v.leafSize, 0.4, 0.44);
      for (let j = 0; j < (tree ? 10 : n === 1 ? 0 : 6); j++)
        leaf(
          tree
            ? p
                .clone()
                .add(
                  new V(
                    0.29 * Math.cos(j),
                    0.17 * Math.sin(j * 3.8),
                    0.29 * Math.sin(j),
                  ),
                )
            : a.clone().lerp(p, j / 7),
          t + j * 2.4,
          shrub ? 0.83 : 1,
        );
      flower(p.clone().add(new V(0, 0, tree ? 0.41 : 0)));
      fruit(p.clone().add(new V(0, 0, tree ? 0.44 : 0.13)));
    }
    if (n === 1)
      for (let j = 0; j < 5; j++)
        leaf(new V(0, h * (0.14 + j * 0.105), 0), j * 3.01 + 0.14, 1.7);
  }
  if (g.effects.includes("woody"))
    rod(base, new V(0, h * 0.58, 0), 0.129, "#83452b");
  else if (!wood && heritage?.some(p=>p.body==="tree"||p.body==="vine"))
    rod(base,new V(0,h*0.27,0),w*1.38,"#8d5032");

  if (g.effects.includes("glow")) {
    let light = new T.PointLight(0xffb938, 2, 3);
    light.position.set(0.3, h, 0.55);
    root.add(light);
  }
  const c=g.crest
  if(c&&blooming){
    const ring=Math.min(12,c.count),radius=.14+.07*c.rank
    const base=new V(0,h*.78,0)
    for(let j=0;j<ring;j++){
      const angle=2*Math.PI*j/ring+g.seed%7
      const d=new V(Math.cos(angle),.24+.18*Math.sin(angle*3),Math.sin(angle))
      const tip=base.clone().addScaledVector(d,radius*1.45);tip.y+=.12+c.rank*.045
      rod(base,tip,.014,green)
      part(c.style%2?'gem':'ball',c.color,tip,.064,.08+.032*c.style,.058,d)
      if(c.rank>=2)for(const sign of [-1,1]){
        const side=new V(-d.z*sign,.7,d.x*sign)
        part('gem',bloom,tip.clone().addScaledVector(side,.07),.045,.115,.06,side)
      }
      if(c.rank>=3){const bead=tip.clone().add(new V(0,.16,0));rod(tip,bead,.01,c.color);part('ball','#ffe390',bead,.043)}
      if(c.rank>=4){const tail=tip.clone().addScaledVector(d,.14);tail.y-=.28+.12*Math.cos(angle*2);rod(tip,tail,.013,c.color);part('gem',ripe,tail,.065,.134,.065)}
    }
  }
  return finish();
}
