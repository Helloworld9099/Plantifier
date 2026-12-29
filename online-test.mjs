import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { once } from "node:events";
const app = spawn(process.execPath, ["--import", "tsx", "server.mjs"], {
  env: { ...process.env, DB: ":memory:", PORT: "4401", ID_MODE: "world" },
});
try {
  await once(app.stdout, "data");
  const call = async (op, token = "", args = {}) =>
    (
      await fetch("http://127.0.0.1:4401/api/play", {
        method: "POST",
        body: JSON.stringify({ op, token, ...args }),
      })
    ).json();
  const [a, b, c] = await Promise.all([
    call("create"),
    call("create"),
    call("create"),
  ]);
  assert.ok(a.token && b.token && c.token);
  assert.ok((await call("login", "bad")).error);
  assert.ok((await call("act", a.token, { args: ["cash", 0, "", 0] })).error);
  assert.ok((await call("visit", b.token, { id: a.id })).error);
  await call("share", a.token);
  assert.equal(
    (await call("visit", b.token, { id: a.id })).visit.plots.length,
    10,
  );
  await call("list", a.token, { key: "p2", want: 1 });
  assert.ok(
    (await call("act", a.token, { args: ["plant", 1, "p2", 0] })).error,
  );
  let out = await Promise.all(
    [b, c].map((u) =>
      call("trade", u.token, { key: "p4", id: a.id, offer: "p2" }),
    ),
  );
  assert.equal(out.filter((x) => x.error).length, 1);
  let garden = (await call("login", a.token)).garden;
  assert.equal(garden.seeds.length, 6);
  assert.equal(
    garden.seeds.filter((k) => garden.plants[k].kind === 1).length,
    2,
  );
  let id = await fetch("http://127.0.0.1:4401/api/identify", {
    method: "POST",
    body: readFileSync("weights/example.jpg"),
  });
  const result = await id.json();
  assert.equal(result.coverage, 335853);
  assert.equal(result.metric, "cosine");
  let candidates = result.results;
  assert.equal(candidates.length, 10);
  assert.ok(candidates[0].score > candidates[1].score);
  const query = async (path, body) =>
    (
      await fetch("http://127.0.0.1:4401/api/" + path, { method: "POST", body })
    ).json();
  assert.equal(
    (await query("names", "Sabal palmetto")).results[0].manualOnly,
    false,
  );
  assert.equal(
    (await query("names", "Solanum tuberosum")).results[0].manualOnly,
    true,
  );
  assert.equal(
    (await query("regional", readFileSync("weights/example.jpg"))).results
      .length,
    5,
  );
  assert.ok((await query("world", "not an image")).error);
  console.log(
    "PASS · account restore, private visits, showcase, debug rejection, reservation, concurrent trades and real image inference",
  );
} finally {
  app.kill();
}
