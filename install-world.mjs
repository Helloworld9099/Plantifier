import { existsSync, readFileSync, writeFileSync, renameSync } from "node:fs";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
const path = "world/vision.onnx";
const url =
  "https://huggingface.co/chichama/bioclip-2-onnx-int8/resolve/aedd6fb54160bdca757abb027993744604f55323/bioclip2-image-int8.onnx";
const hash = (b) => createHash("sha256").update(b).digest("hex");
const output =
  "7b6b94848eda50ff8b6563abb599822455707d19ddd4569c334e9e432a0bb33a";
if (!existsSync(path) || hash(readFileSync(path)) !== output) {
  console.log("Downloading the BioCLIP 2 image encoder once (308 MB).");
  const temp = path + ".part";
  try {
    execFileSync(
      "curl",
      [
        "--fail",
        "--location",
        "--retry",
        "2",
        "--proto",
        "=https",
        "--silent",
        "--show-error",
        url,
        "--output",
        temp,
      ],
      { stdio: "inherit" },
    );
  } catch {
    const r = await fetch(url, { signal: AbortSignal.timeout(600000) });
    if (!r.ok)
      throw Error(
        "Model download failed. Check the connection and retry npm start.",
      );
    writeFileSync(temp, new Uint8Array(await r.arrayBuffer()));
  }
  let data = readFileSync(temp);
  if (
    hash(data) !==
    "fb59cbb9c2b6118b47d74105dad9532151945fc00d02462767c58456534f9f35"
  )
    throw Error("Unexpected encoder version or incomplete download");
  // Reproduce world/convert.py for this pinned ONNX file without a Python dependency.
  // First convolution tensor headers and recentered uint8 zero point.
  Buffer.from(
    "AkIedmlzdWFsLmNvbnYxLndlaWdodF96ZXJvX3BvaW50SgGAKq7gJAiACAgDCA4IDhACQh12aXN1YWwuY29udjEud2VpZ2h0X3F1YW50aXplZEqA4CQ=",
    "base64",
  ).copy(data, 2868279);
  for (let i = 2868365; i < 3470477; i++) data[i] ^= 128;
  if (hash(data) !== output)
    throw Error("Encoder conversion did not match reference");
  writeFileSync(temp, data);
  renameSync(temp, path);
  console.log("Worldwide identification is ready.");
}
