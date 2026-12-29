/// <reference types="vite/client" />

import "@fontsource/nunito/latin-700.css";
import "@fontsource/nunito/latin-800.css";
import "@fontsource/fraunces/latin-600.css";
import "./style.css";
import {pedigree} from "./lineage";
import { view } from "./view";
import {
  fresh,
  sync,
  stage,
  act,
  tier,
  days,
  season,
  weather,
  stages,
  tools,
  decor,
  habitats,
  quests,
  conditions,
  unit,
  event,
  demand,
  order,
  tick,
  decode,
  observe,
  type Garden,
  type Spec,
} from "./game";
import { forecast, express, templates } from "./genetics";
import rules from "./genes.json";
import balance from "./balance.json";
import { load, save } from "./storage";
import { processPhoto, palette, catalogTemplate, type Match } from "./photo";
import {WORLD_F1_PAIRS, WORLD_CATALOG_TAXA, canonicalTaxon} from "./families";
import {validTaxon} from "./game";
const el = (id: string) => document.getElementById(id)!,
  field = (id: string) => el(id) as HTMLInputElement,
  val = (id: string) => field(id).value;
const esc = (x: unknown) =>
  String(x)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const btn = (k: string, t: string, primary = false) =>
  `<button data-key="${esc(k)}" class="${primary ? "primary" : ""}">${esc(t)}</button>`;
const options = (pairs: (string | number)[][], v: unknown) =>
  pairs
    .map(
      ([x, y]) =>
        `<option value="${esc(x)}" ${x == v ? "selected" : ""}>${esc(y)}</option>`,
    )
    .join("");
const drop = (
  id: string,
  t: string,
  pairs: (string | number)[][],
  v: unknown,
) => `<label>${t}<select id="${id}">${options(pairs, v)}</select></label>`;
const line = (a: string, b: string) =>
  '<div class="line"><span>' + a + "</span>" + b + "</div>";
const grid = (...xs: string[]) =>
  '<div class="grid">' +
  xs.map((x) => "<div>" + x + "</div>").join("") +
  "</div>";
const row = (...xs: string[]) => '<div class="row">' + xs.join("") + "</div>";
const names = (xs: string[]) => xs.map((x) => [x, x]);
let s = fresh(),
  local = s,
  sel = 0,
  compact = innerWidth <= 760,
  tab = "Garden",
  a = 0,
  b = 9,
  locus: keyof typeof rules.dominance = "body",
  inspect = "",
  seed = 71,
  force = "",
  timer = 0,
  ready = false,
  broken = false;
let token = "",
  net: any = null,
  visiting = false,
  locked = false,
  mode = "offline",
  coverage = 0,
  metric = "",
  query = "",
  photo: Awaited<ReturnType<typeof processPhoto>> | undefined,
  matches: Match[] = [],
  provider = "",
  choice = -1;
const tabs = [
  "Garden",
  "Breed",
  "Lines",
  "Discover",
  "Market",
  "Design",
  "Goals",
  "Friends",
];
function toast(t: string) {
  el("toast").textContent = t;
  clearTimeout(timer);
  timer = window.setTimeout(() => (el("toast").textContent = ""), 3800);
}
let audio: AudioContext | undefined;
function ping() {
  if (!s.sound || !window.AudioContext) return;
  try {
    audio ??= new AudioContext();
    let o = audio.createOscillator(),
      v = audio.createGain();
    o.connect(v);
    v.connect(audio.destination);
    o.frequency.value = 600;
    o.frequency.exponentialRampToValueAtTime(920, audio.currentTime + 0.13);
    v.gain.value = 0.055;
    v.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.28);
    o.start();
    o.stop(audio.currentTime + 0.29);
  } catch {}
}
function choose(i: number) {
  sel = i;
  if (tab !== "Design") tab = "Garden";
  inspect = "";
  render();
}
let draw: ReturnType<typeof view> = () => {};
try {
  draw = view(document.querySelector("canvas")!, choose);
} catch {
  el("world").insertAdjacentHTML(
    "beforeend",
    '<p style="position:absolute;top:25%;left:12%">WebGL 2 unavailable. Use the plot buttons.</p>',
  );
}
function header() {
  el("tier").textContent = tier(s);
  el("coins").textContent = "● " + s.coins;
  el("weather").textContent = season(s.time) + " · " + weather(s.time);
  el("day").textContent =
    (visiting ? "Visit" : net ? "Online" : "Day " + (days(s.time) + 1)) +
    " · " +
    s.plots.length +
    " plots";
  el("layout").textContent = compact ? "Single row" : "Compact rows";
  document.body.className = s.paint;
  el("status").textContent = net
    ? "Online · " + net.name
    : broken
      ? "Local save unavailable · export before closing"
      : "Local garden · drag to rotate · pinch to zoom";
}

function tree(p:Spec){
 const children=Object.values(s.plants).filter(x=>x.parents.includes(p.id))
 const bed=s.plots.findIndex(x=>x.id===p.id)
 const seed=s.seeds.includes(p.id)
 return '<section class="tree"><h2>Family tree</h2>'+pedigree(s,p).map((level,d)=>'<div class="level"><small>'+['Selected plant','Parents','Grandparents','Great-grandparents','Great-great-grandparents'][d]+'</small>'+level.map(q=>'<div class="twig">'+btn('inspect:'+q.id,q.name+' · G'+q.generation+' · '+q.id)+'<p>'+esc(q.parents.filter(Boolean).join(' × ')||'Founder')+'</p></div>').join('')+'</div>').join('')+
 (children.length?'<small>Offspring</small>'+row(...children.map(q=>btn('inspect:'+q.id,q.name+' · '+q.id))):'')+row(seed?btn('sow:'+p.id,'Plant in free bed',true):'',bed>=0?btn('plot:'+bed,'Plot '+(bed+1)):'',p.origin==='stable'?btn('reseed:'+p.id,'New packet · 24'):'',btn('tab:Lines','All lines'))+'</section>'
}
function collection(){
 const found=new Map<string,Spec>(), expanded=new Map<string,Spec>()
 for(const p of Object.values(s.plants)){
   if(p.g.speciesPair){
     if(p.generation===1)expanded.set(JSON.stringify(p.g.speciesPair),p)
   }else if(p.g.family!==undefined&&p.generation<=4)found.set(p.g.family+'-'+p.generation,p)
 }
 const entries=[...found.values(),...expanded.values()].reverse()
 return '<h2>Hybrid journal · '+found.size+'/480</h2><p>Worldwide G1 pairs: '+expanded.size.toLocaleString('en-US')+' discovered · '+WORLD_F1_PAIRS.toLocaleString('en-US')+' possible catalog pairs from '+WORLD_CATALOG_TAXA.toLocaleString('en-US')+' names. Hybrids are fictional game genetics.</p>'+(entries.length?'<details class="paths"><summary>My discoveries</summary>'+entries.map(p=>line('G'+p.generation+' · '+esc(p.name),btn('inspect:'+p.id,'View'))).join('')+'</details>':'<p>Your first successful cross will appear here.</p>')
}
function library(){
 const all=Object.values(s.plants).reverse()
 return collection()+'<hr><h2>Breeding records</h2><p>Every individual stays here after sale or harvest. Select a plant to see four generations of ancestors and its offspring.</p>'+drop('archive','Choose an individual',all.map(p=>[p.id,p.name+' · G'+p.generation+' · '+p.id]),all[0].id)+btn('lookupLine','Open family tree',true)+
 '<hr><small>Highest generation · G'+all.reduce((n,p)=>Math.max(n,p.generation),0)+'</small>'+all.filter(p=>p.generation).slice(0,25).map(p=>line(esc(p.name)+' · G'+p.generation,btn('inspect:'+p.id,'View '+p.id))).join('')
}
function family(p: Spec) {
  return (
    "<h2>" +
    esc(p.name) +
    "</h2><p>" +
    esc(p.origin) +
    " · Generation " +
    p.generation +
    " · " +
    esc(p.id) +
    "</p>" +
    p.g.colors
      .map((c) => '<i style="background:' + esc(c) + '"></i>')
      .join("") +
    "<p>" +
    esc(p.g.effects.join(" · ") || "No special effects") +
    "</p>" +
    Object.entries(p.g.pairs)
      .map(([k, v]) => line(esc(k), "<b>" + esc(v.join(" / ")) + "</b>"))
      .join("") +
    "<details><summary>Stats and mutations</summary>" +
    Object.entries(p.g.values)
      .map(([k, v]) => line(esc(k), v.toFixed(2)))
      .join("") +
    "Mutations · " +
    esc(p.g.mutations.join(", ") || "none") +
    "</details>" +
    tree(p) +
    (!net && p.generation ? btn("rename:" + p.id, "Rename") : "")
  );
}
function garden() {
  let x = s.plots[sel],
    p = s.plants[x.id],
    r = conditions(s, sel);
  let left = "<small>Plot " + (sel + 1) + " · " + esc(x.habitat) + "</small>";
  if (p) {
    left +=
      "<h2>" +
      esc(p.name) +
      "</h2><p>" +
      stages[stage(x)] +
      " · " +
      esc(p.mode) +
      " · " +
      (x.growth >= 1
        ? "Ready"
        : Math.ceil(((1 - x.growth) * p.minutes) / r.speed) + " min left") +
      '</p><progress value="' +
      x.growth +
      '" max="1"></progress>' +
      row(
        x.growth >= 1
          ? btn("harvest", "Harvest", true)
          : btn("water", "Water", true),
        stage(x) >= 3 ? btn("parent", "Breed") : "",
        btn("inspect:" + p.id, "Genetics"),
        stage(x) >= 3
          ? btn("whole", "Sell plant · " + unit(s, p, x.quality) * 2)
          : "",
      );
  } else
    left +=
      "<h2>Plant a seed</h2>" +
      drop(
        "seedbag",
        "Seed packets",
        s.seeds.map((k) => [k, s.plants[k].name + " · " + k]),
        s.seeds.at(-1),
      ) +
      row(
        s.seeds.length ? btn("plant", "Plant seed", true) : "",
        btn("buy:0", "Free sunflower"),
      );
  let care =
    "<small>Growing conditions</small><h2>" +
    Math.round(x.water) +
    "% water</h2><p>" +
    esc(
      [x.soil, x.compost ? "Composted" : "", ...r.tags]
        .filter(Boolean)
        .join(" · "),
    ) +
    "</p>" +
    (p
      ? "<p>Prefers " +
        esc(p.soil) +
        " · " +
        esc(p.sun) +
        " sun · " +
        esc(p.water) +
        " water · " +
        r.speed.toFixed(2) +
        "× growth</p>"
      : "") +
    row(
      btn("water", "Water"),
      !x.compost ? btn("fertilize", "Compost · 3") : "",
      s.gear.includes("Watering cart") ? btn("batch", "Water all") : "",
    ) +
    drop("soil", "Soil", names(["loam", "sand", "clay"]), x.soil);
  let right =
    "<small>Seed box · " +
    s.seeds.length +
    "</small><h2>Recent packets</h2>" +
    s.seeds
      .slice(-3)
      .reverse()
      .map((k) => line(esc(s.plants[k].name), btn("inspect:" + k, "View " + k)))
      .join("") +
    "<p>Tap a plot to tend it. Cross mature plants before harvesting single-use crops.</p>";
  return grid(left, care, right);
}
function breedingPanel(){return row(btn("tab:Lines","Hybrid journal"))+breed()}
function breed() {
  let choices = s.plots.flatMap((v, i) =>
    v.id && stage(v) >= 3 ? [[i, i + 1 + " · G"+s.plants[v.id].generation+" · " + s.plants[v.id].name]] : [],
  );
  if (choices.length < 2)
    return "<h2>Breeding bench</h2><p>Grow at least two plants to maturity.</p>";
  if (!choices.some(([x]) => x === a)) a = +choices[0][0];
  if (b === a || !choices.some(([x]) => x === b))
    b = +choices.find(([x]) => x !== a)![0];
  let x = s.plots[a],
    y = s.plots[b],
    p = s.plants[x.id],
    q = s.plants[y.id],
    f = forecast(p, q),
    A = p.g.pairs[locus],
    B = q.g.pairs[locus];
  let table =
    "<table><tr><th>A × B</th>" +
    B.map((t) => "<th>" + esc(t) + "</th>").join("") +
    "</tr>" +
    A.map(
      (u) =>
        "<tr><th>" +
        esc(u) +
        "</th>" +
        B.map(
          (v) =>
            "<td>" +
            esc(express(locus, [u, v])) +
            "<span>" +
            esc(u) +
            " / " +
            esc(v) +
            "</span><span>25%</span></td>",
        ).join("") +
        "</tr>",
    ).join("") +
    "</table>";
  let wait = Math.ceil(Math.max(x.ready, y.ready) - s.time);
  return grid(
    "<small>Fictional genetics</small><h2>Cross two plants</h2>" +
      drop("A", "Parent A · " + x.pollen + " pollen", choices, a) +
      drop("B", "Parent B · " + y.pollen + " pollen", choices, b) +
      row(
        btn("cross", "Cross plants", true),
        btn("clone", "Clone A"),
        btn("stable", "Stabilize A"),
      ) +
      "<p>" +
      f.cost +
      " pollen each · " +
      Math.round(f.chance * 100) +
      "% special roll" +
      (wait > 0 ? " · Resting " + wait + " min" : "") +
      "</p>",
    "<small>Punnett square</small>" +
      drop("locus", "Trait", names(Object.keys(rules.dominance)), locus) +
      table +
      "<p>" +
      esc(
        Object.entries(f.odds[locus])
          .map(([v, n]) => v + " " + n + "%")
          .join(" · "),
      ) +
      "</p>",
    inspect
      ? family(s.plants[inspect])
      : "<small>Reading the square</small><h2>Four ways to inherit</h2><p>Each parent passes one allele. The bold trait is visible. The pair below it stays in the genome. Two carriers can produce a recessive trait.</p><p>Cloning copies a genome. Stabilizing fixes the expressed shapes. Plant the new packet in an empty bed.</p>",
  );
}
function market() {
  let hot = demand(s);
  return grid(
    "<small>Rotating demand · +35%</small><h2>" +
      templates[hot].name +
      "</h2><p>Deliver two matching items for a 20 coin bonus. Demand follows the crop template.</p>" +
      (s.batches
        .map((x, i) => {
          let p = s.plants[x.id],
            price = unit(s, p, x.q);
          return (
            "<hr>" +
            esc(p.name) +
            " × " +
            x.n +
            "<p>Quality " +
            x.q.toFixed(2) +
            " · " +
            price +
            " each · " +
            p.g.effects.length +
            " rare effects</p>" +
            row(
              btn("sell:" + i, "Sell · " + price * x.n, true),
              p.kind === hot && x.n >= 2 && !s.orders.includes(order(s))
                ? btn("order:" + i, "Deliver 2")
                : "",
              x.n >= 3 && !s.orders.includes(-event(s) - 1)
                ? btn("festival:" + i, "Festival · 3 for 50")
                : "",
            )
          );
        })
        .join("") || "<p>Harvest a crop to fill the stall.</p>"),
    "<small>Seed market</small><h2>Seed packets</h2>" +
      templates
        .slice(0, 9)
        .map((p, i) =>
          line(
            p.name,
            btn("buy:" + i, i ? "Buy · " + balance.seeds[i] : "Free"),
          ),
        )
        .join("") +
      "<details><summary>Sell spare seeds</summary>" +
      s.seeds
        .map((k) =>
          line(
            esc(s.plants[k].name),
            btn(
              "sellSeed:" + k,
              "Sell · " + Math.floor(balance.seeds[s.plants[k].kind] * 0.4),
            ),
          ),
        )
        .join("") +
      "</details>",
    "<small>Equipment and habitats</small><h2>Expand</h2>" +
      line("Five plots", btn("land", "Buy · " + s.plots.length * 6)) +
      Object.entries(tools)
        .map(([k, v]) =>
          line(
            k,
            s.gear.includes(k) ? "Owned" : btn("tool:" + k, "Buy · " + v),
          ),
        )
        .join("") +
      "<p>Sprinklers refill water. The bot collects non-hybrids. The lab halves breeding recovery or better.</p>",
  );
}
function design() {
  let x = s.plots[sel];
  return grid(
    "<small>Plot " +
      (sel + 1) +
      "</small><h2>" +
      esc(x.decor || "Decorate") +
      "</h2>" +
      Object.entries(decor)
        .map(([k, v]) => line(k, btn("decorate:" + k, "Place · " + v)))
        .join(""),
    "<h2>Habitats</h2>" +
      drop(
        "habitat",
        "Unlocked habitats",
        names(habitats.filter((h) => h === "Garden" || s.gear.includes(h))),
        x.habitat,
      ) +
      "<p>Orchards favor trees, forests give shade, ponds help water lilies, exotic beds favor hybrids and greenhouses control climate.</p><p>Bee boxes and butterfly bushes help adjacent plants.</p>",
    "<h2>Garden palette</h2>" +
      row(
        ...["Meadow", "Peach", "Twilight"].map((k) =>
          btn("paint:" + k, k, k === s.paint),
        ),
      ),
  );
}
function goals() {
  return grid(
    ...quests.map(
      ([k, t, n, r], i) =>
        "<small>" +
        k +
        "</small><h2>" +
        t +
        '</h2><progress max="' +
        n +
        '" value="' +
        s.counts[i] +
        '"></progress><p>' +
        s.counts[i] +
        " / " +
        n +
        " · " +
        r +
        "</p>" +
        (s.claimed.includes(i)
          ? "Achieved"
          : s.counts[i] >= Number(n)
            ? btn("quest:" + i, "Claim reward", true)
            : ""),
    ),
    "<h2>" +
      season(s.time) +
      " festival</h2><p>Deliver three items from one harvest batch at the market for 50 coins once per season.</p><p>Each path advances your garden from backyard to nursery, estate and fantasy ecosystem.</p>",
  );
}
function settings() {
  return grid(
    "<h2>Garden settings</h2>" +
      row(
        btn("sound", s.sound ? "Sound on" : "Sound off"),
        btn("export", "Export local save"),
        btn("import", "Import"),
      ) +
      "<p>Exports include private observation photos. Local growth uses elapsed time, up to one year per return.</p>",
    net
      ? "<p>Return to your local profile to use test tools.</p>"
      : "<h2>Test tools · local only</h2>" +
          row(
            btn("skip:60", "+1 hour"),
            btn("skip:1440", "+1 day"),
            btn("cash", "+500 coins"),
            btn("unlock", "All seeds"),
            btn("reset", "Reset"),
          ) +
          drop(
            "rate",
            "Time speed",
            [
              [1, "1×"],
              [10, "10×"],
              [60, "60×"],
            ],
            s.rate,
          ) +
          drop(
            "force",
            "Force next effect",
            [["", "Natural"], ...names(rules.effects)],
            force,
          ) +
          '<label>Next cross seed<input id="rng" type="number" value="' +
          seed +
          '"></label>',
  );
}
function accepted(m?: Match) {
  return m
    ? metric === "regional"
      ? m.species.split(" ").slice(0, 2).join(" ")
      : m.species
    : "";
}
function discover() {
  if (net)
    return (
      "<h2>Private field journal</h2><p>Camera discoveries stay in the local garden. Switch profiles to record a plant.</p>" +
      btn("local", "Local garden")
    );
  let m = matches[choice];
  return grid(
    "<small>Discovery · " +
      s.points +
      ' points</small><h2>Observe a plant</h2><p>Photograph a plant without picking, tasting or entering private property. No location needed.</p><label>Camera<input type="file" accept="image/*" capture="environment" id="camera"></label><label>Or select a photo<input id="file" type="file" accept="image/*"></label>' +
      (photo
        ? '<img src="' +
          photo.photo +
          '">' +
          row(
            mode === "offline" ? "" : btn("identify", "Identify", true),
            mode !== "world" && coverage ? btn("world", "Worldwide") : "",
            coverage && mode !== "local"
              ? btn("regional", "European model")
              : "",
            btn("clear", "Clear"),
          )
        : "") +
      "<p>" +
      (
        {
          offline:
            "Start the included server for AI identification. Manual entries work here.",
          world:
            "Worldwide · " +
            coverage.toLocaleString("en-US") +
            (nativeAndroid?" plant names. Photos stay on your phone. Worldwide downloads 308 MB once.":" plant names. Photos stay on your game server."),
          local:
            "Photos sent for identification are processed on your game server. Model coverage is southwestern Europe.",
          api: "Identification forwards the resized photo to Pl@ntNet.",
          mock: "Mock mode · examples only.",
        } as any
      )[mode] +
      "</p>",
    "<small>" +
      esc(provider || "Review") +
      "</small><h2>" +
      (metric === "manual" ? "Name search" : "Likely matches") +
      "</h2>" +
      (coverage
        ? '<label>Search 350,364 plant names<input id="lookup" maxlength="80" value="' +
          esc(query) +
          '"></label>' +
          btn("find", "Search catalog")
        : "") +
      (metric === "manual" && !matches.length
        ? "<p>No match found. You can still enter a name below.</p>"
        : "") +
      (metric === "cosine"
        ? "<p>Higher similarity means a closer visual match. This score is not a probability. Try a close-up if the results look wrong.</p>"
        : "") +
      matches
        .map((m, j) =>
          row(
            btn(
              "match:" + j,
              m.species +
                (m.common ? " (" + m.common + ")" : "") +
                (metric === "manual"
                  ? m.manualOnly
                    ? " · name only"
                    : ""
                  : metric === "cosine"
                    ? " · " + m.score.toFixed(3)
                    : " · " + (100 * m.score).toFixed(1) + "%"),
              j === choice,
            ),
          ),
        )
        .join("") +
      '<p>Check the match before confirming. Edit the label to correct it.</p><label>Confirmed name<input id="label" maxlength="240" value="' +
      esc(accepted(m)) +
      '"></label>' +
      drop(
        "shape",
        "Low-poly template",
        [
          [-2, "Automatic · breedable seed"],
          [-1, "Catalog only"],
          ...templates.map((p, i) => [i, p.name + " · " + p.g.form.body]),
        ],
        -2,
      ) +
      "<p>Uses the selected body, photo colors and proportions of colored regions. Backgrounds can affect the result. This is a stylized interpretation.</p>" +
      btn("confirm", "Confirm observation", true),
    "<small>Real observations · " +
      s.records.length +
      "</small><h2>Field journal</h2>" +
      s.records
        .map(
          (r, i) =>
            "<details><summary>" +
            esc(r.name) +
            " × " +
            r.count +
            "</summary>" +
            (r.photo ? '<img src="' + r.photo + '">' : "") +
            "<p>" +
            esc(r.date.slice(0, 10)) +
            " · " +
            esc(r.source) +
            " " +
            esc(r.family) +
            '</p><a target="_blank" rel="noopener noreferrer" href="https://powo.science.kew.org/results?q=' +
            encodeURIComponent(r.name) +
            '">Check Kew taxonomy</a>' +
            row(
              r.line
                ? btn("inspect:" + r.line, "3D preview") +
                    btn("line:" + i, "Seed · 12")
                : "",
              btn("correct:" + i, "Correct label"),
              btn("forget:" + i, "Remove photo"),
            ) +
            "</details>",
        )
        .join(""),
  );
}
function friends() {if(nativeAndroid)return "<h2>Friends</h2><p>Android test gardens are local. Multiplayer requires the shared server.</p>";
  if (!net)
    return grid(
      "<h2>Online garden</h2><p>Start a separate server garden with a private access code. Cloud progress stays on this server. Local saves and debug seeds cannot enter trades.</p>" +
        btn("create", "Create account", true),
      '<h2>Resume</h2><label>Access code<input type="password" id="token"></label>' +
        btn("login", "Sign in") +
        "<p>Requires the included server.</p>",
    );
  let me = net.users.find((u: any) => u.id === net.id);
  return grid(
    "<h2>" +
      esc(net.name) +
      "</h2>" +
      row(
        btn("share", me?.share ? "Hide showcase" : "Showcase garden"),
        btn("refresh", "Refresh"),
        btn("local", "Local garden"),
      ) +
      '<details><summary>Private access code</summary><p>Keep this secret to resume on another device.</p><input readonly value="' +
      esc(token) +
      '"></details>',
    "<h2>Seed exchange</h2>" +
      drop(
        "give",
        "Offer a basic seed",
        s.seeds
          .filter(
            (k) => s.plants[k].origin === "starter" && s.plants[k].kind < 6,
          )
          .map((k) => [k, s.plants[k].name + " " + k]),
        me?.offer,
      ) +
      drop(
        "want",
        "Request",
        templates.slice(0, 6).map((p, i) => [i, p.name]),
        me?.want,
      ) +
      row(
        btn("list", "List trade"),
        me?.offer ? btn("cancel", "Cancel listing") : "",
      ) +
      "<p>Listed packets are reserved. Account names are generated from an approved list.</p>",
    "<h2>Neighbors</h2>" +
      net.users
        .filter((u: any) => u.id !== net.id)
        .map(
          (u: any) =>
            esc(u.name) +
            row(
              u.share ? btn("visit:" + u.id, "Visit") : "",
              u.offer
                ? btn(
                    "trade:" + u.id,
                    "Get " +
                      templates[u.kind].name +
                      " for " +
                      templates[u.want].name,
                  )
                : "",
            ),
        )
        .join(""),
  );
}
function render(anim = -1) {
  header();
  el("scan-launcher").setAttribute("aria-pressed", String(tab==="Discover"));
  el("plots").innerHTML = s.plots
    .map(
      (x, i) =>
        '<button class="' +
        (i === sel ? "chosen" : "") +
        '" data-key="plot:' +
        i +
        '">' +
        (i + 1) +
        "<span> · " +
        (x.id
          ? stage(x) === 4
            ? "Ready"
            : Math.round(x.growth * 100) + "%"
          : "Empty") +
        "</span></button>",
    )
    .join("");
  document.querySelector("nav")!.innerHTML = tabs
    .map((t) => btn("tab:" + t, t, t === tab))
    .join("");
  let previousBag = el("seedbag") && val("seedbag");
  el("panel").innerHTML = visiting
    ? "<h2>Visiting a garden</h2>" + btn("refresh", "Return to my garden")
    : tab === "Details"
      ? grid(
          family(s.plants[inspect]),
          "<h2>3D preview</h2><p>Drag the specimen above to rotate it. Select an empty plot to sow a packet.</p>" +
            btn("back", "Back to garden"),
        )
      : (
          {
            Garden: garden,
            Breed: breedingPanel, Lines:library,
            Discover: discover,
            Market: market,
            Design: design,
            Goals: goals,
            Friends: friends,
            Settings: settings,
          } as Record<string, () => string>
        )[tab]();
  if (previousBag && el("seedbag") && s.seeds.includes(previousBag))
    field("seedbag").value = previousBag;
  draw(
    s,
    sel,
    Math.min(s.plots.length, compact ? 5 : 10),
    anim,
    tab === "Details" || tab === "Breed" ? inspect : "",
  );
}
async function persist() {
  if (!net && !broken)
    try {
      await save(s);
    } catch {
      broken = true;
      toast("Save failed. Export a backup.");
      header();
    }
}
const nativeAndroid=(window as any).PollenAndroid
const pending=new Map<string,(r:any)=>void>();let seq=0
;(window as any).pollenReply=(id:string,r:any)=>{pending.get(id)?.(r);pending.delete(id)}
;(window as any).pollenProgress=(msg:string)=>{clearTimeout(timer);el("toast").textContent=msg}
;(window as any).pollenBack=()=>{tab="Garden";inspect="";render()}
async function request(path: string, body: BodyInit) {
 if(nativeAndroid){
 const payload=typeof body==="string"?body:await new Promise<string>((ok,no)=>{const reader=new FileReader();reader.onload=()=>ok(String(reader.result).split(",")[1]);reader.onerror=no;reader.readAsDataURL(body as Blob)})
 let id=String(++seq)
 let r=await new Promise<any>(ok=>{pending.set(id,ok);nativeAndroid.request(id,path,payload)})
 if(r.error)throw Error(r.error);return r
 }
  if (location.protocol === "file:")
    throw Error("Open the included server for this feature");
  let res = await fetch("/api/" + path, {
    method: "POST",
    body,
    signal: AbortSignal.timeout(90000),
  });
  if (!res.headers.get("content-type")?.includes("json"))
    throw Error("Start the Pollen server first");
  let data = await res.json();
  if (data.error) throw Error(data.error);
  return data;
}
async function online(op: string, params: any = {}) {
  let previous = net;
  net = await request("play", JSON.stringify({ op, token, ...params }));
  token = net.token;
  if (!previous) {
    local = s;
    sel = 0;
  }
  visiting = !!net.visit;
  s = net.visit || net.garden;
  sel = Math.min(sel, s.plots.length - 1);
  if (op !== "act") {
    tab = "Friends";
    inspect = "";
  }
  if (op === "create") toast("Save your private access code under Friends.");
  return net.child;
}
function rare(k: string) {
  let p = s.plants[k];
  return (
    p &&
    (p.generation ||
      p.g.effects.length ||
      s.records.some((r) => r.line === k)) &&
    [...s.seeds, ...s.plots.map((x) => x.id)].filter(
      (v) => s.plants[v]?.g.id === p.g.id,
    ).length === 1
  );
}
async function run(key: string) {
  let [k, arg] = key.split(":"),
    n = Number(arg),
    anim = -1;
  if (visiting && k !== "refresh") throw Error("Return to your garden first");
  if (!net) sync(s);
  switch (k) {
    case "plot":
      choose(n);
      return;
    case "scan":
      tab = "Discover";
      inspect = "";
      render();
      el("panel").scrollIntoView({block:"start"});
      // Must stay in the original user gesture for mobile camera capture.
      if (!net && el("camera")) field("camera").click();
      return;
    case "tab":
      tab = arg;
      inspect = "";
      break;
    case "back":
      tab = "Garden";
      break;
    case "lookupLine":inspect=val("archive");tab="Details";window.scrollTo(0,0);break;
    case "sow":{
      let free=s.plots.findIndex(x=>!x.id)
      if(free<0)throw Error("Free a plot or buy land first")
      if(net)await online("act",{args:["plant",free,arg,0]});else act(s,"plant",free,arg)
      sel=free;anim=free;inspect="";tab="Garden";window.scrollTo(0,0);break
    }
    case "inspect":
      inspect = arg;
      tab = "Details";
      window.scrollTo(0, 0);
      break;
    case "parent":
      a = sel;
      tab = "Breed";
      inspect = "";
      break;
    case "sound":
      s.sound = !s.sound;
      break;
    case "export": {
 if(nativeAndroid){nativeAndroid.exportSave(JSON.stringify(local));return;}
      let link = document.createElement("a");
      link.href = URL.createObjectURL(
        new Blob([JSON.stringify(local)], { type: "application/json" }),
      );
      link.download = "pollen-save-v2.json";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 3000);
      return;
    }
    case "import":
      if (net) throw Error("Switch to local first");
      el("import").click();
      return;
    case "reset":
      if (!net && confirm("Erase your local garden and photos?")) {
        local = s = fresh();
        sel = 0;
        inspect = "";
        tab = "Garden";
        broken = false;
      }
      break;
    case "skip":
      if (!net) tick(s, n);
      break;
    case "cash":
      if (!net) s.coins += 500;
      break;
    case "unlock":
      if (!net) {
        s.unlocked = templates.slice(0, 9).map((_, i) => i);
        for (let i of s.unlocked.slice(0, 9)) {
          s.coins += balance.seeds[i];
          act(s, "buy", i);
        }
      }
      break;
    case "find": {
      query = val("lookup").trim();
      if (query.length < 2) throw Error("Enter at least two letters");
      let res = await request("names", query);
      matches = res.results;
      metric = "manual";
      provider = "Manual · TreeOfLife";
      choice = -1;
      break;
    }
    case "world":
    case "regional":
    case "identify": {
      if (!photo) return;
      toast("Analyzing photo…");
      let res = await request(k, photo.blob);
      metric = res.metric || "regional";
      query = "";
      matches = res.results;
      provider = res.provider;
      choice = -1;
      toast("Review the candidates before confirming.");
      break;
    }
    case "clear":
      photo = undefined;
      matches = [];
      choice = -1;
      provider = "";
      metric = "";
      query = "";
      break;
    case "match":
      choice = n;
      break;
    case "confirm": {
      if (!photo) throw Error("Select a photo first");
      if (provider.startsWith("Mock"))
        throw Error("Sample results cannot create real entries");
      let oldCount = s.records.length;
      let m = matches[choice],
        label = val("label").trim(),
        verified = m && label === accepted(m),
        selectedKind = +val("shape"),
        kind = selectedKind === -2 ? catalogTemplate(label, verified ? m.family : "") : selectedKind;
      toast(
        observe(
          s,
          label,
          photo.photo,
          verified ? provider : "Player label",
          verified ? m.family : "",
          kind,
          kind >= 0 ? palette(kind, photo.swatches) : [],
          photo.shape,
        ),
      );
      if (s.records.length > oldCount && s.records.at(-1)?.line) {
        inspect = s.records.at(-1)!.line;
        tab = "Details";
        window.scrollTo(0, 0);
      }
      photo = undefined;
      matches = [];
      choice = -1;
      provider = "";
      metric = "";
      query = "";
      break;
    }
    case "correct": {
      let r = s.records[n],
        v = prompt("Correct the observation name", r.name)?.trim();
      if (v && validTaxon(v) && !s.records.some((x) => x!==r && canonicalTaxon(x.name)===canonicalTaxon(v))) {
        r.name = v;
        r.source = "Player correction";
        r.family = "";
        if (r.line) { s.plants[r.line].name = v; s.plants[r.line].taxon = v; }
      }
      break;
    }
    case "forget":
      s.records[n].photo = "";
      break;
    case "rename": {
      let v = prompt("Name your hybrid", s.plants[arg].name)?.trim();
      if (v && !net) act(s, "name", 0, arg, v as any);
      break;
    }
    case "local":
      s = local;
      token = "";
      net = null;
      sel = 0;
      tab = "Garden";
      inspect = "";
      sync(s);
      break;
    case "login":
      token = val("token").trim();
      await online("login");
      break;
    case "create":
    case "share":
    case "cancel":
    case "refresh":
      await online(k);
      break;
    case "list":
      await online(k, { key: val("give"), want: +val("want") });
      break;
    case "visit":
      await online(k, { id: n });
      break;
    case "trade": {
      let u = net.users.find((x: any) => x.id === n),
        mine = net.users.find((x: any) => x.id === net.id);
      let key = s.seeds.find(
        (x) =>
          x !== mine?.offer &&
          s.plants[x].kind === u.want &&
          s.plants[x].origin === "starter",
      );
      if (!key)
        throw Error("Buy the requested basic seed or cancel your listing");
      if (
        confirm(
          "Exchange one " +
            templates[u.want].name +
            " for " +
            templates[u.kind].name +
            "?",
        )
      )
        await online(k, { id: n, key, offer: u.offer });
      break;
    }
    default: {
      let idx = ["clone", "stable", "cross"].includes(k)
        ? a
        : ["buy", "quest", "sell", "festival", "order", "line"].includes(k)
          ? n
          : sel;
      let target = k === "plant" ? val("seedbag") : arg || "",
        x = s.plots[sel];
      if (
        (k === "whole" ||
          (k === "harvest" &&
            (s.plants[x.id]?.mode === "single" ||
              (s.plants[x.id]?.mode === "multiple" && x.harvests === 2))) ||
          k === "sellSeed") &&
        rare(k === "sellSeed" ? target : x.id) &&
        !confirm("This removes your last live copy. Continue?")
      )
        return;
      let child = net
        ? await online("act", { args: [k, idx, target, b] })
        : act(s, k, idx, target, b, seed, force);
      if (child) {
        inspect = child;
        window.scrollTo(0, 0);
        toast("New seed · " + s.plants[child].name);
        seed++;
        force = "";
      } else if (k === "harvest") toast("Harvest collected · sell at Market");
      else if (k === "buy" || k === "line" || k==="reseed")
        toast("Seed added to your seed box");
      if (["plant", "harvest", "decorate"].includes(k)) anim = sel;
      if (
        k === "harvest" &&
        !matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        let o = document.createElement("b");
        o.className = "pickup";
        o.textContent = "Harvest collected";
        el("world").append(o);
        setTimeout(() => o.remove(), 1400);
      }
    }
  }
  ping();
  render(anim);
  await persist();
}
function failure(e: any) {
  toast(e.message || "Action failed");
}
document.addEventListener("click", async (e) => {
  let key = (e.target as HTMLElement).closest("button")?.dataset.key;
  if (!key || locked || !ready) return;
  locked = true;
  try {
    await run(key);
  } catch (e) {
    failure(e);
  } finally {
    locked = false;
  }
});
el("settings").dataset.key = "tab:Settings";
el("layout").onclick = () => {
  compact = !compact;
  render();
};
document.addEventListener("change", async (e) => {
  let node = e.target as HTMLInputElement,
    v = node.value;
  if (locked || visiting) return;
  try {
    switch (node.id) {
      case "A":
        a = +v;
        inspect = "";
        break;
      case "B":
        if (+v === a) a = b;
        b = +v;
        inspect = "";
        break;
      case "locus":
        locus = v as typeof locus;
        break;
      case "soil":
      case "habitat":
        await run(node.id + ":" + v);
        return;
      case "rng":
        seed = +v;
        return;
      case "force":
        force = v;
        return;
      case "rate":
        sync(s);
        s.rate = +v;
        break;
      case "camera":
      case "file":
        if (!node.files?.length) return;
        photo = await processPhoto(node.files[0]);
        const pendingLookup = el("lookup") ? val("lookup") : "";
        choice = -1;
        matches = [];
        provider = "";
        metric = "";
        query = pendingLookup;
        break;
      case "import":
      {
        let file = node.files?.[0];
        node.value = "";
        if (!file || net) return;
        let incoming = decode(await file.text());
        if (confirm("Replace the local garden with this backup?")) {
          local = s = incoming;
          sel = 0;
          sync(s);
          broken = false;
          tab = "Garden";
          inspect = "";
        }
        break;
      }
      default:
        return;
    }
    render();
    await persist();
  } catch (e) {
    failure(e);
  }
});
async function init() {
  try {
    let restored = await load();
    if (restored) local = s = restored;
    sync(s);
  } catch {
    broken = true;
    toast("Cannot load save. Export or reset to start fresh.");
  }
  ready = true;
  render();
  await persist();
  if(nativeAndroid){mode="world";coverage=335853;if(tab==="Discover")render()}else if (location.protocol !== "file:") {
    if ("serviceWorker" in navigator && !import.meta.env.DEV)
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    try {
      const config = await (await fetch("/api/mode")).json();
      mode = config.mode;
      coverage = config.coverage || 0;
      if (tab === "Discover") render();
    } catch {}
  }
}
void init();
setInterval(() => {
  if (!ready || locked || visiting) return;
  let before = s.plots.map(stage);
  sync(s);
  if (document.activeElement?.matches("input,select,textarea")||document.querySelector("details[open]")) return;
  let changed = s.plots.findIndex((b, i) => stage(b) !== before[i]);
  if (changed >= 0 || tab === "Garden" || tab === "Breed") render(changed);
  else header();
}, 15000);
document.addEventListener("visibilitychange", () => {
  if (ready && !net) {
    sync(s);
    void persist();
    if (!document.hidden&&!nativeAndroid) render();
  }
});