import fs from "node:fs";
import { brotliCompressSync, constants } from "node:zlib";
let data = fs.readFileSync("world/plants.i8");
for (let j = data.length - 1; j >= 768; j--) data[j] -= data[j - 768];
fs.writeFileSync(
  "world/plants.br",
  brotliCompressSync(data, { params: { [constants.BROTLI_PARAM_QUALITY]: 3 } }),
);
