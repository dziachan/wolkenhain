// Macht aus einem Meshy-Export (GLB mit Mixamo-Rig) die schlanke Spielversion:
// nur benötigte Animationen, keine Normal-/Rauheits-Texturen, WebP-Textur 1024 px.
// Aufruf: npm i --no-save @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions sharp
//        node tools/optimize-model.mjs <eingabe.glb> assets/models/spieler/basis.glb
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, resample, textureCompress } from '@gltf-transform/functions';
import sharp from 'sharp';
const [inp, out] = process.argv.slice(2);
const KEEP = new Set(['Run_02', 'RunFast', 'Archery_Shot_3', 'BeHit_FlyUp_inplace', 'Cheer_with_Both_Hands_Up', 'Collect_Object', 'Hit_Reaction_1', 'Right_Hand_Sword_Slash', 'Short_Breathe_and_Look_Around', 'mage_soell_cast', 'Walking']);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ sharp });
const doc = await io.read(inp);
const root = doc.getRoot();
for (const a of root.listAnimations()) if (!KEEP.has(a.getName())) a.dispose();
for (const m of root.listMaterials()) {
  m.setNormalTexture(null); m.setMetallicRoughnessTexture(null);
  m.setMetallicFactor(0); m.setRoughnessFactor(1);
}
for (const mesh of root.listMeshes()) for (const p of mesh.listPrimitives()) { const t = p.getAttribute('TANGENT'); if (t) { p.setAttribute('TANGENT', null); t.dispose(); } }
await doc.transform(
  resample({ tolerance: 0.0008 }),
  prune(), dedup(),
  textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [1024, 1024], quality: 88 }),
);
await io.write(out, doc);
