---
license: mit
base_model: imageomics/bioclip-2
library_name: onnx
pipeline_tag: image-feature-extraction
tags: [bioclip, onnx, coreml, int8, marine, biology]
---

# BioCLIP 2 image encoder, ONNX int8

The image encoder of [imageomics/bioclip-2](https://huggingface.co/imageomics/bioclip-2), exported to ONNX and
quantized to int8 (308 MB), for running on a phone. It is used by Muckbook, a non-commercial app that helps
divers identify the animals they saw, offline.

- Input: `[1, 3, 224, 224]` float32 (NCHW). Resize the shorter side to 224 (bicubic), center-crop 224×224,
  scale to 0..1, then normalise with the mean and std in `preprocess.json` (CLIP's).
- Output: a 768-dimensional embedding; compare by cosine similarity.

**Core ML, for iPhones:** `bioclip2-image-int8.tar` (306 MB) holds the same encoder as a Core ML ML program
(`bioclip2-image-int8.mlpackage`, iOS 16+), with 8-bit weights (per channel) and float32 compute. Same input
(`pixels`) and output (`embedding`, unit length). Untar it and compile it on the device
(`MLModel.compileModel(at:)`). On 100 held-out photos its vectors match the PyTorch model at cosine ≥ 0.9996.

The weights are BioCLIP 2's, under its MIT license. If you use this, please cite the BioCLIP 2 paper
(arXiv:2505.23883); the BibTeX is on the [original model card](https://huggingface.co/imageomics/bioclip-2).

## Pollen integration

The worldwide engine uses BioCLIP 2 (Imageomics, https://arxiv.org/abs/2505.23883) with the chichama ONNX conversion from https://huggingface.co/chichama/bioclip-2-onnx-int8/tree/aedd6fb54160bdca757abb027993744604f55323 . The local vision.onnx recenters the first convolution's signed integer weights and zero point to unsigned integers for CPU compatibility. See LICENSE for upstream terms.

Plant names and text embeddings come from Imageomics TreeOfLife-200M, CC0, https://huggingface.co/datasets/imageomics/TreeOfLife-200M/tree/5f2dc493b3dc0e544438a04038ab15faa646b749/embeddings . The input files are txt_emb_bioclip-2.json and txt_emb_bioclip-2.npy. Filtering kingdom Plantae and removing case-insensitive duplicate names yields 350,364 distinct name strings. Some are synonyms or historical taxonomic combinations. Of those, 14,511 had unusable zero vectors in the source, retained for manual lookup only. The 335,853 remaining vectors are quantized individually to signed bytes. For storage the vectors are differenced and Brotli-compressed. At startup of the first worldwide request the server restores the byte vectors. Results are top-ten cosine similarities to the photo embedding, not calibrated probabilities or proof of identity.

The catalog is bundled. npm start automatically installs and verifies the encoder on first use. For offline rebuilds of the index from the above upstream files, install Python 3.11+, numpy and onnx. From the root run:

    python world/convert.py model /path/to/bioclip2-image-int8.onnx
    python world/convert.py index /path/to/txt_emb_bioclip-2.json /path/to/txt_emb_bioclip-2.npy
    node world/pack.mjs

The converter verifies the input file hashes before processing. The temporary plants.i8 is not required after compression.
