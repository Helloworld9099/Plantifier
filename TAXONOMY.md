# Classification data attribution

**GBIF Secretariat — GBIF Backbone Taxonomy**, DOI: https://doi.org/10.48580/d477p, dataset key `d7dddbf4-2cf0-4f39-9b2a-bb099caae36c`.

License: [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/).

Retrieved December 29, 2026 via the GBIF Species Search API (`https://api.gbif.org/v1/species/search`), selecting accepted family-rank records in Plantae. Plantifier filtered the results to family names from the existing catalog and extracted kingdom, phylum, class, order and family fields into `taxonomy.json`. No image or location is sent to GBIF by the scanner. The separate `taxonomy-genus-fallback.json` uses unambiguous genus-to-family associations from the user's existing TreeOfLife plant catalog; it does not invent missing classifications.

The 1,041 named families map to genuine classifications. Names without an available lineage leave affected stages unfilled. The visual model's candidate similarity and consensus thresholds are separate from this taxonomy; the backbone is not a confidence score or proof of identification.
