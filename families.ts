export const WORLD_IMAGE_TAXA=335853;
export const WORLD_CATALOG_TAXA=350364;
export const WORLD_F1_PAIRS=WORLD_CATALOG_TAXA*(WORLD_CATALOG_TAXA+1)/2;
export function canonicalTaxon(name:string){return name.normalize("NFKC").trim().replace(/\s+/gu," ").toLowerCase()}
export function taxonHash(name:string){let h=2166136261;for(const c of name)h=Math.imul(h^c.codePointAt(0)!,16777619);return h>>>0}
