import { templates } from "./genetics";

export type Match = {
  species: string;
  common?: string;
  manualOnly?: boolean;
  score: number;
  family: string;
};
export function template(name: string, family: string) {
  let x = name.toLowerCase();
  for (let [i, re] of [
    /helianthus|sunflower/,
    /opuntia|prickly pear/,
    /fragaria|strawberry/,
    /lavandula|lavender/,
    /vitis|grape/,
    /\bmalus\b|^apple$/,
    /bellis|daisy/,
    /mentha|mint/,
    /nymphaea|water lily/,
  ].entries())
    if (re.test(x)) return i;
  if(/^salix babylonica$/i.test(name))return 9;
  return (
    (
      {
        Asteraceae: 6,
        Lamiaceae: 7,
        Cactaceae: 1,
        Vitaceae: 4,
        Nymphaeaceae: 8,
        Fagaceae: 9,
        Magnoliaceae: 9,
        Arecaceae: 9,
        Juglandaceae: 9,
        Lauraceae: 9,
        Myrtaceae: 9,
        Moraceae: 9,
        Dipterocarpaceae: 9,
        Anacardiaceae: 9,
        Pinaceae: 9,
        Cupressaceae: 9,
        Crassulaceae: 1,
        Aizoaceae: 1,
        Asphodelaceae: 1,
        Araceae: 12,
        Convolvulaceae: 12,
        Cucurbitaceae: 12,
        Passifloraceae: 12,
        Malvaceae: 11,
        Ericaceae: 11,
        Theaceae: 11,
        Hydrangeaceae: 11,
        Pteridaceae: 13,
        Aspleniaceae: 13,
        Blechnaceae: 13,
        Iridaceae: 10,
        Strelitziaceae: 10,
        Zingiberaceae: 10,
        Papaveraceae: 6,
        Ranunculaceae: 6,
        Apiaceae: 6,
        Brassicaceae: 6,
        Plantaginaceae: 14,
        Boraginaceae: 14,
        Liliaceae: 14,
        Amaryllidaceae: 14,

        Betulaceae: 9,
        Salicaceae: 9,
        Sapindaceae: 9,
        Oleaceae: 9,
        Orchidaceae: 10,
        Rosaceae: 11,
        Araliaceae: 12,
        Dryopteridaceae: 13,
        Polypodiaceae: 13,
        Campanulaceae: 14,
        Poaceae: 13, Cyperaceae: 13, Juncaceae: 13,
        Fabaceae: 14, Rubiaceae: 11, Euphorbiaceae: 11,
        Melastomataceae: 11, Apocynaceae: 11, Acanthaceae: 14,
        Piperaceae: 12, Bromeliaceae: 14, Caryophyllaceae: 6,
        Primulaceae: 14, Gesneriaceae: 14, Asparagaceae: 14,
        Solanaceae: 11, Annonaceae: 9, Rutaceae: 9,
        Amaranthaceae: 14, Orobanchaceae: 14, Phyllanthaceae: 11,
        Proteaceae: 11, Gentianaceae: 14, Scrophulariaceae: 14,
      } as Record<string, number>
    )[family] ?? -1
  );
}
/** Every catalog species receives a breedable game template. Unclassified
 * taxa use a neutral editable fallback, not an asserted botanical trait. */
export function catalogTemplate(name: string, family: string) {
  const known = template(name, family);
  // Unknown habits use a neutral flowering herb, not an arbitrary cactus,
  // tree or fruiting form chosen from a name hash. The player can correct
  // the template, while the photo supplies observed colors and proportions.
  return known >= 0 ? known : 14;
}
export async function processPhoto(file: File) {
  let img = await createImageBitmap(file),
    canvas = document.createElement("canvas"),
    scale = Math.min(1, 1024 / Math.max(img.width, img.height));
  canvas.width = Math.max(1, Math.floor(img.width * scale));
  canvas.height = Math.max(1, Math.floor(img.height * scale));
  let ctx = canvas.getContext("2d")!;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  img.close();
  let blob = await new Promise<Blob>((ok) =>
    canvas.toBlob((b) => ok(b!), "image/jpeg", 0.9),
  );
  let pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  let xmin = canvas.width,
    xmax = 0,
    ymin = canvas.height,
    ymax = 0;
  const groups = [
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ];
  for (let i = 0; i < pixels.length; i += 32) {
    let [r, g, b] = pixels.subarray(i, i + 3),
      hi = Math.max(r, g, b);
    if (hi < 57 || hi - Math.min(r, g, b) < 40) continue;
    let j = g >= r * 0.94 && g > b ? 0 : r > g * 1.22 || b > g * 1.2 ? 1 : -1;
    if (j < 0) continue;
    let x = (i / 4) % canvas.width,
      y = Math.floor(i / 4 / canvas.width);
    xmin = Math.min(xmin, x);
    xmax = Math.max(xmax, x);
    ymin = Math.min(ymin, y);
    ymax = Math.max(ymax, y);
    let a = groups[j];
    a[0] += r;
    a[1] += g;
    a[2] += b;
    a[3]++;
  }
  const swatches = groups.map((a) =>
    a[3] < 12
      ? ""
      : "#" +
        a
          .slice(0, 3)
          .map((x) =>
            Math.round(x / a[3])
              .toString(16)
              .padStart(2, "0"),
          )
          .join(""),
  );
  let ratio = Math.min(1, 384 / Math.max(canvas.width, canvas.height)),
    thumb = document.createElement("canvas");
  thumb.width = canvas.width * ratio;
  thumb.height = canvas.height * ratio;
  thumb.getContext("2d")!.drawImage(canvas, 0, 0, thumb.width, thumb.height);
  let w = Math.max(1, xmax - xmin + 1),
    h = Math.max(1, ymax - ymin + 1),
    total = groups[0][3] + groups[1][3];
  let shape =
    total < 50
      ? undefined
      : {
          aspect: h / w,
          coverage: Math.min(1, (total * 8) / (w * h)),
          colorShare: groups[1][3] / total,
        };
  return { shape, blob, photo: thumb.toDataURL("image/jpeg", 0.78), swatches };
}
export function palette(i: number, swatches: string[]) {
  return templates[i].g.colors.map((v, k) => swatches[k === 0 ? 0 : 1] || v);
}
