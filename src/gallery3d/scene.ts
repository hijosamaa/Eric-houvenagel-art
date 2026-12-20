import * as THREE from 'three';
import {
  ARCH_SPRING_Y,
  DOOR_WIDTH,
  ROOM_WIDTH,
  WALL_HEIGHT,
  WALL_THICKNESS,
  type GalleryLayout,
  type PlacedWork,
} from './layout';
import { getBestTextureUrl } from '../lib/data';

export interface PaintingMeshRef {
  placed: PlacedWork;
  mesh: THREE.Mesh;
}

export interface GallerySceneHandle {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  paintingMeshes: PaintingMeshRef[];
  floorMeshes: THREE.Mesh[];
  floorMarker: THREE.Mesh;
  dispose: () => void;
}

/** Organic Mediterranean lime-plaster texture in warm alabaster/sand tones */
function makeLimePlasterTexture(repeatX = 2.5, repeatY = 1.5): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#EFE8DC';
  ctx.fillRect(0, 0, size, size);

  let seed = 7919;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 64; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 70 + rand() * 140;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, rad);
    const warm = rand() > 0.45;
    grad.addColorStop(0, warm ? 'rgba(222, 211, 194, 0.14)' : 'rgba(250, 245, 237, 0.16)');
    grad.addColorStop(1, 'rgba(239, 232, 220, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }

  for (let i = 0; i < 3800; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const a = 0.01 + rand() * 0.016;
    ctx.fillStyle = rand() > 0.5 ? `rgba(176,162,142,${a})` : `rgba(255,255,255,${a})`;
    ctx.fillRect(x, y, 1.5, 1.5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.MirroredRepeatWrapping;
  tex.wrapT = THREE.MirroredRepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

/** Vertical ambient occlusion gradient anchoring walls to the floor and ceiling */
function makeWallAOTexture(fromBottom = true): THREE.CanvasTexture {
  const w = 16;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const grad = fromBottom
    ? ctx.createLinearGradient(0, h, 0, 0)
    : ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(72, 60, 44, 0.24)');
  grad.addColorStop(0.42, 'rgba(72, 60, 44, 0.08)');
  grad.addColorStop(1, 'rgba(72, 60, 44, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/** Pale honed travertine limestone floor slabs with gentle warm veining and crisp soft joints */
function makeTravertineTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#DDD1BC';
  ctx.fillRect(0, 0, size, size);

  let seed = 2026;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const rows = 4;
  const cols = 2;
  const tw = size / cols;
  const th = size / rows;

  for (let r = 0; r < rows; r++) {
    const stagger = r % 2 === 1 ? tw / 2 : 0;
    for (let c = -1; c <= cols; c++) {
      const tx = c * tw + stagger;
      const ty = r * th;
      const tone = Math.round((rand() - 0.5) * 16);
      ctx.fillStyle = `rgb(${221 + tone}, ${209 + tone}, ${188 + tone})`;
      ctx.fillRect(tx, ty, tw, th);

      for (let v = 0; v < 14; v++) {
        const vy = ty + rand() * th;
        ctx.strokeStyle = `rgba(154, 136, 112, ${0.07 + rand() * 0.1})`;
        ctx.lineWidth = 1 + rand() * 2.4;
        ctx.beginPath();
        ctx.moveTo(tx, vy);
        ctx.bezierCurveTo(
          tx + tw * 0.35,
          vy + (rand() - 0.5) * 6,
          tx + tw * 0.65,
          vy + (rand() - 0.5) * 6,
          tx + tw,
          vy + (rand() - 0.5) * 4,
        );
        ctx.stroke();
      }

      ctx.strokeStyle = 'rgba(136, 120, 98, 0.36)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(tx, ty, tw, th);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

/** Subtle solid oak wood grain for sculptural museum benches */
function makeOakWoodTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#BA9A72';
  ctx.fillRect(0, 0, w, h);

  let seed = 909;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 65; i++) {
    const x = rand() * w;
    ctx.strokeStyle =
      rand() > 0.35
        ? `rgba(128, 96, 62, ${0.08 + rand() * 0.14})`
        : `rgba(218, 192, 156, ${0.08 + rand() * 0.12})`;
    ctx.lineWidth = 1 + rand() * 2.2;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(
      x + (rand() - 0.5) * 10,
      h * 0.35,
      x + (rand() - 0.5) * 10,
      h * 0.7,
      x,
      h,
    );
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.2, 2.2);
  return tex;
}

/** Soft blurred rectangular shadow placed behind frames and beneath benches */
function makeSoftShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  ctx.save();
  ctx.filter = 'blur(18px)';
  ctx.fillStyle = 'rgba(42, 34, 24, 0.44)';
  ctx.fillRect(42, 42, size - 84, size - 84);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/** Gentle warm gallery wall wash gradient without clipping plaster to pure white */
function makeLightWashTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  const grad = ctx.createRadialGradient(w * 0.5, h * 0.16, 12, w * 0.5, h * 0.45, w * 0.52);
  grad.addColorStop(0, 'rgba(255, 240, 206, 0.18)');
  grad.addColorStop(0.55, 'rgba(255, 238, 200, 0.07)');
  grad.addColorStop(1, 'rgba(255, 238, 200, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/** Soft golden afternoon sunlight patch projected diagonally across travertine floor */
function makeSunPatchTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  ctx.save();
  ctx.filter = 'blur(32px)';
  ctx.fillStyle = 'rgba(255, 232, 184, 0.42)';
  ctx.beginPath();
  ctx.moveTo(90, 60);
  ctx.lineTo(390, 120);
  ctx.lineTo(440, 440);
  ctx.lineTo(140, 390);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function makeWallLabelTexture(placed: PlacedWork): THREE.CanvasTexture {
  const cw = 512;
  const ch = 220;
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#FCFBF8';
  ctx.fillRect(0, 0, cw, ch);

  ctx.strokeStyle = '#DDD3C3';
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, cw - 8, ch - 8);

  ctx.fillStyle = '#171A1E';
  ctx.font = '600 36px Georgia, serif';
  ctx.textBaseline = 'top';
  const title =
    placed.work.title.length > 24 ? `${placed.work.title.slice(0, 23)}…` : placed.work.title;
  ctx.fillText(title, 28, 30);

  ctx.fillStyle = '#3B352E';
  ctx.font = '500 24px system-ui, sans-serif';
  ctx.fillText(placed.work.medium, 28, 92);

  const dims = [
    placed.work.year > 0 ? String(placed.work.year) : '',
    placed.work.dimensions,
  ]
    .filter(Boolean)
    .join('  ·  ');
  if (dims) {
    ctx.fillStyle = '#214259';
    ctx.font = '600 23px monospace';
    ctx.fillText(dims, 28, 144);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeRoomSignTexture(title: string, subtitle: string): THREE.CanvasTexture {
  const cw = 768;
  const ch = 160;
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, cw, ch);
  ctx.fillStyle = '#2B4E66';
  ctx.font = '500 22px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(subtitle.toUpperCase(), cw / 2, 46);

  ctx.fillStyle = '#1E1B18';
  ctx.font = '500 50px Georgia, serif';
  ctx.fillText(title, cw / 2, 114);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function buildArchPartitionGeometry(): THREE.ExtrudeGeometry {
  const totalW = ROOM_WIDTH + WALL_THICKNESS * 2;
  const halfOuter = totalW / 2;
  const r = DOOR_WIDTH / 2;

  const shape = new THREE.Shape();
  shape.moveTo(-halfOuter, 0);
  shape.lineTo(halfOuter, 0);
  shape.lineTo(halfOuter, WALL_HEIGHT);
  shape.lineTo(-halfOuter, WALL_HEIGHT);
  shape.closePath();

  const hole = new THREE.Path();
  hole.moveTo(-r, 0);
  hole.lineTo(r, 0);
  hole.lineTo(r, ARCH_SPRING_Y);
  hole.absarc(0, ARCH_SPRING_Y, r, 0, Math.PI, false);
  hole.lineTo(-r, 0);
  shape.holes.push(hole);

  return new THREE.ExtrudeGeometry(shape, {
    depth: WALL_THICKNESS,
    bevelEnabled: false,
    curveSegments: 32,
  });
}

export function createGalleryScene(
  canvas: HTMLCanvasElement,
  layout: GalleryLayout,
  onTextureProgress?: (loaded: number, total: number) => void,
): GallerySceneHandle {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(
    canvas.clientWidth || window.innerWidth,
    canvas.clientHeight || window.innerHeight,
    false,
  );
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#EFE7DA');
  scene.fog = new THREE.Fog('#EFE7DA', 22, 56);

  const camera = new THREE.PerspectiveCamera(
    50,
    (canvas.clientWidth || window.innerWidth) /
      Math.max(1, canvas.clientHeight || window.innerHeight),
    0.1,
    85,
  );
  camera.rotation.order = 'YXZ';

  // Warm Mediterranean natural lighting
  const hemi = new THREE.HemisphereLight('#FFFBF0', '#C4B69E', 1.32);
  hemi.position.set(0, WALL_HEIGHT + 2, -layout.totalLength / 2);
  scene.add(hemi);

  const ambient = new THREE.AmbientLight('#FFFDF8', 0.24);
  scene.add(ambient);

  const sunKey = new THREE.DirectionalLight('#FFEAC4', 1.0);
  sunKey.position.set(6, 9, 5);
  scene.add(sunKey);

  // Shared procedural textures
  const floorTex = makeTravertineTexture();
  floorTex.repeat.set(ROOM_WIDTH / 2.6, Math.max(4, layout.totalLength / 2.6));
  const wallTex = makeLimePlasterTexture(2.2, 1.4);
  const archWallTex = makeLimePlasterTexture(0.18, 0.18);
  const oakBenchTex = makeOakWoodTexture();
  const softShadowTex = makeSoftShadowTexture();
  const lightWashTex = makeLightWashTexture();
  const sunPatchTex = makeSunPatchTexture();
  const aoBottomTex = makeWallAOTexture(true);
  const aoTopTex = makeWallAOTexture(false);

  // Materials
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    roughness: 0.72,
    metalness: 0.02,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    map: wallTex,
    color: '#FBF7F0',
    roughness: 0.94,
    metalness: 0.0,
  });
  const archWallMat = new THREE.MeshStandardMaterial({
    map: archWallTex,
    color: '#F6F0E6',
    roughness: 0.95,
    metalness: 0.0,
  });
  const ceilingMat = new THREE.MeshStandardMaterial({
    color: '#F8F3EA',
    roughness: 0.96,
    metalness: 0.0,
  });
  const mullionMat = new THREE.MeshStandardMaterial({
    color: '#DFD6C7',
    roughness: 0.82,
    metalness: 0.0,
  });
  const trackMat = new THREE.MeshStandardMaterial({
    color: '#CFC6B7',
    roughness: 0.45,
    metalness: 0.28,
  });
  const spotHeadMat = new THREE.MeshStandardMaterial({
    color: '#E6DFD3',
    roughness: 0.4,
    metalness: 0.22,
  });
  const baseboardMat = new THREE.MeshStandardMaterial({
    color: '#D6CBB8',
    roughness: 0.85,
    metalness: 0.0,
  });
  const oakFrameMat = new THREE.MeshStandardMaterial({
    color: '#B59670',
    roughness: 0.56,
    metalness: 0.03,
  });
  const shadowGapMat = new THREE.MeshStandardMaterial({
    color: '#3A3229',
    roughness: 0.9,
    metalness: 0.0,
  });
  const matBoardMat = new THREE.MeshStandardMaterial({
    color: '#FDFBF6',
    roughness: 0.94,
    metalness: 0.0,
  });
  const benchOakMat = new THREE.MeshStandardMaterial({
    map: oakBenchTex,
    color: '#CEB492',
    roughness: 0.62,
    metalness: 0.02,
  });
  const shadowMat = new THREE.MeshBasicMaterial({
    map: softShadowTex,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  });
  const benchShadowMat = new THREE.MeshBasicMaterial({
    map: softShadowTex,
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
  });
  const aoBottomMat = new THREE.MeshBasicMaterial({
    map: aoBottomTex,
    transparent: true,
    depthWrite: false,
  });
  const aoTopMat = new THREE.MeshBasicMaterial({
    map: aoTopTex,
    transparent: true,
    depthWrite: false,
  });
  const lightWashMat = new THREE.MeshBasicMaterial({
    map: lightWashTex,
    transparent: true,
    blending: THREE.AdditiveBlending,
    opacity: 0.62,
    depthWrite: false,
  });
  const sunPatchMat = new THREE.MeshBasicMaterial({
    map: sunPatchTex,
    transparent: true,
    blending: THREE.AdditiveBlending,
    opacity: 0.24,
    depthWrite: false,
  });

  const archGeo = buildArchPartitionGeometry();
  const trackRailX = ROOM_WIDTH / 2 - 1.35;

  const disposables: { dispose: () => void }[] = [
    floorTex,
    wallTex,
    archWallTex,
    oakBenchTex,
    softShadowTex,
    lightWashTex,
    sunPatchTex,
    aoBottomTex,
    aoTopTex,
    floorMat,
    wallMat,
    archWallMat,
    ceilingMat,
    mullionMat,
    trackMat,
    spotHeadMat,
    baseboardMat,
    oakFrameMat,
    shadowGapMat,
    matBoardMat,
    benchOakMat,
    shadowMat,
    benchShadowMat,
    aoBottomMat,
    aoTopMat,
    lightWashMat,
    sunPatchMat,
    archGeo,
  ];

  const halfW = ROOM_WIDTH / 2;
  const floorMeshes: THREE.Mesh[] = [];

  // Subtle floor ring marker for click-to-walk in free exploration mode
  const markerGeo = new THREE.RingGeometry(0.18, 0.24, 32);
  const markerMat = new THREE.MeshBasicMaterial({
    color: '#2B4E66',
    transparent: true,
    opacity: 0.6,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const floorMarker = new THREE.Mesh(markerGeo, markerMat);
  floorMarker.rotation.x = -Math.PI / 2;
  floorMarker.position.y = 0.015;
  floorMarker.visible = false;
  scene.add(floorMarker);
  disposables.push(markerGeo, markerMat);

  // Build sunlit rooms
  layout.rooms.forEach((room) => {
    const { zStart, zEnd, length, centerZ } = room;

    // Travertine floor
    const floorGeo = new THREE.PlaneGeometry(ROOM_WIDTH, length + WALL_THICKNESS);
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, centerZ - WALL_THICKNESS / 2);
    scene.add(floor);
    floorMeshes.push(floor);
    disposables.push(floorGeo);

    // Diagonal afternoon sun patches grazing the limestone floor
    const patchGeo = new THREE.PlaneGeometry(4.6, 5.2);
    const patch = new THREE.Mesh(patchGeo, sunPatchMat);
    patch.rotation.x = -Math.PI / 2;
    patch.rotation.z = room.index % 2 === 0 ? -0.32 : 0.28;
    patch.position.set(room.index % 2 === 0 ? 0.65 : -0.65, 0.004, centerZ + 0.4);
    scene.add(patch);
    disposables.push(patchGeo);

    // Warm ceiling
    const ceilGeo = new THREE.PlaneGeometry(ROOM_WIDTH, length + WALL_THICKNESS);
    const ceil = new THREE.Mesh(ceilGeo, ceilingMat);
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(0, WALL_HEIGHT, centerZ - WALL_THICKNESS / 2);
    scene.add(ceil);
    disposables.push(ceilGeo);

    // Architectural recessed skylight with slim cross mullions
    const skyW = 2.4;
    const skyL = Math.max(3.6, length - 3.2);
    const skyGeo = new THREE.PlaneGeometry(skyW, skyL);
    const skyMat = new THREE.MeshBasicMaterial({ color: '#FFFBF2' });
    const sky = new THREE.Mesh(skyGeo, skyMat);
    sky.rotation.x = Math.PI / 2;
    sky.position.set(0, WALL_HEIGHT - 0.02, centerZ);
    scene.add(sky);
    disposables.push(skyGeo, skyMat);

    // Skylight perimeter trim
    const trimLongGeo = new THREE.BoxGeometry(0.08, 0.06, skyL + 0.16);
    const trimShortGeo = new THREE.BoxGeometry(skyW + 0.16, 0.06, 0.08);
    const tl = new THREE.Mesh(trimLongGeo, mullionMat);
    tl.position.set(-skyW / 2 - 0.04, WALL_HEIGHT - 0.03, centerZ);
    const tr = new THREE.Mesh(trimLongGeo, mullionMat);
    tr.position.set(skyW / 2 + 0.04, WALL_HEIGHT - 0.03, centerZ);
    const ts1 = new THREE.Mesh(trimShortGeo, mullionMat);
    ts1.position.set(0, WALL_HEIGHT - 0.03, centerZ - skyL / 2 - 0.04);
    const ts2 = new THREE.Mesh(trimShortGeo, mullionMat);
    ts2.position.set(0, WALL_HEIGHT - 0.03, centerZ + skyL / 2 + 0.04);
    scene.add(tl, tr, ts1, ts2);
    disposables.push(trimLongGeo, trimShortGeo);

    // Cross mullions giving skylight architectural rhythm
    const mullionCount = Math.max(2, Math.floor(skyL / 2.2));
    const mullionGeo = new THREE.BoxGeometry(skyW, 0.045, 0.05);
    for (let m = 1; m < mullionCount; m++) {
      const mz = centerZ - skyL / 2 + (skyL * m) / mullionCount;
      const mul = new THREE.Mesh(mullionGeo, mullionMat);
      mul.position.set(0, WALL_HEIGHT - 0.035, mz);
      scene.add(mul);
    }
    disposables.push(mullionGeo);

    // Discreet museum lighting track rails running along both walls
    const railGeo = new THREE.BoxGeometry(0.035, 0.035, length - 0.8);
    const leftRail = new THREE.Mesh(railGeo, trackMat);
    leftRail.position.set(-trackRailX, WALL_HEIGHT - 0.06, centerZ);
    const rightRail = new THREE.Mesh(railGeo, trackMat);
    rightRail.position.set(trackRailX, WALL_HEIGHT - 0.06, centerZ);
    scene.add(leftRail, rightRail);
    disposables.push(railGeo);

    // Soft warm overhead point light
    const roomLight = new THREE.PointLight('#FFF6E5', 16, length * 2.1, 1.32);
    roomLight.position.set(0, WALL_HEIGHT - 0.65, centerZ);
    scene.add(roomLight);

    // Thick lime-plaster side walls
    const sideGeo = new THREE.BoxGeometry(WALL_THICKNESS, WALL_HEIGHT, length + WALL_THICKNESS);
    const leftWall = new THREE.Mesh(sideGeo, wallMat);
    leftWall.position.set(
      -halfW - WALL_THICKNESS / 2,
      WALL_HEIGHT / 2,
      centerZ - WALL_THICKNESS / 2,
    );
    scene.add(leftWall);

    const rightWall = new THREE.Mesh(sideGeo, wallMat);
    rightWall.position.set(
      halfW + WALL_THICKNESS / 2,
      WALL_HEIGHT / 2,
      centerZ - WALL_THICKNESS / 2,
    );
    scene.add(rightWall);
    disposables.push(sideGeo);

    // Subtle vertical ambient occlusion strips at base and ceiling line (grounds the architecture)
    const aoBottomGeo = new THREE.PlaneGeometry(length, 0.34);
    const aoTopGeo = new THREE.PlaneGeometry(length, 0.28);

    const lbAo = new THREE.Mesh(aoBottomGeo, aoBottomMat);
    lbAo.rotation.y = Math.PI / 2;
    lbAo.position.set(-halfW + 0.008, 0.26, centerZ);
    const rbAo = new THREE.Mesh(aoBottomGeo, aoBottomMat);
    rbAo.rotation.y = -Math.PI / 2;
    rbAo.position.set(halfW - 0.008, 0.26, centerZ);

    const ltAo = new THREE.Mesh(aoTopGeo, aoTopMat);
    ltAo.rotation.y = Math.PI / 2;
    ltAo.position.set(-halfW + 0.008, WALL_HEIGHT - 0.14, centerZ);
    const rtAo = new THREE.Mesh(aoTopGeo, aoTopMat);
    rtAo.rotation.y = -Math.PI / 2;
    rtAo.position.set(halfW - 0.008, WALL_HEIGHT - 0.14, centerZ);

    scene.add(lbAo, rbAo, ltAo, rtAo);
    disposables.push(aoBottomGeo, aoTopGeo);

    // Recessed subtle plaster baseboards
    const baseGeo = new THREE.BoxGeometry(0.025, 0.11, length);
    const lb = new THREE.Mesh(baseGeo, baseboardMat);
    lb.position.set(-halfW + 0.012, 0.055, centerZ);
    scene.add(lb);
    const rb = new THREE.Mesh(baseGeo, baseboardMat);
    rb.position.set(halfW - 0.012, 0.055, centerZ);
    scene.add(rb);
    disposables.push(baseGeo);

    // Entrance south wall (room 0)
    if (room.hasFrontWall) {
      const fGeo = new THREE.BoxGeometry(
        ROOM_WIDTH + WALL_THICKNESS * 2,
        WALL_HEIGHT,
        WALL_THICKNESS,
      );
      const frontWall = new THREE.Mesh(fGeo, wallMat);
      frontWall.position.set(0, WALL_HEIGHT / 2, zStart + WALL_THICKNESS / 2);
      scene.add(frontWall);
      disposables.push(fGeo);

      const fBaseGeo = new THREE.BoxGeometry(ROOM_WIDTH, 0.11, 0.025);
      const fb = new THREE.Mesh(fBaseGeo, baseboardMat);
      fb.position.set(0, 0.055, zStart - 0.012);
      scene.add(fb);
      disposables.push(fBaseGeo);
    }

    // Back wall OR sculpted Mediterranean archway
    if (room.hasBackWall) {
      const bGeo = new THREE.BoxGeometry(
        ROOM_WIDTH + WALL_THICKNESS * 2,
        WALL_HEIGHT,
        WALL_THICKNESS,
      );
      const backWall = new THREE.Mesh(bGeo, wallMat);
      backWall.position.set(0, WALL_HEIGHT / 2, zEnd - WALL_THICKNESS / 2);
      scene.add(backWall);
      disposables.push(bGeo);

      const bBaseGeo = new THREE.BoxGeometry(ROOM_WIDTH, 0.11, 0.025);
      const bb = new THREE.Mesh(bBaseGeo, baseboardMat);
      bb.position.set(0, 0.055, zEnd + 0.012);
      scene.add(bb);
      disposables.push(bBaseGeo);

      const signTex = makeRoomSignTexture('Eric Houvenagel', 'Fin de la visite');
      const signMat = new THREE.MeshBasicMaterial({ map: signTex, transparent: true });
      const signGeo = new THREE.PlaneGeometry(2.6, 0.54);
      const signMesh = new THREE.Mesh(signGeo, signMat);
      signMesh.position.set(0, 2.05, zEnd + 0.015);
      scene.add(signMesh);
      disposables.push(signTex, signMat, signGeo);
    } else {
      const archMesh = new THREE.Mesh(archGeo, archWallMat);
      archMesh.position.set(0, 0, zEnd - WALL_THICKNESS);
      scene.add(archMesh);

      // Subtle room title above the archway
      const nextRoom = layout.rooms[room.index + 1];
      if (nextRoom) {
        const signTex = makeRoomSignTexture(
          nextRoom.meta.name,
          `Salle ${String(nextRoom.index + 1).padStart(2, '0')}`,
        );
        const signMat = new THREE.MeshBasicMaterial({ map: signTex, transparent: true });
        const signGeo = new THREE.PlaneGeometry(2.0, 0.42);
        const signMesh = new THREE.Mesh(signGeo, signMat);
        signMesh.position.set(0, 3.88, zEnd + 0.015);
        scene.add(signMesh);
        disposables.push(signTex, signMat, signGeo);
      }
    }

    // Minimalist sculptural solid-oak museum bench in each room
    if (room.hasBench) {
      const benchGroup = new THREE.Group();
      const seatGeo = new THREE.BoxGeometry(0.92, 0.08, 2.4);
      const seat = new THREE.Mesh(seatGeo, benchOakMat);
      seat.position.y = 0.44;
      benchGroup.add(seat);

      const legGeo = new THREE.BoxGeometry(0.76, 0.4, 0.14);
      const leg1 = new THREE.Mesh(legGeo, benchOakMat);
      leg1.position.set(0, 0.2, -0.82);
      const leg2 = new THREE.Mesh(legGeo, benchOakMat);
      leg2.position.set(0, 0.2, 0.82);
      benchGroup.add(leg1, leg2);

      const bShadowGeo = new THREE.PlaneGeometry(1.55, 3.0);
      const bShadow = new THREE.Mesh(bShadowGeo, benchShadowMat);
      bShadow.rotation.x = -Math.PI / 2;
      bShadow.position.y = 0.006;
      benchGroup.add(bShadow);

      benchGroup.position.set(0, 0, centerZ);
      scene.add(benchGroup);
      disposables.push(seatGeo, legGeo, bShadowGeo);
    }
  });

  // Reusable spotlight cylinder geometry aimed at each painting
  const spotGeo = new THREE.CylinderGeometry(0.036, 0.044, 0.14, 12);
  disposables.push(spotGeo);

  // Build framed artworks with thin natural oak frames, subtle shadow gap, blurred shadows, and wall light washes
  const paintingMeshes: PaintingMeshRef[] = [];
  const loader = new THREE.TextureLoader();
  let loadedCount = 0;
  const totalCount = layout.placed.length;

  layout.placed.forEach((p) => {
    const group = new THREE.Group();
    group.position.set(p.x, p.y, p.z);
    group.rotation.y = p.rotY;

    const isWater = p.work.medium.toLowerCase().includes('aquarelle');
    const matMargin = isWater ? 0.11 : 0;
    const innerW = p.width + matMargin * 2;
    const innerH = p.height + matMargin * 2;
    const frameThick = isWater ? 0.026 : 0.028;
    const frameDepth = 0.048;

    // Warm overhead light wash on the lime-plaster wall around the artwork
    const washGeo = new THREE.PlaneGeometry(innerW + 1.5, innerH + 1.7);
    const wash = new THREE.Mesh(washGeo, lightWashMat);
    wash.position.set(0, 0.24, 0.002);
    group.add(wash);
    disposables.push(washGeo);

    // Soft blurred shadow behind the frame
    const sGeo = new THREE.PlaneGeometry(
      innerW + frameThick * 2 + 0.34,
      innerH + frameThick * 2 + 0.34,
    );
    const sMesh = new THREE.Mesh(sGeo, shadowMat);
    sMesh.position.set(0.035, -0.045, 0.004);
    group.add(sMesh);
    disposables.push(sGeo);

    // Thin dark recess backing creating an authentic museum shadow-gap ("caisse américaine")
    if (!isWater) {
      const gapGeo = new THREE.PlaneGeometry(innerW + 0.018, innerH + 0.018);
      const gapMesh = new THREE.Mesh(gapGeo, shadowGapMat);
      gapMesh.position.z = 0.018;
      group.add(gapMesh);
      disposables.push(gapGeo);
    }

    // Delicate natural oak frame rails
    const gapOffset = isWater ? 0 : 0.009;
    const fw = innerW + gapOffset * 2;
    const fh = innerH + gapOffset * 2;
    const topGeo = new THREE.BoxGeometry(fw + frameThick * 2, frameThick, frameDepth);
    const sideGeo = new THREE.BoxGeometry(frameThick, fh, frameDepth);

    const topRail = new THREE.Mesh(topGeo, oakFrameMat);
    topRail.position.set(0, fh / 2 + frameThick / 2, frameDepth / 2);
    const bottomRail = new THREE.Mesh(topGeo, oakFrameMat);
    bottomRail.position.set(0, -fh / 2 - frameThick / 2, frameDepth / 2);
    const leftRail = new THREE.Mesh(sideGeo, oakFrameMat);
    leftRail.position.set(-fw / 2 - frameThick / 2, 0, frameDepth / 2);
    const rightRail = new THREE.Mesh(sideGeo, oakFrameMat);
    rightRail.position.set(fw / 2 + frameThick / 2, 0, frameDepth / 2);
    group.add(topRail, bottomRail, leftRail, rightRail);
    disposables.push(topGeo, sideGeo);

    // Ivory passe-partout backing for watercolors
    if (isWater) {
      const matGeo = new THREE.PlaneGeometry(innerW, innerH);
      const matMesh = new THREE.Mesh(matGeo, matBoardMat);
      matMesh.position.z = 0.02;
      group.add(matMesh);
      disposables.push(matGeo);
    }

    // Canvas mesh
    const artGeo = new THREE.PlaneGeometry(p.width, p.height);
    const artMat = new THREE.MeshStandardMaterial({
      color: '#EDE5D7',
      roughness: isWater ? 0.88 : 0.62,
      metalness: 0.0,
    });
    const artMesh = new THREE.Mesh(artGeo, artMat);
    artMesh.position.z = isWater ? 0.026 : 0.036;
    artMesh.userData.workIndex = p.index;
    group.add(artMesh);
    paintingMeshes.push({ placed: p, mesh: artMesh });
    disposables.push(artGeo, artMat);

    // Crisp museum wall plaque
    const labelTex = makeWallLabelTexture(p);
    const labelMat = new THREE.MeshBasicMaterial({ map: labelTex });
    const labelGeo = new THREE.PlaneGeometry(0.32, 0.138);
    const labelMesh = new THREE.Mesh(labelGeo, labelMat);
    labelMesh.position.set(fw / 2 + frameThick + 0.25, -fh / 2 + 0.12, 0.012);
    group.add(labelMesh);
    disposables.push(labelTex, labelMat, labelGeo);

    scene.add(group);

    // Discrete ceiling track spotlight fixture aimed at this painting
    const spot = new THREE.Mesh(spotGeo, spotHeadMat);
    const sx = p.side === 'left' ? -trackRailX : trackRailX;
    spot.position.set(sx, WALL_HEIGHT - 0.13, p.z);
    spot.rotation.z = p.side === 'left' ? -0.45 : 0.45;
    scene.add(spot);

    // Load texture asynchronously
    const url = getBestTextureUrl(p.work, 1080);
    loader.load(
      url,
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
        artMat.map = tex;
        artMat.color.set('#FFFFFF');
        artMat.needsUpdate = true;
        disposables.push(tex);
        loadedCount += 1;
        onTextureProgress?.(loadedCount, totalCount);
      },
      undefined,
      () => {
        loadedCount += 1;
        onTextureProgress?.(loadedCount, totalCount);
      },
    );
  });

  if (totalCount === 0) {
    onTextureProgress?.(0, 0);
  }

  return {
    renderer,
    scene,
    camera,
    paintingMeshes,
    floorMeshes,
    floorMarker,
    dispose: () => {
      disposables.forEach((d) => {
        try {
          d.dispose();
        } catch {
          // ignore
        }
      });
      renderer.dispose();
    },
  };
}
