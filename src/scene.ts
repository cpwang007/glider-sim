import * as THREE from 'three';
import type { Lang } from './i18n';
import { t } from './i18n';
import type { Quat } from './sim/math';
import { GYM_HALF_WIDTH, GYM_LENGTH } from './sim/simulate';

export type CamMode = 'chase' | 'side';

/** Chase is the default. A removed "fit" mode, or any other saved value, uses chase. */
export function cameraMode(saved: string | null | undefined): CamMode {
  return saved === 'side' || saved === 'chase' ? saved : 'chase';
}

export interface TrailPoint {
  north: number;
  east: number;
  alt: number;
}

export interface SceneHandle {
  resize: () => void;
  setLanguage: (lang: Lang) => void;
  rebuildGlider: (spec: GliderSpec) => void;
  setPose: (north: number, east: number, alt: number, quat: Quat) => void;
  setTrail: (id: number, color: string, points: TrailPoint[], count: number) => void;
  clearTrails: () => void;
  setCamera: (mode: CamMode) => void;
  snapCamera: () => void;
  setVenue: (ceilingM: number | null) => void;
  /** After landing, the chase camera steps back so the trail does not fill the frame. */
  setChaseWide: (wide: boolean) => void;
  emphasize: (id: number | null) => void;
  highlight: (part: 'wing' | 'tail' | 'fin' | 'nose' | 'wingtail' | null) => void;
  render: () => void;
  dispose: () => void;
}

export interface GliderSpec {
  span: number;
  chord: number;
  cgFraction: number;
  decalage: number;
  tailX: number;
  tailSpan: number;
  tailChord: number;
  dihedral: number;
  tailHeight: number;
  rudder: number;
  wingIncidence?: number;
  stabTilt?: number;
  wingWarp?: number;
}


function nedToThree(north: number, east: number, down: number): THREE.Vector3 {
  return new THREE.Vector3(north, -down, east);
}

function makeLabel(text: string, color: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const g = canvas.getContext('2d');
  if (!g) return new THREE.Sprite();
  g.clearRect(0, 0, canvas.width, canvas.height);
  g.fillStyle = 'rgba(255,253,248,0.92)';
  g.beginPath();
  g.roundRect(8, 16, 240, 64, 16);
  g.fill();
  g.fillStyle = color;
  g.font = '700 40px "Segoe UI", "PingFang SC", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 128, 48);
  const tex = new THREE.CanvasTexture(canvas);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sprite.scale.set(0.85, 0.32, 1);
  return sprite;
}

export function createScene(host: HTMLElement): SceneHandle {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0xb7def4, 1);
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xd4ecf8, 28, 80);

  const camera = new THREE.PerspectiveCamera(48, 1, 0.05, 800);
  camera.position.set(-2.2, 2.2, 3.2);

  scene.add(new THREE.HemisphereLight(0xf4fbff, 0x8fa86a, 1.05));
  const sun = new THREE.DirectionalLight(0xfff4df, 1.15);
  sun.position.set(-8, 14, 6);
  scene.add(sun);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(80, 80),
    new THREE.MeshLambertMaterial({ color: 0xd7e7c4 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.01;
  scene.add(ground);

  const grid = new THREE.GridHelper(60, 60, 0x7d9a68, 0xc5d7b0);
  grid.position.y = 0.001;
  scene.add(grid);

  for (let m = 5; m <= 40; m += 5) {
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.03, 0.7, 8),
      new THREE.MeshLambertMaterial({ color: 0x3f6b4e }),
    );
    pole.position.set(m, 0.35, 0);
    scene.add(pole);
    const label = makeLabel(`${m} m`, '#1c4334');
    label.position.set(m, 0.82, 0.45);
    scene.add(label);
  }

  const stand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.035, 0.55, 10),
    new THREE.MeshLambertMaterial({ color: 0xd86b2f }),
  );
  stand.position.set(0, 0.28, 0);
  scene.add(stand);
  let launchLabel = makeLabel(t('en', 'you'), '#9a3412');
  launchLabel.position.set(-0.15, 0.78, 0.7);
  scene.add(launchLabel);

  const glider = new THREE.Group();
  scene.add(glider);

  const gym = new THREE.Group();
  scene.add(gym);
  const wallMat = new THREE.MeshLambertMaterial({
    color: 0x8eacc4,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ceilMat = new THREE.MeshLambertMaterial({
    color: 0xd7e7f4,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const edgeMat = new THREE.LineBasicMaterial({ color: 0x2f6284 });

  function clearGym() {
    for (const child of [...gym.children]) {
      gym.remove(child);
      const mesh = child as THREE.Mesh;
      mesh.geometry?.dispose();
    }
  }

  let venue: number | null | undefined;
  function setVenue(ceilingM: number | null) {
    if (venue === ceilingM) return;
    venue = ceilingM;
    clearGym();
    if (!ceilingM || ceilingM <= 0) {
      gym.visible = false;
      return;
    }
    gym.visible = true;
    const length = GYM_LENGTH + 2;
    const width = GYM_HALF_WIDTH * 2;
    const midX = (GYM_LENGTH - 2) / 2;
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(length, width), ceilMat);
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(midX, ceilingM, 0);
    gym.add(ceil);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(length, width)), edgeMat);
    edges.rotation.x = Math.PI / 2;
    edges.position.set(midX, ceilingM, 0);
    gym.add(edges);
    const wall = (w: number, h: number, x: number, z: number, rotY: number) => {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallMat);
      mesh.position.set(x, h / 2, z);
      mesh.rotation.y = rotY;
      gym.add(mesh);
    };
    wall(length, ceilingM, midX, GYM_HALF_WIDTH, 0);
    wall(length, ceilingM, midX, -GYM_HALF_WIDTH, 0);
    wall(width, ceilingM, GYM_LENGTH, 0, Math.PI / 2);
    wall(width, ceilingM, -2, 0, Math.PI / 2);
  }

  setVenue(9);

  const trails = new Map<number, { air: THREE.Mesh; ground: THREE.Mesh; source: TrailPoint[]; count: number }>();
  const trailData = new Map<number, TrailPoint[]>();

  let mode: CamMode = 'chase';
  let chaseWide = false;
  let snap = true;
  /** 1 fits the trajectories. Smaller pulls the camera closer. */
  let zoom = 1;
  const look = new THREE.Vector3(0, 1.2, 0);
  const lookTarget = new THREE.Vector3(0, 1.2, 0);
  const desired = new THREE.Vector3();
  const bodyX = new THREE.Vector3();
  const bodyY = new THREE.Vector3();
  const bodyZ = new THREE.Vector3();
  const gliderPos = new THREE.Vector3(0, 1.4, 0);

  let lastWidth = 0, lastHeight = 0;
  function resize() {
    const w = host.clientWidth || 640;
    const h = host.clientHeight || 480;
    if (w === lastWidth && h === lastHeight) return;
    lastWidth = w; lastHeight = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(h, 1);
    camera.updateProjectionMatrix();
  }

  function disposeGlider() {
    glider.traverse(obj => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.geometry.dispose();
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      materials.forEach(mat => mat.dispose());
    });
    glider.clear();
  }
  let highlightedPart: Parameters<SceneHandle['highlight']>[0] = null;
  function rebuildGlider(spec: GliderSpec) {
    disposeGlider();
    const wood = new THREE.MeshLambertMaterial({ color: 0xe3c48a });
    const woodDark = new THREE.MeshLambertMaterial({ color: 0xc49a62 });
    const finMat = new THREE.MeshLambertMaterial({ color: 0xd4533c });
    const tipMat = new THREE.MeshLambertMaterial({ color: 0x2a6fdb });
    const thick = 0.007;
    const wingX = (spec.cgFraction - 0.5) * spec.chord;

    const right = new THREE.Group();
    right.rotation.x = -spec.dihedral;
    const rightWing = new THREE.Mesh(new THREE.BoxGeometry(spec.chord, thick, spec.span / 2), wood);
    rightWing.userData.part = 'wing';
    rightWing.position.set(wingX, 0, spec.span / 4);
    right.add(rightWing);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(spec.chord * 0.35, thick * 1.4, 0.012), tipMat);
    tip.position.set(wingX + spec.chord * 0.15, 0, spec.span / 2 - 0.008);
    right.add(tip);
    right.rotation.z = (spec.wingIncidence ?? spec.decalage) + (spec.wingWarp ?? 0) / 2;

    const left = new THREE.Group();
    left.rotation.x = spec.dihedral;
    const leftWing = new THREE.Mesh(new THREE.BoxGeometry(spec.chord, thick, spec.span / 2), wood);
    leftWing.userData.part = 'wing';
    leftWing.position.set(wingX, 0, -spec.span / 4);
    left.add(leftWing);
    left.rotation.z = (spec.wingIncidence ?? spec.decalage) - (spec.wingWarp ?? 0) / 2;

    const noseX = spec.cgFraction * spec.chord + 0.02;
    const tailEnd = spec.tailX - spec.tailChord * 0.4;
    const fuseLen = noseX - tailEnd;
    const fuse = new THREE.Mesh(new THREE.BoxGeometry(fuseLen, 0.01, 0.012), woodDark);
    fuse.userData.part = 'nose';
    fuse.position.set((noseX + tailEnd) / 2, 0, 0);

    const hStab = new THREE.Mesh(
      new THREE.BoxGeometry(spec.tailChord, thick * 0.8, spec.tailSpan),
      wood,
    );
    hStab.userData.part = 'tail';
    hStab.position.set(spec.tailX, spec.tailHeight, 0);
    hStab.rotation.x = spec.stabTilt ?? 0;
    hStab.rotation.z = (spec.wingIncidence ?? spec.decalage) - spec.decalage;
    const vStab = new THREE.Mesh(new THREE.BoxGeometry(spec.tailChord * 0.85, 0.055, thick), finMat);
    vStab.userData.part = 'fin';
    vStab.position.set(spec.tailX, spec.tailHeight + 0.03, 0);
    vStab.rotation.y = -spec.rudder;

    for (const mesh of [rightWing, leftWing, tip, fuse, hStab, vStab]) {
      mesh.material = (mesh.material as THREE.MeshLambertMaterial).clone();
    }
    wood.dispose();
    woodDark.dispose();
    finMat.dispose();
    tipMat.dispose();
    tip.userData.part = 'tip';
    glider.add(fuse, left, right, hStab, vStab);
    applyHighlight(highlightedPart);
  }

  function setPose(north: number, east: number, alt: number, quat: Quat) {
    const bx = rotate(quat, 1, 0, 0);
    const by = rotate(quat, 0, 1, 0);
    const bz = rotate(quat, 0, 0, 1);
    bodyX.copy(nedToThree(bx.x, bx.y, bx.z));
    bodyY.copy(nedToThree(by.x, by.y, by.z));
    const down = nedToThree(bz.x, bz.y, bz.z);
    bodyZ.copy(down).multiplyScalar(-1);
    gliderPos.copy(nedToThree(north, east, -alt));
    const basis = new THREE.Matrix4().makeBasis(bodyX, bodyZ, bodyY);
    basis.scale(new THREE.Vector3(1.75, 1.75, 1.75));
    glider.matrix.copy(basis);
    glider.matrix.setPosition(gliderPos);
    glider.matrixAutoUpdate = false;
    glider.matrixWorldNeedsUpdate = true;
  }

  function ribbon(points: TrailPoint[], count: number, style: 'air' | 'ground'): THREE.BufferGeometry {
    const n = Math.min(count, points.length);
    const positions = new Float32Array(Math.max(n, 2) * 6);
    const indices: number[] = [];
    for (let i = 0; i < n; i++) {
      const p = points[i]!;
      const prev = points[Math.max(0, i - 1)]!;
      const next = points[Math.min(n - 1, i + 1)]!;
      let dx = next.north - prev.north;
      let dz = next.east - prev.east;
      const len = Math.hypot(dx, dz) || 1;
      dx /= len;
      dz /= len;
      const half = style === 'ground' ? 0.045 : 0;
      const lift = style === 'ground' ? 0.02 : Math.max(p.alt, 0.04);
      const top = style === 'ground' ? lift : lift + 0.09;
      positions[i * 6] = p.north - dz * half;
      positions[i * 6 + 1] = lift;
      positions[i * 6 + 2] = p.east + dx * half;
      positions[i * 6 + 3] = p.north + dz * half;
      positions[i * 6 + 4] = top;
      positions[i * 6 + 5] = p.east - dx * half;
      if (i + 1 < n) {
        const a = i * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setIndex(indices);
    return geom;
  }

  function setTrail(id: number, color: string, points: TrailPoint[], count: number) {
    let pair = trails.get(id);
    if (!pair) {
      const mat = () =>
        new THREE.MeshBasicMaterial({
          color,
          side: THREE.DoubleSide,
          depthWrite: false,
          transparent: true,
          opacity: 0.72,
        });
      const air = new THREE.Mesh(new THREE.BufferGeometry(), mat());
      const ground = new THREE.Mesh(new THREE.BufferGeometry(), mat());
      air.frustumCulled = false;
      ground.frustumCulled = false;
      scene.add(air, ground);
      pair = { air, ground, source: points, count: -1 };
      trails.set(id, pair);
      air.geometry.dispose();
      ground.geometry.dispose();
      air.geometry = ribbon(points, points.length, 'air');
      ground.geometry = ribbon(points, points.length, 'ground');
    }
    const n = Math.max(0, Math.min(count, points.length));
    if (pair.source !== points) {
      pair.air.geometry.dispose();
      pair.ground.geometry.dispose();
      pair.air.geometry = ribbon(points, points.length, 'air');
      pair.ground.geometry = ribbon(points, points.length, 'ground');
      pair.source = points;
      pair.count = -1;
    }
    if (pair.count === n) return;
    pair.count = n;
    pair.air.visible = n >= 2;
    pair.ground.visible = n >= 2;
    const indexCount = Math.max(0, n - 1) * 6;
    pair.air.geometry.setDrawRange(0, indexCount);
    pair.ground.geometry.setDrawRange(0, indexCount);
    trailData.set(id, points.slice(0, n));
  }

  function clearTrails() {
    for (const pair of trails.values()) {
      for (const mesh of [pair.air, pair.ground]) {
        scene.remove(mesh);
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
      }
    }
    trails.clear();
    trailData.clear();
  }

  function trajectoryBounds() {
    let minX = Math.min(0, gliderPos.x);
    let maxX = Math.max(0, gliderPos.x);
    let maxY = Math.max(2.2, gliderPos.y);
    let minZ = Math.min(0, gliderPos.z);
    let maxZ = Math.max(0, gliderPos.z);
    for (const pts of trailData.values()) {
      for (const p of pts) {
        minX = Math.min(minX, p.north);
        maxX = Math.max(maxX, p.north);
        maxY = Math.max(maxY, p.alt);
        minZ = Math.min(minZ, p.east);
        maxZ = Math.max(maxZ, p.east);
      }
    }
    const spanX = Math.max(maxX - minX, 6);
    const spanY = Math.max(maxY, 3);
    const marginX = Math.max(1.5, spanX * 0.1);
    const marginY = Math.max(1.2, spanY * 0.14);
    // Short glides need extra space under the ground so the result card does not cover the landing.
    // Tall climbs only need a few metres of that, or the arc is pushed off the top.
    const extraBelow = spanY < 10 ? Math.max(1.6, spanY * 0.36) : Math.min(4, spanY * 0.16);
    return {
      minX: minX - marginX,
      maxX: maxX + marginX,
      minY: -extraBelow,
      maxY: maxY + marginY,
      minZ,
      maxZ,
    };
  }

  function frameSide() {
    const b = trajectoryBounds();
    const cx = (b.minX + b.maxX) / 2;
    const cy = (b.minY + b.maxY) / 2;
    const cz = (b.minZ + b.maxZ) / 2;
    const halfW = (b.maxX - b.minX) / 2;
    const halfH = (b.maxY - b.minY) / 2;
    const vFov = THREE.MathUtils.degToRad(camera.fov);
    const aspect = Math.max(camera.aspect, 0.5);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
    const distV = halfH / Math.tan(vFov / 2);
    const distH = halfW / Math.tan(hFov / 2);
    const dist = Math.max(distV, distH, 12) * 1.08 * zoom;
    desired.set(cx, cy, Math.max(b.maxZ, cz) + dist);
    lookTarget.set(cx, cy, cz);
  }

  function frameChase() {
    if (chaseWide) {
      const b = trajectoryBounds();
      const cx = (b.minX + b.maxX) / 2;
      const cy = Math.max(1.4, (Math.max(b.minY, 0) + b.maxY) / 2);
      const cz = (b.minZ + b.maxZ) / 2;
      const span = Math.max(b.maxX - b.minX, b.maxZ - b.minZ, b.maxY, 8);
      const dist = Math.max(9, span * 0.72) * zoom;
      desired.set(cx - dist * 0.85, cy + dist * 0.38, cz + dist * 0.42);
      lookTarget.set(cx, Math.max(1, cy * 0.55), cz);
      return;
    }
    const back = bodyX.clone();
    back.y = THREE.MathUtils.clamp(back.y, -0.25, 0.45);
    if (back.lengthSq() < 0.05) back.set(1, 0, 0);
    back.normalize();
    const dist = 2.6 * zoom;
    desired.copy(gliderPos).addScaledVector(back, -dist);
    desired.y = Math.max(gliderPos.y + 1.15 * Math.sqrt(zoom), 1.35);
    lookTarget.copy(gliderPos);
  }

  function frameCamera() {
    if (mode === 'side') frameSide();
    else frameChase();
    if (snap) {
      camera.position.copy(desired);
      look.copy(lookTarget);
      snap = false;
    } else {
      camera.position.lerp(desired, mode === 'side' ? 0.18 : 0.12);
      look.lerp(lookTarget, mode === 'side' ? 0.18 : 0.18);
    }
    camera.up.set(0, 1, 0);
    camera.lookAt(look);
  }

  function setZoom(next: number) {
    zoom = THREE.MathUtils.clamp(next, 0.35, 6);
  }

  const canvas = renderer.domElement;
  canvas.addEventListener(
    'wheel',
    (event) => {
      event.preventDefault();
      setZoom(zoom * Math.exp(event.deltaY * 0.0011));
    },
    { passive: false },
  );

  let pinchDist = 0;
  canvas.addEventListener(
    'touchstart',
    (event) => {
      if (event.touches.length === 2) {
        pinchDist = Math.hypot(
          event.touches[0]!.clientX - event.touches[1]!.clientX,
          event.touches[0]!.clientY - event.touches[1]!.clientY,
        );
      }
    },
    { passive: true },
  );
  canvas.addEventListener(
    'touchmove',
    (event) => {
      if (event.touches.length !== 2 || pinchDist <= 0) return;
      event.preventDefault();
      const dist = Math.hypot(
        event.touches[0]!.clientX - event.touches[1]!.clientX,
        event.touches[0]!.clientY - event.touches[1]!.clientY,
      );
      setZoom(zoom * (pinchDist / dist));
      pinchDist = dist;
    },
    { passive: false },
  );
  canvas.addEventListener('touchend', () => {
    pinchDist = 0;
  });

  function applyHighlight(part: Parameters<SceneHandle['highlight']>[0]) {
      const wood = new THREE.Color(0xe3c48a);
      const woodDark = new THREE.Color(0xc49a62);
      const fin = new THREE.Color(0xd4533c);
      const hot = new THREE.Color(0x2a6fdb);
      glider.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;
        const mat = mesh.material as THREE.MeshLambertMaterial;
        const kind = mesh.userData.part as string | undefined;
        const base = kind === 'tip' ? hot : kind === 'fin' ? fin : kind === 'nose' ? woodDark : wood;
        const on =
          part === 'wingtail' ? kind === 'wing' || kind === 'tail' : !!part && kind === part;
        mat.color.copy(base).lerp(hot, on ? 0.72 : 0);
      });
  }

  function render() {
    frameCamera();
    renderer.render(scene, camera);
  }

  resize();

  return {
    resize,
    setLanguage(lang) {
      scene.remove(launchLabel);
      launchLabel.material.map?.dispose();
      launchLabel.material.dispose();
      launchLabel = makeLabel(t(lang, 'you'), '#9a3412');
      launchLabel.position.set(-0.15, 0.78, 0.7);
      scene.add(launchLabel);
    },
    rebuildGlider,
    setPose,
    setTrail,
    clearTrails,
    setCamera(next) {
      mode = next;
      snap = true;
    },
    snapCamera() {
      snap = true;
    },
    setVenue,
    setChaseWide(wide) {
      chaseWide = wide;
      snap = true;
    },
    highlight(part) {
      if (part === highlightedPart) return;
      highlightedPart = part;
      applyHighlight(part);
    },
    emphasize(id) {
      for (const [key, pair] of trails) {
        const opacity = id === null || key === id ? 0.92 : 0.22;
        for (const mesh of [pair.air, pair.ground]) {
          (mesh.material as THREE.MeshBasicMaterial).opacity = opacity;
        }
      }
    },
    render,
    dispose() {
      clearTrails();
      disposeGlider();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}

function rotate(q: Quat, x: number, y: number, z: number): { x: number; y: number; z: number } {
  const [w, qx, qy, qz] = q;
  const ix = w * x + qy * z - qz * y;
  const iy = w * y + qz * x - qx * z;
  const iz = w * z + qx * y - qy * x;
  const iw = -qx * x - qy * y - qz * z;
  return {
    x: ix * w + iw * -qx + iy * -qz - iz * -qy,
    y: iy * w + iw * -qy + iz * -qx - ix * -qz,
    z: iz * w + iw * -qz + ix * -qy - iy * -qx,
  };
}
