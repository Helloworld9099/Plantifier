import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { randomBytes, createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { coverage, search } from "./worldwide.mjs";
import { identify } from "./identify.mjs";
import { fresh, act, sync, decode } from "./game.ts";
const db = new DatabaseSync(process.env.DB || "pollen.sqlite");
db.exec(
  'CREATE TABLE IF NOT EXISTS accounts(id INTEGER PRIMARY KEY, token TEXT UNIQUE, garden TEXT, public INTEGER DEFAULT 0, offer TEXT DEFAULT "", want INTEGER DEFAULT 0)'.replace(
    '""',
    "''",
  ),
);
const sql = (q) => db.prepare(q),
  hash = (k) => createHash("sha256").update(k).digest("hex");
const name = (id) =>
  ["Fern", "Poppy", "Willow", "Clover", "Juniper", "Hazel"][id % 6] + " " + id;
function update(id, s) {
  sql("UPDATE accounts SET garden=? WHERE id=?").run(JSON.stringify(s), id);
}
function check(x) {
  if (!x) throw Error("Action unavailable");
}
function basic(s, key) {
  let p = s.plants[key];
  return s.seeds.includes(key) && p.origin === "starter" && p.kind < 6;
}
function online(a) {
  let token = a.token,
    me;
  if (a.op === "create") {
    token = randomBytes(32).toString("hex");
    sql("INSERT INTO accounts(token,garden) VALUES (?,?)").run(
      hash(token),
      JSON.stringify(fresh()),
    );
  }
  me = sql("SELECT * FROM accounts WHERE token=?").get(hash(token || ""));
  if (!me) throw Error("Invalid garden access code");
  let s = decode(me.garden);
  sync(s);
  let visit = null,
    child = "";
  if (a.op === "act") {
    let [key, i, arg, extra] = a.args;
    check(
      typeof key === "string" &&
        Number.isInteger(i) &&
        typeof arg === "string" &&
        Number.isInteger(extra) &&
        key !== "name",
    );
    if (key === "sellSeed" || key === "plant")
      check(!me.offer || arg !== me.offer);
    child = act(s, key, i, arg, extra);
  } else if (a.op === "share") {
    sql("UPDATE accounts SET public=? WHERE id=?").run(
      me.public ? 0 : 1,
      me.id,
    );
  } else if (a.op === "list") {
    check(
      basic(s, a.key) && Number.isInteger(a.want) && a.want >= 0 && a.want < 6,
    );
    sql("UPDATE accounts SET offer=?,want=? WHERE id=?").run(
      a.key,
      a.want,
      me.id,
    );
  } else if (a.op === "cancel")
    sql("UPDATE accounts SET offer='' WHERE id=?").run(me.id);
  else if (a.op === "trade" || a.op === "visit") {
    let other = sql("SELECT * FROM accounts WHERE id=?").get(a.id);
    check(other && other.id !== me.id);
    let o = decode(other.garden);
    sync(o);
    if (a.op === "visit") {
      check(other.public);
      visit = { ...o, records: [] };
    } else {
      check(
        other.offer &&
          a.offer === other.offer &&
          basic(o, other.offer) &&
          basic(s, a.key) &&
          a.key !== me.offer &&
          s.plants[a.key].kind === other.want,
      );
      function move(from, to, key) {
        let p = from.plants[key];
        from.seeds.splice(from.seeds.indexOf(key), 1);
        let id = "p" + ++to.seq;
        to.plants[id] = { ...p, id, g: { ...p.g, id } };
        to.seeds.push(id);
      }
      move(o, s, other.offer);
      move(s, o, a.key);
      update(other.id, o);
      sql("UPDATE accounts SET offer='' WHERE id=?").run(other.id);
    }
  }
  update(me.id, s);
  let users = sql(
    "SELECT * FROM accounts WHERE public=1 OR offer<>'' OR id=? LIMIT 200",
  )
    .all(me.id)
    .map((x) => ({
      id: x.id,
      name: name(x.id),
      share: x.public,
      offer: x.offer,
      want: x.want,
      kind: x.offer ? JSON.parse(x.garden).plants[x.offer]?.kind : -1,
    }));
  return {
    token,
    id: me.id,
    name: name(me.id),
    garden: s,
    users,
    visit,
    child,
  };
}
const assets = {
  "/": ["index.html", "text/html"],
  "/index.html": ["index.html", "text/html"],
  "/sw.js": ["sw.js", "text/javascript"],
  "/icon.svg": ["icon.svg", "image/svg+xml"],
  "/manifest.webmanifest": [
    "manifest.webmanifest",
    "application/manifest+json",
  ],
};
let busy = 0;
createServer(async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  try {
    if (req.method === "GET" && Object.hasOwn(assets, req.url)) {
      let [file, mime] = assets[req.url];
      res.setHeader("Content-Type", mime + "; charset=utf-8");
      return res.end(readFileSync("dist/" + file));
    }
    res.setHeader("Content-Type", "application/json");
    if (req.url === "/api/mode")
      return res.end(
        JSON.stringify({ mode: process.env.ID_MODE || "world", coverage }),
      );
    check(
      req.method === "POST" &&
        [
          "/api/identify",
          "/api/play",
          "/api/names",
          "/api/regional",
          "/api/world",
        ].includes(req.url),
    );
    if (req.headers["sec-fetch-site"] === "cross-site") throw Error();
    let total = 0,
      parts = [];
    for await (let part of req) {
      total += part.length;
      check(
        total <=
          (req.url === "/api/play" || req.url === "/api/names"
            ? 8192
            : 4000000),
      );
      parts.push(part);
    }
    let bytes = Buffer.concat(parts);
    if (req.url === "/api/names")
      return res.end(JSON.stringify({ results: search(bytes.toString()) }));
    if (req.url !== "/api/play") {
      check(busy < 2);
      busy++;
      try {
        return res.end(
          JSON.stringify(
            await identify(
              bytes,
              req.url === "/api/regional"
                ? "local"
                : req.url === "/api/world"
                  ? "world"
                  : undefined,
            ),
          ),
        );
      } finally {
        busy--;
      }
    }
    let a = JSON.parse(bytes);
    db.exec("BEGIN IMMEDIATE");
    try {
      let out = online(a);
      db.exec("COMMIT");
      return res.end(JSON.stringify(out));
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  } catch (e) {
    res.statusCode = 400;
    res.end(
      JSON.stringify({
        error:
          req.url === "/api/identify"
            ? "Cannot analyze image. Check server and photo."
            : e.message === "Invalid garden access code"
              ? e.message
              : "Action unavailable. Refresh and check inventory or cooldowns.",
      }),
    );
  }
}).listen(
  Number(process.env.PORT || 4173),
  process.env.HOST || "127.0.0.1",
  () => console.log("Pollen listening on port " + (process.env.PORT || 4173)),
);
