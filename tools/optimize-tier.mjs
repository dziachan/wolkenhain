// Tiere aus Meshy (Brumm und die Reittiere): macht aus dem Export die schlanke Spielversion (ohne Normal-/Rauheits-Texturen, WebP 1024 px).
// Nur Laufen steckt in den Modellen; alles andere bewegen client/render/brumm.js und mount.js über die Knochen (rig.js).
// Aufruf: npm i --no-save @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions sharp
//        node tools/optimize-tier.mjs <eingabe.glb> assets/models/reittiere/<name>.glb
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, resample, textureCompress, quantize } from '@gltf-transform/functions';
import sharp from 'sharp';
const [inp, out] = process.argv.slice(2);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ sharp });
const doc = await io.read(inp), root = doc.getRoot();
for (const m of root.listMaterials()) { m.setNormalTexture(null); m.setMetallicRoughnessTexture(null); m.setMetallicFactor(0); m.setRoughnessFactor(1); }
for (const mesh of root.listMeshes()) for (const p of mesh.listPrimitives()) p.setAttribute('TANGENT', null);
for (const a of root.listAnimations()) a.setName('laufen');
await doc.transform(
  resample({ tolerance: 0.0004 }), prune(), dedup(),
  quantize({ pattern: /^(NORMAL|TEXCOORD|JOINTS|WEIGHTS)(_\d+)?$/ }),   // Positionen bleiben genau, damit der Umriss stimmt
  textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [1024, 1024], quality: 88 }),
);
await io.write(out, doc);
