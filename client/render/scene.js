// Renderer, frei drehbare Kamera und Licht.
import * as THREE from 'three';

const ZOOM_MIN = 10, ZOOM_MAX = 46;

export class Scene3D {
  constructor(container) {
    // Kantenglättung passiert im Zwischenbild (MSAA je Grafikstufe), nicht im Fenster selbst
    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    // Grafikstufe: hoch / mittel / niedrig (gespeichert; ohne Wahl automatisch nach Bildrate)
    this.q = localStorage.getItem('wh-gfx') || 'mittel';
    this.renderer.setPixelRatio(Scene3D.PR[this.q]());
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);
    this.canvas = this.renderer.domElement;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(30, 1, 1, 500);
    this.yaw = 0;            // Blickrichtung (0 = Norden), mit gedrückter rechter Maustaste drehbar
    this.tilt = 0;           // zusätzliche Neigung (rechte Maustaste hoch/runter)
    this.pitch = 0.92;       // folgt dem Zoom (nah = flacher)
    this.dist = 30;
    this.distTarget = 30;
    this.target = new THREE.Vector3(100, 0, 150);
    this.shake = 0;
    this.shakeEnabled = localStorage.getItem('wh-shake') !== '0';

    this.hemi = new THREE.HemisphereLight(0xe8f6ff, 0x7a9a5a, 1.9);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff0d8, 2.4);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.setScalar(this.q === 'hoch' ? 2048 : 1024);
    const sc = this.sun.shadow.camera;
    sc.left = -34; sc.right = 34; sc.top = 34; sc.bottom = -34; sc.near = 1; sc.far = 120;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.03;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);
    this.sunOffset = new THREE.Vector3(-22, 40, 16);

    this.raycaster = new THREE.Raycaster();
    this.initGrade();
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  // Farbgebung wie gemalt (Ghibli-artig): weniger Sättigung, warmes Licht, weiche Schatten, Papierkorn, Vignette
  initGrade() {
    this.rt = new THREE.WebGLRenderTarget(4, 4, { samples: Scene3D.MSAA[this.q], type: THREE.HalfFloatType });
    this.gradeMat = new THREE.ShaderMaterial({
      uniforms: { tDiffuse: { value: this.rt.texture }, uRes: { value: new THREE.Vector2(1, 1) }, uSat: { value: 1.0 }, uTint: { value: new THREE.Vector3(1, 1, 1) }, uDark: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 uRes; uniform float uSat; uniform vec3 uTint; uniform float uDark; varying vec2 vUv;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        void main(){
          vec3 lin = texture2D(tDiffuse, vUv).rgb;
          // sehr helle Effekte (über 1.0) begrenzen, sonst kippen die Farbkurven ins Gegenteil (Cyan/Blau)
          vec3 c = pow(clamp(lin, 0.0, 1.0), vec3(1.0 / 2.2));
          float l = dot(c, vec3(0.299, 0.587, 0.114));
          c = mix(vec3(l), c, uSat);                                  // Sättigung (Oberwelt: kräftig, aber nicht grell)
          c *= uTint;                                                 // Farbstimmung der Region
          c *= mix(vec3(1.05, 1.02, 0.96), vec3(1.0), uDark);         // warmes, helles Sonnenlicht
          c = mix(mix(vec3(0.05, 0.06, 0.07), vec3(0.03, 0.03, 0.06), uDark), vec3(1.0, 0.995, 0.97), c);   // weiche Tiefen, klare Lichter
          c = mix(c, c * c * (3.0 - 2.0 * c), 0.18 * (1.0 - uDark));   // etwas mehr Kontrast, wirkt frischer
          vec2 q = vUv - 0.5;
          c *= 1.0 - dot(q, q) * mix(0.16, 0.42, uDark);              // Vignette (Höhlen stärker)
          c += (hash(floor(vUv * uRes)) - 0.5) * 0.028;               // Papierkorn
          gl_FragColor = linearToOutputTexel(vec4(pow(max(c, 0.0), vec3(2.2)), 1.0));
        }`,
      depthTest: false, depthWrite: false,
    });
    this.gradeScene = new THREE.Scene();
    this.gradeCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.gradeMat);
    quad.frustumCulled = false;
    this.gradeScene.add(quad);
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h);
    const pr = this.renderer.getPixelRatio();
    if (this.rt) { this.rt.setSize(Math.round(w * pr), Math.round(h * pr)); this.gradeMat.uniforms.uRes.value.set(w * pr, h * pr); }
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  setMood(kind) {
    const s = this.scene;
    this.mood = kind;
    this.gradeMat?.uniforms.uTint.value.set(1, 1, 1); if (this.gradeMat) this.gradeMat.uniforms.uSat.value = 1;
    if (kind === 'overworld') {
      s.background = new THREE.Color('#bfe2f2');
      s.fog = new THREE.Fog('#e2eedc', 60, 150);
      this.hemi.color.set('#fff8e6'); this.hemi.groundColor.set('#a6b27a'); this.hemi.intensity = 2.05;
      this.sun.color.set('#fff2d4'); this.sun.intensity = 2.5;
      if (this.gradeMat) this.gradeMat.uniforms.uDark.value = 0;
      this.sun.castShadow = this.q !== 'niedrig';
    } else if (kind === 'cave') {
      if (this.gradeMat) this.gradeMat.uniforms.uDark.value = 1;
      s.background = new THREE.Color('#06040a');
      s.fog = new THREE.Fog('#06040a', 26, 60);
      this.hemi.color.set('#9ab8ff'); this.hemi.groundColor.set('#3a2a3a'); this.hemi.intensity = 0.85;
      this.sun.color.set('#a8c8ff'); this.sun.intensity = 0.45;
      this.sun.castShadow = false;
    } else if (kind === 'temple') {
      // versunkener Tempel: tiefes Meeresblau, türkises Licht von oben
      if (this.gradeMat) this.gradeMat.uniforms.uDark.value = 0.6;
      s.background = new THREE.Color('#04202c');
      s.fog = new THREE.Fog('#06303e', 24, 64);
      this.hemi.color.set('#9ff8ff'); this.hemi.groundColor.set('#2a4a48'); this.hemi.intensity = 1.15;
      this.sun.color.set('#bffcff'); this.sun.intensity = 0.7;
      this.sun.castShadow = false;
    } else if (kind === 'ice') {
      // Eisfestung: kalt und hell, bläulicher Nebel
      if (this.gradeMat) this.gradeMat.uniforms.uDark.value = 0.45;
      s.background = new THREE.Color('#0c1a2c');
      s.fog = new THREE.Fog('#1a3048', 26, 70);
      this.hemi.color.set('#e0f0ff'); this.hemi.groundColor.set('#4a6a8a'); this.hemi.intensity = 1.3;
      this.sun.color.set('#d8ecff'); this.sun.intensity = 0.8;
      this.sun.castShadow = false;
    } else if (kind === 'storm') {
      // Außenseite der Frostzitadelle: Dämmerung über den Wolken, dichter Schnee
      if (this.gradeMat) this.gradeMat.uniforms.uDark.value = 0.15;
      s.background = new THREE.Color('#8ea6c8');
      s.fog = new THREE.Fog('#8ea6c8', 34, 92);
      this.hemi.color.set('#eaf2ff'); this.hemi.groundColor.set('#6a80a8'); this.hemi.intensity = 1.5;
      this.sun.color.set('#ffe2c4'); this.sun.intensity = 1.5;
      this.sun.castShadow = false;
    } else if (kind === 'crypt') {
      if (this.gradeMat) this.gradeMat.uniforms.uDark.value = 1;
      s.background = new THREE.Color('#07050c');
      s.fog = new THREE.Fog('#07050c', 26, 60);
      this.hemi.color.set('#b8a8ff'); this.hemi.groundColor.set('#2a2038'); this.hemi.intensity = 0.8;
      this.sun.color.set('#c8b8ff'); this.sun.intensity = 0.4;
      this.sun.castShadow = false;
    }
  }

  // Grafikstufe umschalten: Auflösung, Kantenglättung, Schatten (Gras/Bewohner regelt die Welt)
  setQuality(q) {
    if (!Scene3D.PR[q] || q === this.q) return;
    this.q = q;
    this.renderer.setPixelRatio(Scene3D.PR[q]());
    const old = this.rt;
    this.rt = new THREE.WebGLRenderTarget(4, 4, { samples: Scene3D.MSAA[q], type: THREE.HalfFloatType });
    this.gradeMat.uniforms.tDiffuse.value = this.rt.texture;
    old.dispose();
    const big = q === 'hoch' ? 2048 : 1024;
    if (this.sun.shadow.mapSize.x !== big) { this.sun.shadow.mapSize.set(big, big); if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; } }
    this.sun.castShadow = this.mood === 'overworld' && q !== 'niedrig';
    this.resize();
    if (this.onQuality) this.onQuality(q);
  }

  // Kamera drehen und neigen (rechte Maustaste ziehen); Mittelklick setzt zurück
  rotate(dx, dy) {
    this.yaw -= dx * 0.008;
    this.tilt = Math.max(-0.45, Math.min(0.5, this.tilt + dy * 0.004));
  }
  resetView() { this.yaw = 0; this.tilt = 0; }
  zoom(k) { this.distTarget = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, this.distTarget * k)); }

  update(dt, follow) {
    if (follow) {
      const k = 1 - Math.exp(-dt * 8);
      this.target.x += (follow.x - this.target.x) * k;
      this.target.z += (follow.z - this.target.z) * k;
      this.target.y += (follow.y - this.target.y) * k;
    }
    this.dist += (this.distTarget - this.dist) * (1 - Math.exp(-dt * 10));
    let d = this.dist, yaw = this.yaw, tx = this.target.x, ty = this.target.y, tz = this.target.z;
    let pitch = this.pitch = Math.max(0.32, Math.min(1.38, 0.7 + 0.3 * Math.min(1, Math.max(0, (d - ZOOM_MIN) / (ZOOM_MAX - ZOOM_MIN))) + this.tilt));
    if (this.cine) {   // Kamerafahrt (client/cinema.js): weich zwischen Spielkamera und Regie überblenden
      const c = this.cine(), w = c.w, mix = (a, b) => a + (b - a) * w;
      tx = mix(tx, c.x); ty = mix(ty, c.y); tz = mix(tz, c.z); d = mix(d, c.dist); pitch = mix(pitch, c.pitch);
      yaw += Math.atan2(Math.sin(c.yaw - yaw), Math.cos(c.yaw - yaw)) * w;
    }
    const cx = tx + Math.sin(yaw) * Math.cos(pitch) * d;
    const cz = tz + Math.cos(yaw) * Math.cos(pitch) * d;
    const cy = ty + Math.sin(pitch) * d;
    let sx = 0, sz = 0;
    if (!this.shakeEnabled) this.shake = 0;
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt * 2.5);
      sx = (Math.random() - 0.5) * this.shake * 0.6;
      sz = (Math.random() - 0.5) * this.shake * 0.6;
    }
    this.camera.position.set(cx + sx, cy, cz + sz);
    this.camera.lookAt(tx + sx, ty + 0.8, tz + sz);
    this.sun.position.copy(this.target).add(this.sunOffset);
    this.sun.target.position.copy(this.target);
  }

  // Mausposition -> Bodenpunkt (Höhenfeld iterativ)
  groundAt(mx, my, heightAt, map) {
    const ndc = new THREE.Vector2((mx / window.innerWidth) * 2 - 1, -(my / window.innerHeight) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const o = this.raycaster.ray.origin, d = this.raycaster.ray.direction;
    if(map?.sky || map?.def?.height) {
      // Bei flacher Sicht schneiden steile Brücken den Strahl mehrfach.
      // Die erste sichtbare Oberseite treffen, leere Zellen überspringen.
      const gap=t=>o.y+t*d.y-heightAt(o.x+t*d.x,o.z+t*d.z);
      let prev=gap(0);
      for(let t=.5;t<180;t+=.5) {
        const delta=gap(t);
        if(prev>=0 && delta<0) {
          let lo=t-.5,hi=t;
          for(let i=0;i<9;i++) {
            const mid=(hi+lo)/2;
            if(gap(mid)>0) lo=mid;
            else hi=mid;
          }
          const x=o.x+hi*d.x,z=o.z+hi*d.z;
          if(map.walkable(x,z)) return {x,z};
        }
        prev=delta;
        if(o.y+t*d.y<(map.sky?0:-4)) break;
      }
    }
    let h = this.target.y;
    let x = 0, z = 0;
    for (let k = 0; k < 4; k++) {
      const t = (h - o.y) / d.y;
      x = o.x + d.x * t;
      z = o.z + d.z * t;
      h = heightAt(x, z);
    }
    return { x, z };
  }

  render() {
    const r = this.renderer;
    r.setRenderTarget(this.rt);
    r.render(this.scene, this.camera);
    r.setRenderTarget(null);
    r.render(this.gradeScene, this.gradeCam);
  }
}
// Pixeldichte und Kantenglättung je Grafikstufe
Scene3D.PR = { hoch: () => Math.min(window.devicePixelRatio, 2), mittel: () => Math.min(window.devicePixelRatio, 1.25), niedrig: () => Math.min(window.devicePixelRatio, 1) * 0.85 };
Scene3D.MSAA = { hoch: 4, mittel: 2, niedrig: 0 };
