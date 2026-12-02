import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { Pattern, getGarment, getPattern, layoutFor } from './garments';
import { Part, buildParts, displace, panelPoint, placement } from './mesh';
import { MODEL_URLS, realisticModelFor } from './models';
import { MATERIALS, Settings } from './types';
import { mix } from './draw';

interface Item { part: Part; outer: THREE.Mesh; inner: THREE.Mesh | null; geo: THREE.BufferGeometry; gi: THREE.BufferGeometry | null }

function knitTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#7a7a7a';
  g.fillRect(0, 0, 128, 128);
  g.lineCap = 'round';
  const cw = 16, ch = 16;
  for (let r = 0; r < 8; r++) {
    for (let k = 0; k < 8; k++) {
      const x = k * cw + (r % 2 ? 0 : 0), y = r * ch;
      for (const [x1, y1, x2, y2] of [[x + 2.5, y + 1, x + 8, y + 15], [x + 13.5, y + 1, x + 8, y + 15]]) {
        g.strokeStyle = '#3c3c3c'; g.lineWidth = 6.5;
        g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
        g.strokeStyle = '#b9b9b9'; g.lineWidth = 3.6;
        g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
        g.strokeStyle = '#efefef'; g.lineWidth = 1.4;
        g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
      }
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

function labelTexture(color: string, shape: string) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = color; g.fillRect(0, 0, 256, 128);
  const dark = mix(color, '#000000', 0.55);
  g.strokeStyle = mix(color, '#000000', 0.18); g.lineWidth = 3; g.setLineDash([6, 4]);
  g.strokeRect(8, 8, 240, 112);
  g.setLineDash([]);
  g.fillStyle = dark;
  g.font = 'bold 44px Helvetica, Arial, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(shape === 'Printed tag' ? 'SIZE M' : 'BLANK', 128, 52);
  g.font = '20px Helvetica, Arial, sans-serif';
  g.fillText('100% COTTON', 128, 94);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Scene3D {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(28, 1, 0.05, 20);
  controls: OrbitControls;
  root = new THREE.Group();
  garment = new THREE.Group();
  hanger = new THREE.Group();
  extras = new THREE.Group();
  items: Item[] = [];
  canvas: HTMLCanvasElement;
  pat: Pattern | null = null;
  settings: Settings | null = null;
  key = new THREE.DirectionalLight(0xffffff, 1);
  hemi = new THREE.HemisphereLight(0xffffff, 0x556655, 0.35);
  shadowPlane: THREE.Mesh;
  pmrem: THREE.PMREMGenerator;
  envTex: THREE.Texture;
  knit = knitTexture();
  outTex: THREE.CanvasTexture | null = null;
  inTex: THREE.CanvasTexture | null = null;
  /** realistic models: inside-facing material and its texture (uses UV channel 1 = inside layout) */
  realInner: THREE.MeshPhysicalMaterial | null = null;
  inRealTex: THREE.CanvasTexture | null = null;
  outCanvas: HTMLCanvasElement | null = null;
  inCanvas: HTMLCanvasElement | null = null;
  matOut: THREE.MeshPhysicalMaterial;
  matIn: THREE.MeshStandardMaterial;
  labelMesh: THREE.Mesh | null = null;
  dirty = true;
  raf = 0;
  tween: { t0: number; dur: number; from: THREE.Spherical; to: THREE.Spherical; fromT: THREE.Vector3; toT: THREE.Vector3 } | null = null;
  flat = false;
  wr = -1;
  quality = 'balanced';
  baseRadius = 1.4;
  size = { w: 10, h: 10 };
  layoutSize = { w: 100, h: 100 };
  lastLabelKey = '';
  disposed = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTex = this.pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTex;
    this.scene.add(this.root);
    this.root.scale.setScalar(0.01);
    this.root.add(this.garment, this.hanger, this.extras);
    this.scene.add(this.hemi, this.key, this.key.target);
    this.camera.position.set(0, 0.1, 1.6);
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.09;
    this.controls.minDistance = 0.3;
    this.controls.maxDistance = 4;
    this.controls.autoRotateSpeed = 2.2;
    this.controls.addEventListener('change', () => { this.dirty = true; });
    this.controls.addEventListener('start', () => { this.tween = null; });
    this.matOut = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0, sheen: 0.6, sheenRoughness: 0.6, side: THREE.FrontSide });
    this.matIn = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, side: THREE.BackSide });
    this.matOut.bumpMap = this.knit;
    this.matIn.bumpMap = this.knit;
    this.shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.ShadowMaterial({ opacity: 0.38 }));
    this.shadowPlane.position.z = -0.34;
    this.shadowPlane.receiveShadow = true;
    this.scene.add(this.shadowPlane);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    const sc = this.key.shadow.camera;
    sc.left = -0.9; sc.right = 0.9; sc.top = 1; sc.bottom = -1; sc.near = 0.5; sc.far = 8;
    this.key.shadow.radius = 5;
    this.key.shadow.bias = -0.0004;
    this.loop = this.loop.bind(this);
    this.raf = requestAnimationFrame(this.loop);
  }

  loop() {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    if (this.tween) {
      const k = Math.min(1, (performance.now() - this.tween.t0) / this.tween.dur);
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      const { from, to } = this.tween;
      const sp = new THREE.Spherical(from.radius + (to.radius - from.radius) * e, from.phi + (to.phi - from.phi) * e, from.theta + (to.theta - from.theta) * e);
      this.controls.target.lerpVectors(this.tween.fromT, this.tween.toT, e);
      this.camera.position.setFromSpherical(sp).add(this.controls.target);
      this.camera.lookAt(this.controls.target);
      if (k >= 1) this.tween = null;
      this.dirty = true;
    }
    const moved = this.controls.update();
    if (moved || this.controls.autoRotate) this.dirty = true;
    if (this.dirty) {
      this.dirty = false;
      this.renderer.render(this.scene, this.camera);
    }
  }

  resize(w: number, h: number) {
    if (w < 2 || h < 2) return;
    this.size = { w, h };
    this.applyPixelRatio();
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.dirty = true;
  }
  applyPixelRatio() {
    const dpr = window.devicePixelRatio || 1;
    const pr = this.quality === 'low' ? 1 : this.quality === 'high' ? Math.min(dpr, 2.5) : Math.min(dpr, 1.6);
    this.renderer.setPixelRatio(pr);
  }

  // ------------------------------------------------------------------ garment
  loadToken = 0;
  /** token of the last realistic model that finished loading (thumbnails wait for it) */
  loadedToken = 0;

  setGarment(id: string, mode: 'realistic' | 'pattern' = 'realistic') {
    const pat = getPattern(id);
    this.pat = pat;
    this.clearItems();
    const token = ++this.loadToken;
    const lo = layoutFor(pat, 'outside'), li = layoutFor(pat, 'inside');
    this.layoutSize = { w: lo.w, h: lo.h };
    const g = getGarment(id);
    const key = g.model ?? (mode === 'realistic' ? realisticModelFor(g.kind) : undefined);
    const model = key && MODEL_URLS[key] ? key : undefined;
    if (model) this.loadRealistic(MODEL_URLS[model], pat, lo, token);
    const parts = model ? [] : buildParts(pat, lo, li);
    for (const part of parts) {
      const geo = new THREE.BufferGeometry();
      const pos = new Float32Array(part.base);
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(part.uvOut, 2));
      const col = new Float32Array(part.ao.length * 3);
      for (let i = 0; i < part.ao.length; i++) { col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = part.ao[i]; }
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      geo.setIndex(new THREE.BufferAttribute(part.idx, 1));
      geo.computeVertexNormals();
      const outer = new THREE.Mesh(geo, this.matOut);
      outer.frustumCulled = false;
      outer.castShadow = true;
      this.garment.add(outer);
      let inner: THREE.Mesh | null = null, gi: THREE.BufferGeometry | null = null;
      if (part.uvIn) {
        gi = new THREE.BufferGeometry();
        gi.setAttribute('position', geo.attributes.position);
        gi.setAttribute('normal', geo.attributes.normal);
        gi.setAttribute('color', geo.attributes.color);
        gi.setAttribute('uv', new THREE.BufferAttribute(part.uvIn, 2));
        gi.setIndex(geo.index);
        inner = new THREE.Mesh(gi, this.matIn);
        inner.frustumCulled = false;
        this.garment.add(inner);
      }
      this.items.push({ part, outer, inner, geo, gi });
    }
    if (pat.hood && !model) this.addHood(pat, lo);
    this.buildHanger(pat);
    this.wr = -1;
    this.root.position.y = ((pat.front.H - 9.5) / 2) * 0.01;
    this.frame(pat);
    this.lastLabelKey = '';
    if (this.settings) this.applySettings(this.settings, this.flat, this.quality);
    this.dirty = true;
  }

  /**
   * Realistic GLB garment. Its vertices are scaled to centimetres and given new UVs that point back into the
   * pattern atlas, so the same prints and layers appear on the model (front panel for +z, back panel for -z).
   */
  loadRealistic(url: string, pat: Pattern, lo: ReturnType<typeof layoutFor>, token: number) {
    new GLTFLoader().load(url, (gltf) => {
      if (token !== this.loadToken) return;
      gltf.scene.updateMatrixWorld(true);
      // merge every mesh in the file (shirts often ship as several parts) into world space, in centimetres
      const posParts: number[][] = [], nrmParts: number[][] = [], idxParts: number[][] = [];
      let base = 0;
      const v = new THREE.Vector3();
      gltf.scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        const sp = mesh.geometry.attributes.position as THREE.BufferAttribute;
        const sn = mesh.geometry.attributes.normal as THREE.BufferAttribute | undefined;
        const cnt = sp.count;
        const P = new Array<number>(cnt * 3), N = new Array<number>(cnt * 3);
        for (let i = 0; i < cnt; i++) {
          v.fromBufferAttribute(sp, i).applyMatrix4(mesh.matrixWorld).multiplyScalar(100);
          P[i * 3] = v.x; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z;
          if (sn) {
            v.fromBufferAttribute(sn, i).transformDirection(mesh.matrixWorld);
            N[i * 3] = v.x; N[i * 3 + 1] = v.y; N[i * 3 + 2] = v.z;
          } else { N[i * 3] = 0; N[i * 3 + 1] = 1; N[i * 3 + 2] = 0; }
        }
        posParts.push(P); nrmParts.push(N);
        const ix = mesh.geometry.index ? Array.from(mesh.geometry.index.array) : Array.from({ length: cnt }, (_, i) => i);
        idxParts.push(ix.map((k) => k + base));
        base += cnt;
      });
      if (base === 0) return;
      const n = base;
      const P = new Float32Array(n * 3), NN = new Float32Array(n * 3);
      let o = 0;
      for (const part of posParts) { P.set(part, o); o += part.length; }
      o = 0;
      for (const part of nrmParts) { NN.set(part, o); o += part.length; }
      const idxAll: number[] = [];
      for (const part of idxParts) for (const k of part) idxAll.push(k);
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (let i = 0; i < n; i++) {
        x0 = Math.min(x0, P[i * 3]); x1 = Math.max(x1, P[i * 3]);
        y0 = Math.min(y0, P[i * 3 + 1]); y1 = Math.max(y1, P[i * 3 + 1]);
        z0 = Math.min(z0, P[i * 3 + 2]); z1 = Math.max(z1, P[i * 3 + 2]);
      }
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, top = y1;
      const front = pat.front, back = pat.back;
      const poFront = placement(lo);
      const poIn = placement(layoutFor(pat, 'inside'));
      const pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), uv1 = new Float32Array(n * 2);
      for (let i = 0; i < n; i++) {
        const X = P[i * 3], Y = P[i * 3 + 1], Z = P[i * 3 + 2];
        // centre horizontally, neck at y = 0 (pattern convention: y grows downward through -ly)
        pos[i * 3] = X - cx; pos[i * 3 + 1] = Y - top; pos[i * 3 + 2] = Z - cz;
        const isFront = Z - cz >= 0;
        const P2 = isFront ? front : back;
        const sx = P2.W / Math.max(1e-3, x1 - x0), sy = P2.H / Math.max(1e-3, top - y0);
        const lx = isFront ? P2.W / 2 + (X - cx) * sx : P2.W / 2 - (X - cx) * sx;
        const ly = (top - Y) * sy;
        // clamp to the panel so sleeves / collar sample the fabric edge instead of empty atlas space
        const cl = Math.min(P2.W, Math.max(0, lx)), ct = Math.min(P2.H, Math.max(0, ly));
        const [u, w] = poFront(isFront ? 'front' : 'back', cl, ct);
        uv[i * 2] = u; uv[i * 2 + 1] = w;
        // the same surface seen from inside maps into the inside layout (UV channel 1)
        const [u1, w1] = poIn(isFront ? 'front' : 'back', cl, ct);
        uv1[i * 2] = u1; uv1[i * 2 + 1] = w1;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
      geo.setIndex(idxAll.length > 65535 ? new THREE.Uint32BufferAttribute(idxAll, 1) : new THREE.Uint16BufferAttribute(idxAll, 1));
      geo.setAttribute('normal', new THREE.BufferAttribute(NN, 3));
      // open fronts, hoods and cuffs need both faces; keep the fabric look of the pattern material
      geo.setAttribute('uv1', new THREE.BufferAttribute(uv1, 2));
      // outside faces show the outside print; inside faces (seen through the neck / open front) show the inside print.
      // Together they cover every face once, like a double-sided surface with a print on each side.
      const realMat = this.matOut.clone();
      realMat.side = THREE.FrontSide;
      const outer = new THREE.Mesh(geo, realMat);
      outer.frustumCulled = false;
      outer.castShadow = true;
      this.garment.add(outer);
      if (!this.inRealTex) {
        this.inRealTex = new THREE.CanvasTexture(this.inCanvas ?? document.createElement('canvas'));
        this.inRealTex.colorSpace = THREE.SRGBColorSpace;
        this.inRealTex.anisotropy = 8;
        this.inRealTex.channel = 1;
      }
      const innerMat = this.matOut.clone();
      innerMat.map = this.inRealTex;
      innerMat.side = THREE.BackSide;
      const inner = new THREE.Mesh(geo, innerMat);
      inner.frustumCulled = false;
      this.garment.add(inner);
      this.realInner = innerMat;
      this.inRealTex.needsUpdate = true;
      this.items.push({ part: null as unknown as Part, outer, inner: null, geo, gi: null });
      this.loadedToken = token;
      this.lastLabelKey = '';
      if (this.settings) this.applySettings(this.settings, this.flat, this.quality);
      this.dirty = true;
    }, undefined, (err) => { console.error('Realistic model failed to load', err); });
  }

  addHood(pat: Pattern, lo: ReturnType<typeof layoutFor>) {
    const geo = new THREE.SphereGeometry(1, 36, 22, 0, Math.PI * 2, Math.PI * 0.4, Math.PI * 0.6);
    geo.scale(pat.front.W * 0.23, 15, 8.5);
    geo.translate(0, -8.5, -pat.depth * 0.5 - 3);
    const hp = lo.pieces.find((p) => p.role === 'hoodL');
    const u = hp ? (hp.ox + hp.w / 2 - lo.x) / lo.w : 0.5, v = hp ? 1 - (hp.oy + hp.h / 2 - lo.y) / lo.h : 0.5;
    const n = geo.attributes.position.count;
    const uv = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { uv[i * 2] = u; uv[i * 2 + 1] = v; }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const m = this.matOut.clone();
    m.side = THREE.DoubleSide;
    const mesh = new THREE.Mesh(geo, m);
    mesh.castShadow = true;
    this.garment.add(mesh);
    this.items.push({ part: null as unknown as Part, outer: mesh, inner: null, geo, gi: null });
  }

  clearItems() {
    for (const it of this.items) { it.geo.dispose(); it.gi?.dispose(); }
    this.garment.clear();
    this.items = [];
    this.hanger.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); });
    this.hanger.clear();
    this.extras.clear();
    this.labelMesh = null;
  }

  buildHanger(pat: Pattern) {
    const mat = new THREE.MeshStandardMaterial({ color: 0xf4f4f1, roughness: 0.45, metalness: 0.05 });
    const bottom = pat.bottom;
    let half: number, dropY: number, apex: number;
    if (bottom) {
      const a = pat.front.poly[0].x;
      half = pat.front.W / 2 - a - 2.5; dropY = 1.6; apex = 1.2;
    } else {
      const tip = pat.front.armL.length ? pat.front.armL[0].x : 3;
      const drop = pat.front.armL.length ? pat.front.armL[0].y : 4;
      half = Math.min(21, pat.front.W / 2 - tip - 1.5); dropY = drop + 2; apex = 1.6;
    }
    const arm = (sx: number) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, apex, 0), new THREE.Vector3(sx * half * 0.5, apex - (apex + dropY) * 0.46, 0), new THREE.Vector3(sx * half, -dropY, 0),
      ]);
      return new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.55, 8, false), mat);
    };
    this.hanger.add(arm(-1), arm(1));
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, half * 2, 10), mat);
    bar.rotation.z = Math.PI / 2;
    bar.position.y = -dropY - 0.1;
    this.hanger.add(bar);
    const hook = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, apex - 0.2, 0), new THREE.Vector3(0, apex + 3.4, 0), new THREE.Vector3(0.1, apex + 5.4, 0),
      new THREE.Vector3(1.6, apex + 7.6, 0), new THREE.Vector3(0.1, apex + 9.2, 0), new THREE.Vector3(-1.9, apex + 7.8, 0), new THREE.Vector3(-1.2, apex + 5.8, 0),
    ]);
    this.hanger.add(new THREE.Mesh(new THREE.TubeGeometry(hook, 36, 0.3, 8, false), mat));
    this.hangerMat = mat;
  }
  hangerMat: THREE.MeshStandardMaterial | null = null;

  frame(pat: Pattern) {
    const H = pat.front.H + 13;
    let Wd = pat.front.W + 8;
    if (pat.sleeve) Wd = pat.front.W + 2 * (pat.sleeve.Ls * Math.cos((pat.sleeve.droop * Math.PI) / 180) + 8);
    const fov = (this.camera.fov * Math.PI) / 180;
    const rh = (H * 0.01) / 2 / Math.tan(fov / 2);
    const rw = (Wd * 0.01) / 2 / (Math.tan(fov / 2) * Math.max(0.5, this.camera.aspect));
    this.baseRadius = Math.max(rh, rw) * 1.12;
  }

  // ------------------------------------------------------------------ camera
  currentSpherical() {
    const off = this.camera.position.clone().sub(this.controls.target);
    return new THREE.Spherical().setFromVector3(off);
  }
  presetSpherical(name: 'front' | 'back' | 'side') {
    const theta = name === 'front' ? 0 : name === 'back' ? Math.PI : Math.PI / 2;
    return new THREE.Spherical(this.baseRadius, Math.PI * 0.49, theta);
  }
  goTo(to: THREE.Spherical, target = new THREE.Vector3(0, 0, 0), dur = 650) {
    const from = this.currentSpherical();
    // shortest rotation
    let d = to.theta - from.theta;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    to = new THREE.Spherical(to.radius, to.phi, from.theta + d);
    this.tween = { t0: performance.now(), dur, from, to, fromT: this.controls.target.clone(), toT: target };
  }
  setPreset(name: 'front' | 'back' | 'side') { this.goTo(this.presetSpherical(name)); }
  resetView() { this.goTo(this.presetSpherical('front')); }
  setAzimuth(theta: number) {
    const sp = this.currentSpherical();
    sp.theta = theta;
    this.camera.position.setFromSpherical(sp).add(this.controls.target);
    this.camera.lookAt(this.controls.target);
    this.dirty = true;
  }
  azimuth() { return this.currentSpherical().theta; }
  initCamera() {
    const sp = this.presetSpherical('front');
    this.camera.position.setFromSpherical(sp);
    this.controls.target.set(0, 0, 0);
    this.camera.lookAt(0, 0, 0);
    this.dirty = true;
  }

  // ------------------------------------------------------------------ textures
  setAtlas(out: HTMLCanvasElement, inn: HTMLCanvasElement, s: Settings) {
    const copy = (src: HTMLCanvasElement, dst: HTMLCanvasElement | null, kind: 'out' | 'in') => {
      let d = dst;
      let recreate = false;
      if (!d || d.width !== src.width || d.height !== src.height) {
        d = document.createElement('canvas');
        d.width = src.width; d.height = src.height;
        recreate = true;
      }
      const g = d.getContext('2d')!;
      g.clearRect(0, 0, d.width, d.height);
      g.filter = `brightness(${s.brightness}) contrast(${s.contrast})`;
      g.drawImage(src, 0, 0);
      g.filter = 'none';
      if (recreate) {
        const t = new THREE.CanvasTexture(d);
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 8;
        t.generateMipmaps = true;
        t.minFilter = THREE.LinearMipmapLinearFilter;
        if (kind === 'out') { this.outTex?.dispose(); this.outTex = t; this.matOut.map = t; }
        else { this.inTex?.dispose(); this.inTex = t; this.matIn.map = t; }
        this.matOut.needsUpdate = true; this.matIn.needsUpdate = true;
        for (const it of this.items) if (it.outer.material !== this.matOut) { (it.outer.material as THREE.MeshPhysicalMaterial).map = this.outTex; (it.outer.material as THREE.Material).needsUpdate = true; }
      } else (kind === 'out' ? this.outTex : this.inTex)!.needsUpdate = true;
      return d;
    };
    this.outCanvas = copy(out, this.outCanvas, 'out');
    this.inCanvas = copy(inn, this.inCanvas, 'in');
    // always re-point every material at the current textures and flag them, so edits to
    // existing layers (text, colour, position) reach realistic models whose materials are clones
    this.matOut.map = this.outTex; this.matIn.map = this.inTex;
    for (const it of this.items) {
      const m = it.outer.material as THREE.MeshPhysicalMaterial;
      if (m !== this.matOut && m !== this.matIn) { m.map = this.outTex; m.needsUpdate = true; }
    }
    if (this.outTex) this.outTex.needsUpdate = true;
    if (this.inTex) this.inTex.needsUpdate = true;
    if (this.inRealTex) { this.inRealTex.image = this.inCanvas; this.inRealTex.needsUpdate = true; }
    if (this.realInner) { this.realInner.map = this.inRealTex; this.realInner.needsUpdate = true; }
    this.matOut.needsUpdate = true; this.matIn.needsUpdate = true;
    this.dirty = true;
  }

  // ------------------------------------------------------------------ settings
  applySettings(s: Settings, flat: boolean, quality: string) {
    this.settings = s;
    const qChanged = quality !== this.quality;
    this.quality = quality;
    if (qChanged) { this.applyPixelRatio(); this.renderer.setSize(this.size.w, this.size.h, false); }
    const mat = MATERIALS[s.material] || MATERIALS.Cotton;
    const fab = new THREE.Color(s.fabricColor);
    for (const m of [this.matOut, this.matIn] as THREE.MeshStandardMaterial[]) {
      m.roughness = mat.rough;
      m.bumpScale = (s.texture * 2.4 + 0.05) * mat.bump * 0.9;
      m.vertexColors = s.ao;
      m.needsUpdate = true;
    }
    this.matOut.sheen = mat.sheen * 0.55;
    this.matOut.sheenColor = fab.clone().lerp(new THREE.Color(1, 1, 1), 0.2);
    const rx = (this.layoutSize.w * s.knit * mat.knit) / 6, ry = (this.layoutSize.h * s.knit * mat.knit) / 6;
    this.knit.repeat.set(rx, ry);
    this.knit.needsUpdate = true;
    // lights
    this.scene.environment = s.hdri ? this.envTex : null;
    this.scene.environmentIntensity = s.hdriIntensity * 0.5;
    this.scene.environmentRotation.set(0, (s.hdriRotation * Math.PI) / 180, 0);
    this.hemi.intensity = s.hdri ? 0.18 : 0.9;
    this.key.visible = s.keyOn;
    this.key.intensity = s.keyIntensity * 1.1;
    this.key.color.set(s.keyColor);
    const az = (s.keyAzimuth * Math.PI) / 180, el = (s.keyElevation * Math.PI) / 180;
    this.key.position.set(Math.sin(az) * Math.cos(el) * 3, Math.sin(el) * 3, Math.cos(az) * Math.cos(el) * 3);
    this.key.shadow.radius = 1 + s.keySoft * 9;
    const shadows = s.backdropShadow && quality !== 'low' && s.keyOn;
    this.key.castShadow = shadows;
    this.shadowPlane.visible = shadows;
    this.renderer.shadowMap.enabled = shadows;
    this.renderer.shadowMap.needsUpdate = true;
    // hanger
    const showHanger = s.hanger && !flat;
    this.hanger.visible = showHanger;
    this.hangerMat?.color.set(s.hangerColor);
    this.controls.autoRotate = s.autoRotate;
    // geometry deformation
    const w = s.wrinklesOn ? s.wrinkles : 0;
    if (w !== this.wr || flat !== this.flat) {
      this.wr = w; this.flat = flat;
      this.deform();
    }
    this.updateLabel(s);
    this.dirty = true;
  }

  deform() {
    for (const it of this.items) {
      if (!it.part) continue;
      const pos = it.geo.attributes.position as THREE.BufferAttribute;
      displace(it.part, this.wr, this.flat, pos.array as Float32Array);
      pos.needsUpdate = true;
      it.geo.computeVertexNormals();
      (it.geo.attributes.normal as THREE.BufferAttribute).needsUpdate = true;
    }
    this.dirty = true;
  }

  updateLabel(s: Settings) {
    const pat = this.pat;
    if (!pat) return;
    const key = [s.neckLabel, s.labelShape, s.labelColor, pat.garment.id, this.flat].join('|');
    if (key === this.lastLabelKey) return;
    this.lastLabelKey = key;
    if (this.labelMesh) {
      this.extras.remove(this.labelMesh);
      this.labelMesh.geometry.dispose();
      (this.labelMesh.material as THREE.MeshStandardMaterial).map?.dispose();
      this.labelMesh = null;
    }
    if (!s.neckLabel) return;
    const sizes: Record<string, [number, number]> = { 'Small woven': [3.6, 1.8], 'Large woven': [6.4, 3.2], 'Printed tag': [8, 4.6], 'Satin loop': [2.4, 6] };
    const [w, h] = sizes[s.labelShape] || sizes['Small woven'];
    const lw = pat.bottom ? 0 : 1;
    void lw;
    const nd = pat.back.neck.length ? Math.max(...pat.back.neck.map((p) => p.y)) : 2;
    const p = panelPoint(pat, true, pat.back.W / 2, nd + 1.2 + h / 2);
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshStandardMaterial({ map: labelTexture(s.labelColor, s.labelShape), roughness: 0.8, side: THREE.DoubleSide }),
    );
    mesh.position.set(0, p.y, p.z + 0.45 * (this.flat ? 0.2 : 1));
    this.extras.add(mesh);
    this.labelMesh = mesh;
  }

  // ------------------------------------------------------------------ outputs
  renderSize(w: number, h: number): HTMLCanvasElement {
    const prev = { ...this.size };
    const pr = this.renderer.getPixelRatio();
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.render(this.scene, this.camera);
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    c.getContext('2d')!.drawImage(this.canvas, 0, 0);
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(prev.w, prev.h, false);
    this.camera.aspect = prev.w / prev.h;
    this.camera.updateProjectionMatrix();
    this.dirty = true;
    return c;
  }
  renderFrameTo(target: CanvasRenderingContext2D, w: number, h: number) {
    this.renderer.render(this.scene, this.camera);
    target.drawImage(this.canvas, 0, 0, w, h);
  }

  async exportGLB(): Promise<Blob> {
    const g = new THREE.Group();
    g.scale.setScalar(0.01);
    const mat = new THREE.MeshStandardMaterial({ map: this.outTex, roughness: 0.9, side: THREE.DoubleSide, vertexColors: false });
    for (const it of this.items) {
      const geo = it.geo.clone();
      geo.deleteAttribute('color');
      g.add(new THREE.Mesh(geo, mat));
    }
    const ex = new GLTFExporter();
    const res = await ex.parseAsync(g, { binary: true });
    return new Blob([res as ArrayBuffer], { type: 'model/gltf-binary' });
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.controls.dispose();
    this.clearItems();
    this.outTex?.dispose(); this.inTex?.dispose(); this.knit.dispose(); this.envTex.dispose(); this.pmrem.dispose();
    this.renderer.dispose();
  }
}
