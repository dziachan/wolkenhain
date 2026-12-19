// Toon-Bausteine: Cel-Shading-Materialien mit 3 Stufen, Umriss als nach außen geschobene Rückseite.
// Wird von Spielerfigur, Ausrüstung, Reittieren und Monstern gemeinsam benutzt.
import * as THREE from 'three';

export const OUTLINE = 0x2a1810;

// ------------------------------------------------------------------ Materialien
export const GRAD = (() => {
  const t = new THREE.DataTexture(new Uint8Array([105, 255]), 2, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
})();

const matCache = new Map();
export function toon(color, o = {}) {
  const key = color + '|' + (o.emissive || '') + '|' + (o.double ? 1 : 0);
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshToonMaterial({ color, gradientMap: GRAD, side: o.double ? THREE.DoubleSide : THREE.FrontSide });
    if (o.emissive) { m.emissive = new THREE.Color(o.emissive); m.emissiveIntensity = 0.55; }
    animeRim(m);
    m.__keep = true;
    matCache.set(key, m);
  }
  return m;
}

// Anime-Glanzkante: heller Rand an der Silhouette (Fresnel), lässt Figuren vor dem Hintergrund leuchten
export function animeRim(m, k = 0.32) {
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `
      float rimF = 1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);
      outgoingLight += (diffuseColor.rgb * 0.6 + vec3(0.4)) * smoothstep(0.55, 0.85, rimF) * ${k.toFixed(2)};
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'rim' + k;
}

const olCache = new Map();
export function outlineMat(w) {
  let m = olCache.get(w);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color: OUTLINE, side: THREE.BackSide });
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n  transformed += normalize(normal) * ${w.toFixed(4)};`)
        .replace('#include <project_vertex>', '#include <project_vertex>\n  gl_Position.z += 0.0025 * gl_Position.w;');
    };
    m.customProgramCacheKey = () => 'outline' + w;
    m.__keep = true;
    olCache.set(w, m);
  }
  return m;
}

// ------------------------------------------------------------------ Bausteine (Modellraum)
const geoCache = new Map();
export function geo(key, make) {
  let g = geoCache.get(key);
  if (!g) { g = make(); g.__keep = true; geoCache.set(key, g); }
  return g;
}

// Teil mit Toon-Material und Umriss
export function part(g, color, o = {}) {
  const m = new THREE.Mesh(g, toon(color, o));
  m.castShadow = true;
  if (o.outline !== false) {
    const ol = new THREE.Mesh(g, outlineMat(o.ow || 0.008));
    m.add(ol);
  }
  return m;
}

export function shadeHex(hex, amt) {
  const c = new THREE.Color(hex);
  if (amt < 0) c.multiplyScalar(1 + amt); else c.lerp(new THREE.Color('#ffffff'), amt);
  return '#' + c.getHexString();
}
