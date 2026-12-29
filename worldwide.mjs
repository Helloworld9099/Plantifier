import * as ort from "onnxruntime-node";
import { brotliDecompressSync } from "node:zlib";
import { readFileSync } from "node:fs";
import sharp from "sharp";
import { fileURLToPath } from "node:url";
const file = (x) => fileURLToPath(new URL("./world/" + x, import.meta.url));
const {
  mean,
  std,
  size,
  embedding_dim: dim,
} = JSON.parse(readFileSync(file("preprocess.json")));
const count = 335853;
let db, loading;
function names() {
  if (!db) {
    const rows = readFileSync(file("plants.tsv"), "utf8").trimEnd().split("\n");
    if (rows.length !== count) throw Error("Index does not match catalog");
    db = rows.concat(
      readFileSync(file("manual.tsv"), "utf8").trimEnd().split("\n"),
    );
  }
  return db;
}
function label(i) {
  let [species, family, common = ""] = names()[i].split("\t");
  return { species, family, common, manualOnly: i >= count };
}
export const coverage = count;
export function search(q) {
  const prefix = q.trim().toLowerCase();
  if (prefix.length < 2 || prefix.length > 80) return [];
  const found = [],
    other = [];
  for (let [i, row] of names().entries()) {
    let text = row.toLowerCase();
    if (text.startsWith(prefix + "\t")) return [label(i)];
    if (text.endsWith("\t" + prefix)) {
      found.unshift(label(i));
      continue;
    }
    if (text.startsWith(prefix)) {
      if (found.length < 12) found.push(label(i));
    } else if (other.length < 12 && text.includes(prefix)) other.push(label(i));
  }
  return [...found, ...other].slice(0, 12);
}
async function open() {
  const net = await ort.InferenceSession.create(file("vision.onnx"), {
    intraOpNumThreads: 3,
    interOpNumThreads: 1,
  });
  const buf = brotliDecompressSync(readFileSync(file("plants.br")), {
    maxOutputLength: count * dim,
  });
  if (buf.length !== count * dim) throw Error("Incorrect index length");
  const matrix = new Int8Array(buf.buffer, buf.byteOffset, buf.length);
  for (let j = dim; j < matrix.length; j++) matrix[j] += matrix[j - dim];
  names();
  return { net, matrix };
}
export async function worldwide(image) {
  const raw = await sharp(image, { limitInputPixels: 24000000 })
    .rotate()
    .removeAlpha()
    .toColourspace("srgb")
    .resize(size, size, { fit: "cover", position: "centre", kernel: "cubic" })
    .raw()
    .toBuffer();
  const { net, matrix } = await (loading ??= open().catch((e) => {
    loading = undefined;
    throw e;
  }));
  const n = size * size,
    x = new Float32Array(n * 3);
  for (let k = 0; k < 3; k++)
    for (let j = 0; j < n; j++)
      x[k * n + j] = (raw[3 * j + k] / 255 - mean[k]) / std[k];
  const { embedding } = await net.run({
    pixels: new ort.Tensor("float32", x, [1, 3, size, size]),
  });
  const v = embedding.data;
  if (v.length !== dim) throw Error("Unexpected image vector");
  const norm = Math.sqrt(v.reduce((sum, x) => sum + x * x, 0));
  if (!Number.isFinite(norm) || norm === 0) throw Error("Invalid image vector");
  // Return cosine similarities, never normalized as a probability over candidates.
  const top = [];
  for (let i = 0, offset = 0; i < count; i++, offset += dim) {
    let dot = 0,
      sq = 0;
    for (let j = 0; j < dim; j++) {
      const z = matrix[offset + j];
      dot += v[j] * z;
      sq += z * z;
    }
    const score = dot / (norm * Math.sqrt(sq));
    if (top.length < 10 || score > top[9].score) {
      top.push({ i, score });
      top.sort((a, b) => b.score - a.score);
      if (top.length > 10) top.pop();
    }
  }
  return {
    provider: "BioCLIP 2 · Worldwide",
    metric: "cosine",
    coverage: count,
    results: top.map(({ i, score }) => ({ ...label(i), score })),
  };
}
