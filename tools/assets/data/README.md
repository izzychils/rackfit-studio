# Anatomy data

`anatomy.bin.gz` is a small part of the [MakeHuman](https://static.makehumancommunity.org/about/license.html) base mesh: the body surface, the joints of its skeleton, its skin weights, and the body-shape targets listed in `extract.ts`.

MakeHuman released its base mesh, targets and modifiers under **CC0 1.0** (public domain) in September 2020. No attribution is required. It is recorded here so anyone can check where the shapes came from.

It was extracted from the npm package `ara3d-data@1.3.0` (CC0-1.0), which repackages the same files:

```
npm pack ara3d-data@1.3.0 --ignore-scripts
node tools/assets/data/extract.ts <folder with base.pack and targets.pack>
```

The face is smoothed away and the body is reshaped to exact tape measurements when the mannequins are built. See `tools/assets/body`.
