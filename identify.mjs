import { worldwide } from "./worldwide.mjs";
import sharp from "sharp";
import * as ort from "onnxruntime-node";
import { readFileSync } from "node:fs";
const labels = JSON.parse(readFileSync("weights/labels.json"));
const { mean, std } = JSON.parse(
  readFileSync("weights/metadata.json"),
).preprocessing;
let net;
export async function identify(image, mode = process.env.ID_MODE || "world") {
  if (mode === "world") return worldwide(image);
  const data = sharp(image, { limitInputPixels: 24000000 })
    .rotate()
    .removeAlpha()
    .toColourspace("srgb");
  if (mode === "mock")
    return {
      provider: "Mock · sample only",
      results: [
        { species: "Helianthus annuus", score: 0.81, family: "Asteraceae" },
      ],
    };
  if (mode === "api") {
    if (!process.env.PLANTNET_KEY) throw Error("Missing server key");
    const form = new FormData();
    form.append(
      "images",
      new Blob([await data.jpeg().toBuffer()], { type: "image/jpeg" }),
      "plant.jpg",
    );
    form.append("organs", "auto");
    const res = await fetch(
      "https://my-api.plantnet.org/v2/identify/all?api-key=" +
        encodeURIComponent(process.env.PLANTNET_KEY),
      { method: "POST", body: form, signal: AbortSignal.timeout(20000) },
    );
    if (!res.ok) throw Error("Identification service unavailable");
    return {
      provider: "Pl@ntNet API",
      results: (await res.json()).results
        .slice(0, 5)
        .map(({ species: s, score }) => ({
          species: s.scientificNameWithoutAuthor,
          family: s.family.scientificNameWithoutAuthor,
          score,
        })),
    };
  }
  net ??= ort.InferenceSession.create("weights/model.onnx", {
    intraOpNumThreads: 3,
  });
  let n = 512 * 512,
    raw = await data
      .resize(512, 512, { fit: "fill", kernel: "cubic" })
      .raw()
      .toBuffer(),
    x = new Float32Array(3 * n);
  for (let k = 0; k < 3; k++)
    for (let i = 0; i < n; i++)
      x[k * n + i] = (raw[i * 3 + k] / 255 - mean[k]) / std[k];
  let z = (
    await (
      await net
    ).run({ pixel_values: new ort.Tensor("float32", x, [1, 3, 512, 512]) })
  ).logits.data;
  let max = Math.max(...z),
    probs = Array.from(z, (a) => Math.exp(a - max)),
    sum = probs.reduce((a, b) => a + b);
  return {
    provider: "Pl@ntNet · PlantCLEF 2024",
    results: labels
      .map((v, i) => ({ ...v, score: probs[i] / sum }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 5),
  };
}
