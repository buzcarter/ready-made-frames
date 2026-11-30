import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { FINISH_BY_KEY, DEFAULT_FINISH, paintFinish } from './finishes.js';

// ---------- geometry ----------
const geoCache = new Map(); // url -> Promise<BufferGeometry>
const GEO_CACHE_MAX = 4;

function fetchGeometry(url, onProgress) {
  if (geoCache.has(url)) {
    onProgress?.(1);
    return geoCache.get(url);
  }
  const promise = new Promise((resolve, reject) => {
    const loader = new THREE.FileLoader();
    loader.setResponseType('arraybuffer');
    loader.load(
      url,
      (buf) => {
        try {
          resolve(prepare(new STLLoader().parse(buf)));
        } catch (e) {
          reject(e);
        }
      },
      (e) => e.lengthComputable && onProgress?.(e.loaded / e.total),
      reject,
    );
  });
  promise.catch(() => geoCache.delete(url));
  geoCache.set(url, promise);
  while (geoCache.size > GEO_CACHE_MAX) {
    const [oldUrl, old] = geoCache.entries().next().value;
    geoCache.delete(oldUrl);
    old.then((g) => g.dispose()).catch(() => {});
  }
  return promise;
}

// Turn the model so its thinnest axis (frame depth) faces the camera, centre it,
// then give it UVs whose grain follows each rail and meets at 45° miters.
function prepare(geo) {
  if (geo.index) geo = geo.toNonIndexed();
  geo.computeBoundingBox();
  const s = new THREE.Vector3();
  geo.boundingBox.getSize(s);
  if (s.x <= s.y && s.x <= s.z) geo.rotateY(-Math.PI / 2);
  else if (s.y <= s.x && s.y <= s.z) geo.rotateX(Math.PI / 2);
  geo.center();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  // Many exporters write zero normals; on non-indexed geometry this yields crisp per-face normals.
  geo.computeVertexNormals();
  applyRailUVs(geo);
  return geo;
}

function applyRailUVs(geo) {
  const pos = geo.attributes.position.array;
  const bb = geo.boundingBox;
  const hw = (bb.max.x - bb.min.x) / 2;
  const hh = (bb.max.y - bb.min.y) / 2;
  const tile = Math.max(hw, hh) * 1.25;
  const offsets = [[0.0, 0.0], [0.37, 0.21], [0.71, 0.53], [0.13, 0.83]];
  const uv = new Float32Array((pos.length / 3) * 2);
  for (let t = 0; t < pos.length; t += 9) {
    const ax = pos[t], ay = pos[t + 1], az = pos[t + 2];
    const bx = pos[t + 3], by = pos[t + 4], bz = pos[t + 5];
    const cx = pos[t + 6], cy = pos[t + 7], cz = pos[t + 8];
    const e1x = bx - ax, e1y = by - ay, e1z = bz - az;
    const e2x = cx - ax, e2y = cy - ay, e2z = cz - az;
    const nx = Math.abs(e1y * e2z - e1z * e2y);
    const ny = Math.abs(e1z * e2x - e1x * e2z);
    const nz = Math.abs(e1x * e2y - e1y * e2x);
    const mx = (ax + bx + cx) / 3;
    const my = (ay + by + cy) / 3;
    const side = hw - Math.abs(mx) < hh - Math.abs(my); // left/right rail → grain runs vertically
    const rail = side ? (mx < 0 ? 0 : 1) : my < 0 ? 2 : 3;
    const [ou, ov] = offsets[rail];
    for (let k = 0; k < 3; k++) {
      const x = pos[t + k * 3], y = pos[t + k * 3 + 1], z = pos[t + k * 3 + 2];
      let u, v;
      if (side) {
        if (ny >= nx && ny >= nz) { u = x; v = z; } // end grain
        else { u = y; v = nz >= nx ? x : z; }
      } else {
        if (nx >= ny && nx >= nz) { u = y; v = z; }
        else { u = x; v = nz >= ny ? y : z; }
      }
      const o = (t / 3 + k) * 2;
      uv[o] = u / tile + ou;
      uv[o + 1] = v / tile + ov;
    }
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

// ---------- materials ----------
const matCache = new Map();
function materialFor(key, renderer) {
  if (!matCache.has(key)) {
    const f = FINISH_BY_KEY[key] || FINISH_BY_KEY[DEFAULT_FINISH];
    const tex = new THREE.CanvasTexture(paintFinish(f, 1024, 1024));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    matCache.set(
      key,
      new THREE.MeshPhysicalMaterial({
        map: tex,
        roughness: f.roughness ?? 0.5,
        metalness: f.kind === 'metal' ? 1 : 0,
        clearcoat: f.clearcoat ?? 0,
        clearcoatRoughness: 0.35,
      }),
    );
  }
  return matCache.get(key);
}

// ---------- viewer ----------
export class FrameViewer {
  constructor(container, { onInteract, onMeasure } = {}) {
    this.container = container;
    this.onMeasure = onMeasure;
    this.finish = DEFAULT_FINISH;
    this.quarterTurns = 0;
    this.loadToken = 0;
    this.dirty = true;

    const renderer = (this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }));
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const scene = (this.scene = new THREE.Scene());
    const pmrem = new THREE.PMREMGenerator(renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    pmrem.dispose();
    scene.environment = this.envRT.texture;
    scene.environmentIntensity = 0.55;

    this.camera = new THREE.PerspectiveCamera(28, 1, 0.1, 1000);
    const controls = (this.controls = new OrbitControls(this.camera, renderer.domElement));
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.9;
    controls.addEventListener('start', () => {
      if (controls.autoRotate) {
        controls.autoRotate = false;
        onInteract?.();
      }
    });
    controls.addEventListener('change', () => (this.dirty = true));

    scene.add(new THREE.HemisphereLight(0xfffaf2, 0xcdc4b6, 0.55));
    const key = (this.key = new THREE.DirectionalLight(0xfff1e0, 2.4));
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.bias = -0.0002;
    scene.add(key, key.target);
    this.rim = new THREE.DirectionalLight(0xe2ebff, 0.7);
    scene.add(this.rim);

    this.pivot = new THREE.Group();
    scene.add(this.pivot);

    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: 0.16 }));
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.receiveShadow = true;
    scene.add(this.ground);

    // measurement overlay
    this.measure = { on: false, points: [], group: new THREE.Group() };
    scene.add(this.measure.group);
    this.label = document.createElement('div');
    this.label.className = 'measure-label';
    this.label.hidden = true;
    container.appendChild(this.label);
    this.raycaster = new THREE.Raycaster();
    this._down = null;
    this._onDown = (e) => (this._down = [e.clientX, e.clientY]);
    this._onUp = (e) => this.handleClick(e);
    renderer.domElement.addEventListener('pointerdown', this._onDown);
    renderer.domElement.addEventListener('pointerup', this._onUp);

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(container);
    this.resize();

    this.clock = new THREE.Clock();
    renderer.setAnimationLoop(() => this.tick());
  }

  resize() {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.dirty = true;
  }

  tick() {
    const moved = this.controls.update(this.clock.getDelta());
    const a = this.anim;
    if (a) {
      const t = Math.min(1, (performance.now() - a.start) / a.duration);
      const e = 1 - Math.pow(1 - t, 3);
      this.pivot.rotation.z = a.from + (a.to - a.from) * e;
      if (t === 1) this.anim = null;
      this.dirty = true;
    }
    if (moved || this.dirty) {
      this.render();
      this.dirty = false;
    }
  }

  render() {
    this.renderer.render(this.scene, this.camera);
    this.placeLabel();
  }

  async load(url, onProgress) {
    const token = ++this.loadToken;
    const geo = await fetchGeometry(url, onProgress);
    if (token !== this.loadToken || this.disposed) return null;
    if (this.mesh) this.pivot.remove(this.mesh);
    const mesh = (this.mesh = new THREE.Mesh(geo, materialFor(this.finish, this.renderer)));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.pivot.add(mesh);
    this.anim = null;
    this.pivot.rotation.set(0, 0, (this.quarterTurns * Math.PI) / 2);
    this.clearMeasure();
    this.frameScene(geo);
    return this.stats();
  }

  stats() {
    const geo = this.mesh.geometry;
    const size = new THREE.Vector3();
    geo.boundingBox.getSize(size);
    const turned = Math.abs(this.quarterTurns % 2) === 1;
    return {
      triangles: geo.attributes.position.count / 3,
      width: turned ? size.y : size.x,
      height: turned ? size.x : size.y,
      depth: size.z,
    };
  }

  // Rotate the frame 90° in its own plane: dir = 1 counter-clockwise, -1 clockwise.
  rotate90(dir) {
    this.quarterTurns = (((this.quarterTurns + dir) % 4) + 4) % 4;
    if (!this.mesh) return null;
    const from = this.pivot.rotation.z;
    const to = this.anim ? this.anim.to + (dir * Math.PI) / 2 : from + (dir * Math.PI) / 2;
    this.anim = { from, to, start: performance.now(), duration: 380 };
    this.clearMeasure();
    this.placeGround();
    return this.stats();
  }

  setQuarterTurns(n) {
    this.quarterTurns = ((n % 4) + 4) % 4;
  }

  // Sit the ground under the frame for its final (post-rotation) orientation.
  placeGround() {
    const bb = this.mesh.geometry.boundingBox;
    const turned = Math.abs(this.quarterTurns % 2) === 1;
    const halfH = turned ? (bb.max.x - bb.min.x) / 2 : (bb.max.y - bb.min.y) / 2;
    this.ground.position.y = -halfH - this.radius * 0.002;
    this.dirty = true;
  }

  frameScene(geo) {
    const bb = geo.boundingBox;
    const r = geo.boundingSphere.radius;
    this.radius = r;
    this.placeGround();
    this.ground.scale.set(r * 14, r * 14, 1);

    const key = this.key;
    key.position.set(r * 1.3, r * 2.4, r * 2.6);
    const sc = key.shadow.camera;
    sc.left = sc.bottom = -r * 1.6;
    sc.right = sc.top = r * 1.6;
    sc.near = r * 0.5;
    sc.far = r * 7;
    sc.updateProjectionMatrix();
    key.shadow.normalBias = r * 0.003;
    this.rim.position.set(-r * 2, r, -r * 2);

    const dist = (r / Math.sin(THREE.MathUtils.degToRad(this.camera.fov / 2))) * 1.08;
    this.home = new THREE.Vector3(0.42, 0.14, 1).normalize().multiplyScalar(dist);
    this.camera.near = dist / 200;
    this.camera.far = dist * 20;
    this.camera.updateProjectionMatrix();
    this.controls.minDistance = r * 0.35;
    this.controls.maxDistance = dist * 3;
    this.resetView();
  }

  resetView() {
    if (!this.home) return;
    this.camera.position.copy(this.home);
    this.controls.target.set(0, 0, 0);
    this.controls.update();
    this.dirty = true;
  }

  viewFront() {
    if (!this.home) return;
    this.camera.position.set(0, 0, this.home.length());
    this.controls.target.set(0, 0, 0);
    this.controls.autoRotate = false;
    this.controls.update();
    this.dirty = true;
  }

  flip() {
    this.pivot.rotation.y += Math.PI;
    this.clearMeasure();
    this.dirty = true;
  }

  setFinish(key) {
    this.finish = key;
    if (this.mesh) this.mesh.material = materialFor(key, this.renderer);
    this.dirty = true;
  }

  setAutoRotate(on) {
    this.controls.autoRotate = on;
  }

  setTheme(theme) {
    this.ground.material.opacity = theme === 'dark' ? 0.4 : 0.16;
    this.scene.environmentIntensity = theme === 'dark' ? 0.45 : 0.55;
    this.dirty = true;
  }

  snapshot() {
    this.render();
    return this.renderer.domElement.toDataURL('image/png');
  }

  // ----- measuring -----
  setMeasuring(on) {
    this.measure.on = on;
    this.renderer.domElement.style.cursor = on ? 'crosshair' : '';
    if (on) this.controls.autoRotate = false;
    else this.clearMeasure();
  }

  clearMeasure() {
    const m = this.measure;
    m.points = [];
    for (const c of [...m.group.children]) {
      m.group.remove(c);
      c.geometry.dispose();
      c.material.dispose();
    }
    this.label.hidden = true;
    this.onMeasure?.(null);
    this.dirty = true;
  }

  handleClick(e) {
    if (!this.measure.on || !this.mesh || !this._down) return;
    if (Math.hypot(e.clientX - this._down[0], e.clientY - this._down[1]) > 4) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const hit = this.raycaster.intersectObject(this.mesh, false)[0];
    if (!hit) return;
    const m = this.measure;
    if (m.points.length >= 2) this.clearMeasure();
    m.points.push(hit.point.clone());
    const dot = new THREE.Mesh(
      new THREE.SphereGeometry(this.radius * 0.012, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xc0392b, depthTest: false }),
    );
    dot.renderOrder = 10;
    dot.position.copy(hit.point);
    m.group.add(dot);
    if (m.points.length === 2) {
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(m.points),
        new THREE.LineBasicMaterial({ color: 0xc0392b, depthTest: false }),
      );
      line.renderOrder = 9;
      m.group.add(line);
      const dist = m.points[0].distanceTo(m.points[1]);
      this.label.textContent = formatLength(dist);
      this.label.hidden = false;
      this.onMeasure?.(dist);
    }
    this.dirty = true;
  }

  placeLabel() {
    const m = this.measure;
    if (m.points.length < 2 || this.label.hidden) return;
    const mid = m.points[0].clone().add(m.points[1]).multiplyScalar(0.5).project(this.camera);
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    this.label.style.transform = `translate(${((mid.x + 1) / 2) * w}px, ${((1 - mid.y) / 2) * h}px) translate(-50%, -140%)`;
  }

  dispose() {
    this.disposed = true;
    this.renderer.setAnimationLoop(null);
    this.ro.disconnect();
    this.controls.dispose();
    this.clearMeasure();
    this.renderer.domElement.removeEventListener('pointerdown', this._onDown);
    this.renderer.domElement.removeEventListener('pointerup', this._onUp);
    this.envRT.dispose();
    this.ground.geometry.dispose();
    this.ground.material.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
    this.label.remove();
  }
}

export function formatLength(mm) {
  const inches = mm / 25.4;
  return `${mm.toFixed(1)} mm · ${inches.toFixed(2)}″`;
}
