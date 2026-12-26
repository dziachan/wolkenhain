// Glitzersee. Die Tiefe am echten Gelände bestimmt die Farbe und die Brandung.
import * as THREE from 'three';
import { mulberry32 } from '../../shared/rng.js';
import { lakePlantsGeo } from './props.js';
import { waterLight } from './land.js';

export function buildLake(world, water, height) {
  const { x, y, z, r } = water;
  const geo = new THREE.PlaneGeometry(2 * r, 2 * r, 72, 72);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const depth = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) depth[i] = y - height(x + pos.getX(i), z + pos.getZ(i));
  geo.setAttribute('depth', new THREE.BufferAttribute(depth, 1));
  const time = { value: 0 };
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...waterLight(world), t: time }, transparent: true, depthWrite: false,
    vertexShader: `
      uniform float t;
      attribute float depth;
      varying vec2 p;
      varying float d;
      void main() {
        p = position.xz;
        vec3 v = position;
        float wave = 0.016*sin(dot(p,vec2(1.3,1.8))+t*1.6)+0.011*cos(p.y*3.1-t*1.3);
        v.y += wave;
        d = depth + wave;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(v,1.);
      }`,
    fragmentShader: `
      varying vec2 p;
      varying float d;
      uniform float t; uniform float uLight; uniform vec3 uFogC; uniform vec2 uFog;
      float hash(vec2 v) {
        vec3 h = fract(v.xyx * vec3(0.1031,0.1030,0.0973));
        h += dot(h,h.yzx + 33.33);
        return fract((h.x+h.y)*h.z);
      }
      float noise(vec2 v) {
        vec2 i = floor(v), f = fract(v);
        f = f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      float stripe(float a,float w) { return 1.-smoothstep(w,w+max(0.012,fwidth(a)),abs(a)); }
      void main() {
        vec2 drift = vec2(0.12,0.06)*t;
        vec2 q = p+0.38*vec2(noise(p*0.9+drift),noise(p*1.3-drift));
        float wind = noise(q*vec2(0.65,2.4)-drift);
        float ripples = noise(q*vec2(1.8,7.)+drift*2.);
        float light = noise(q*0.27+vec2(0,t*0.042))+0.19*wind;
        float edge = d + 0.04*(wind-0.5);
        // Türkises Flachwasser und große, langsam wandernde Himmelsreflexe.
        float deep = smoothstep(0.04,0.54,edge)*(1.-smoothstep(8.0,16.4,length(q)+wind));
        vec3 c = mix(vec3(.052,.65,.56),vec3(.014,.22,.52),deep);
        c += vec3(.052,.135,.13)*smoothstep(.42,.54,light);
        c += vec3(.095,.12,.10)*smoothstep(.78,.82,light);
        float glint = smoothstep(.74,.83,ripples*.66+wind*.34);
        c += vec3(.08,.14,.12)*(wind-.4) + vec3(.64,.76,.76)*glint;
        // Gebrochene helle Säume laufen zum Sand aus.
        float wave = .14 + .065*sin(1.85*t + .33*p.y + .22*p.x);
        float foam = stripe(edge-.027,.019) + stripe(edge-wave,.008)*smoothstep(.37,.65,wind);
        c = mix(c,vec3(.88,1.,.98),min(1.,foam*.86));
        // Wellenringe um das Boot am Steg
        float boat = length((p-vec2(-11.5,-2.4))*vec2(.51,1.));
        float phase = fract(.34*t);
        c += vec3(.4,.55,.49)*stripe(boat-.81-phase*.95,.018)*(1.-phase);
        // Einzelne Lichtsterne auf der Wasseroberfläche
        vec2 cell = floor(p/2.5);
        vec2 star = (fract(p/2.5)-.2-.60*vec2(hash(cell),hash(cell+7.)))*2.5;
        float pulse = smoothstep(.83,1.,sin(t*2.4+hash(cell+12.)*42.));
        c += vec3(.98,1.,.86)*pulse*(1.-smoothstep(.22,.235,length(star)))*stripe(star.x*star.y,.0015);
        c = mix(c * uLight, uFogC, smoothstep(uFog.x, uFog.y, 1. / gl_FragCoord.w));
        gl_FragColor = vec4(c, mix(.52,.98,smoothstep(-.02,.36,d)));
        #include <colorspace_fragment>
      }`,
  });
  const lake = new THREE.Mesh(geo, mat);
  lake.position.set(x, y, z);
  lake.userData.noSee = true;
  world.group.add(lake);
  const plants = new THREE.Mesh(lakePlantsGeo(mulberry32(93)), world.propMat);
  plants.position.copy(lake.position);
  plants.userData.noOutline = true;
  world.group.add(plants);
  world.animated.push((dt, t) => {
    time.value = t;
    plants.position.y = y + .014 * Math.sin(t * 1.4);
  });
}
