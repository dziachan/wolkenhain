// Renderer, Kamera (feste Schrägsicht von oben, nur Zoom), Licht.
import * as THREE from 'three';

const ZOOM_MIN = 10, ZOOM_MAX = 46;

export class Scene3D {
  constructor(container) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);
    this.canvas = this.renderer.domElement;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(30, 1, 1, 500);
    this.yaw = 0;            // fest: Blick nach Norden
    this.pitch = 0.92;       // folgt dem Zoom (nah = flacher)
    this.dist = 30;
    this.distTarget = 30;
    this.target = new THREE.Vector3(100, 0, 150);
    this.shake = 0;

    this.hemi = new THREE.HemisphereLight(0xe8f6ff, 0x7a9a5a, 1.9);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff0d8, 2.4);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = -34; sc.right = 34; sc.top = 34; sc.bottom = -34; sc.near = 1; sc.far = 120;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.03;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);
    this.sunOffset = new THREE.Vector3(-22, 40, 16);

    this.raycaster = new THREE.Raycaster();
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  setMood(kind) {
    const s = this.scene;
    if (kind === 'overworld') {
      s.background = new THREE.Color('#9ad8ff');
      s.fog = new THREE.Fog('#bfe8ff', 70, 150);
      this.hemi.color.set('#eaf7ff'); this.hemi.groundColor.set('#86a65e'); this.hemi.intensity = 1.9;
      this.sun.color.set('#fff0d8'); this.sun.intensity = 2.5;
      this.sun.castShadow = true;
    } else if (kind === 'cave') {
      s.background = new THREE.Color('#06040a');
      s.fog = new THREE.Fog('#06040a', 26, 60);
      this.hemi.color.set('#9ab8ff'); this.hemi.groundColor.set('#3a2a3a'); this.hemi.intensity = 0.85;
      this.sun.color.set('#a8c8ff'); this.sun.intensity = 0.45;
      this.sun.castShadow = false;
    } else if (kind === 'crypt') {
      s.background = new THREE.Color('#07050c');
      s.fog = new THREE.Fog('#07050c', 26, 60);
      this.hemi.color.set('#b8a8ff'); this.hemi.groundColor.set('#2a2038'); this.hemi.intensity = 0.8;
      this.sun.color.set('#c8b8ff'); this.sun.intensity = 0.4;
      this.sun.castShadow = false;
    }
  }

  zoom(k) { this.distTarget = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, this.distTarget * k)); }

  update(dt, follow) {
    if (follow) {
      const k = 1 - Math.exp(-dt * 8);
      this.target.x += (follow.x - this.target.x) * k;
      this.target.z += (follow.z - this.target.z) * k;
      this.target.y += (follow.y - this.target.y) * k;
    }
    this.dist += (this.distTarget - this.dist) * (1 - Math.exp(-dt * 10));
    const d = this.dist;
    this.pitch = 0.7 + 0.3 * Math.min(1, Math.max(0, (d - ZOOM_MIN) / (ZOOM_MAX - ZOOM_MIN)));
    const cx = this.target.x + Math.sin(this.yaw) * Math.cos(this.pitch) * d;
    const cz = this.target.z + Math.cos(this.yaw) * Math.cos(this.pitch) * d;
    const cy = this.target.y + Math.sin(this.pitch) * d;
    let sx = 0, sz = 0;
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt * 2.5);
      sx = (Math.random() - 0.5) * this.shake * 0.6;
      sz = (Math.random() - 0.5) * this.shake * 0.6;
    }
    this.camera.position.set(cx + sx, cy, cz + sz);
    this.camera.lookAt(this.target.x + sx, this.target.y + 0.8, this.target.z + sz);
    this.sun.position.copy(this.target).add(this.sunOffset);
    this.sun.target.position.copy(this.target);
  }

  // Mausposition -> Bodenpunkt (Höhenfeld iterativ)
  groundAt(mx, my, heightAt) {
    const ndc = new THREE.Vector2((mx / window.innerWidth) * 2 - 1, -(my / window.innerHeight) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const o = this.raycaster.ray.origin, d = this.raycaster.ray.direction;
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
    this.renderer.render(this.scene, this.camera);
  }
}
