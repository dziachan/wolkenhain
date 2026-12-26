// Beide Körper verwenden die Gelenkreihenfolge und die Bindepose von basis.glb.
// Das Skelett gehört zur Spielfigur, Geometrie und Texturen teilen sich alle Instanzen.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { GRAD } from './toon.js';

const urls = {
  f: new URL('../../assets/models/spieler/weiblich.glb', import.meta.url),
  m: new URL('../../assets/models/spieler/maennlich.glb', import.meta.url),
};
const figures = new Map();
const skinBase = new THREE.Color('#f7d2b0');
const skinFactor = new THREE.Color(1 / skinBase.r, 1 / skinBase.g, 1 / skinBase.b);

export async function loadFigures(rig) {
  let skeleton;
  rig.traverse(o => { if (o.isSkinnedMesh) skeleton = o.skeleton; });
  await Promise.all(Object.entries(urls).map(async ([id, url]) => {
    try {
      const { scene } = await new GLTFLoader().loadAsync(url.href);
      let body;
      scene.traverse(o => { if (o.isSkinnedMesh) body = o; });
      const { bones, boneInverses } = body.skeleton;
      if (bones.length !== skeleton.bones.length || bones.some((b, i) =>
        b.name !== skeleton.bones[i].name || !boneInverses[i].equals(skeleton.boneInverses[i]))) {
        throw new Error('Andere Bindepose');
      }
      const full = body.geometry, tucked = new THREE.BufferGeometry();
      // Unter Helm oder Wechselfrisur liegen die Spitzen eng am Kopf an.
      for (const [k, attr] of Object.entries(full.attributes)) tucked.setAttribute(k, attr);
      tucked.setAttribute('position', full.attributes._tucked);
      tucked.setIndex(full.index);
      full.__keep = tucked.__keep = true;
      figures.set(id, { full, tucked, map: body.material.map, mask: body.material.aoMap });
    } catch (e) { console.warn('Ersatzfigur für ' + id, e); }
  }));
}

export function figureFor(g) { return figures.get(g === 'm' ? 'm' : 'f'); }

// Maskenkanäle der GLBs: Haar, Iris, Haut. Originale Schatten, Pupillen und
// Lichtpunkte bleiben erhalten. Ein Shader für alle Farbvarianten, keine Texturkopien.
export function figureMaterial(figure) {
  const mat = new THREE.MeshToonMaterial({ map: figure.map, gradientMap: GRAD });
  const colors = {
    tintMask: { value: figure.mask }, hairTint: { value: new THREE.Color() },
    eyeTint: { value: new THREE.Color() }, skinTint: { value: new THREE.Color() },
    clothTint: { value: new THREE.Color() },
  };
  mat.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, colors);
    shader.vertexShader = 'attribute float _cloth; varying float garment;\n' + shader.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n garment = _cloth;');
    shader.fragmentShader = `
      varying float garment;
      uniform sampler2D tintMask;
      uniform vec3 hairTint, eyeTint, skinTint, clothTint;
    ` + shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      vec3 region = texture2D(tintMask, vMapUv).rgb;
      vec3 src = diffuseColor.rgb;
      float shade = dot(src, vec3(.45, .4, .15));
      vec3 hair = hairTint * clamp(shade * 26., .14, 1.6) + vec3(max(shade - .043, 0.) * .55);
      diffuseColor.rgb = mix(src, src * skinTint, region.b);
      diffuseColor.rgb = mix(diffuseColor.rgb, hair, region.r);
      diffuseColor.rgb = mix(diffuseColor.rgb, eyeTint * min(1.45, shade * 8.), region.g);
      diffuseColor.rgb = mix(diffuseColor.rgb, clothTint, smoothstep(.3, .7, garment));
    `);
  };
  mat.tint = (look, cloth) => {
    colors.hairTint.value.set(look.hc || '#5a3a24');
    colors.eyeTint.value.set(look.ec || '#3a7aff');
    colors.skinTint.value.set(look.sk || '#f7d2b0').multiply(skinFactor);
    colors.clothTint.value.set(cloth);
  };
  return mat;
}
