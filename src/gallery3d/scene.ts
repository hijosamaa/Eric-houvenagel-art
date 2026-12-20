import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ARCH_SPRING_Y,
  DOOR_WIDTH,
  ROOM_WIDTH,
  WALL_HEIGHT,
  WALL_THICKNESS,
  roomAtZ,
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
  /** Recenters directional sun shadow frustum and museum SpotLight pool on active room/camera */
  updateLighting: (camX: number, camZ: number) => void;
  dispose: () => void;
}

/** Organic Mediterranean lime-plaster color + subtle bump map */
function makeLimePlasterMaps(
  repeatX = 2.5,
  repeatY = 1.5,
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;
  cCtx.fillStyle = '#EFE9DF';
  cCtx.fillRect(0, 0, size, size);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  let seed = 7919;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 72; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 60 + rand() * 130;
    const cGrad = cCtx.createRadialGradient(x, y, 0, x, y, rad);
    const warm = rand() > 0.45;
    cGrad.addColorStop(0, warm ? 'rgba(220, 209, 192, 0.16)' : 'rgba(250, 245, 237, 0.18)');
    cGrad.addColorStop(1, 'rgba(239, 233, 223, 0)');
    cCtx.fillStyle = cGrad;
    cCtx.fillRect(x - rad, y - rad, rad * 2, rad * 2);

    const bGrad = bCtx.createRadialGradient(x, y, 0, x, y, rad * 0.7);
    const bVal = rand() > 0.5 ? 'rgba(210,210,210,0.2)' : 'rgba(60,60,60,0.2)';
    bGrad.addColorStop(0, bVal);
    bGrad.addColorStop(1, 'rgba(128,128,128,0)');
    bCtx.fillStyle = bGrad;
    bCtx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }

  for (let i = 0; i < 5500; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const a = 0.012 + rand() * 0.02;
    cCtx.fillStyle = rand() > 0.5 ? `rgba(170,156,136,${a})` : `rgba(255,255,255,${a})`;
    cCtx.fillRect(x, y, 1.5, 1.5);
    bCtx.fillStyle = rand() > 0.5 ? 'rgba(220,220,220,0.16)' : 'rgba(40,40,40,0.16)';
    bCtx.fillRect(x, y, 2, 2);
  }

  const configure = (tex: THREE.CanvasTexture, isColor: boolean) => {
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.MirroredRepeatWrapping;
    tex.wrapT = THREE.MirroredRepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    return tex;
  };

  return {
    map: configure(new THREE.CanvasTexture(colorCanvas), true),
    bumpMap: configure(new THREE.CanvasTexture(bumpCanvas), false),
  };
}

/** Honed waxed travertine limestone floor: albedo, bump, and satin-slab/matte-joint roughness map */
function makeTravertineMaps(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;
  cCtx.fillStyle = '#DDD0BB';
  cCtx.fillRect(0, 0, size, size);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;
  bCtx.fillStyle = '#B8B8B8';
  bCtx.fillRect(0, 0, size, size);

  // Roughness map: darker (~0.36–0.44) = subtle satin sheen on waxed stone slabs; bright (~0.88) = matte mortar joints
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;
  rCtx.fillStyle = '#6A6A6A';
  rCtx.fillRect(0, 0, size, size);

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
      const tone = Math.round((rand() - 0.5) * 18);
      cCtx.fillStyle = `rgb(${220 + tone}, ${207 + tone}, ${186 + tone})`;
      cCtx.fillRect(tx, ty, tw, th);

      const roughTone = Math.round(92 + (rand() - 0.5) * 26); // satin slab variation
      rCtx.fillStyle = `rgb(${roughTone},${roughTone},${roughTone})`;
      rCtx.fillRect(tx + 2, ty + 2, tw - 4, th - 4);

      for (let v = 0; v < 16; v++) {
        const vy = ty + rand() * th;
        cCtx.strokeStyle = `rgba(148, 130, 106, ${0.08 + rand() * 0.1})`;
        cCtx.lineWidth = 1 + rand() * 2.5;
        cCtx.beginPath();
        cCtx.moveTo(tx, vy);
        cCtx.bezierCurveTo(
          tx + tw * 0.35,
          vy + (rand() - 0.5) * 6,
          tx + tw * 0.65,
          vy + (rand() - 0.5) * 6,
          tx + tw,
          vy + (rand() - 0.5) * 4,
        );
        cCtx.stroke();

        bCtx.strokeStyle = 'rgba(130,130,130,0.22)';
        bCtx.lineWidth = 1.2;
        bCtx.stroke();
      }

      // Recessed matte joint
      cCtx.strokeStyle = 'rgba(132, 116, 94, 0.4)';
      cCtx.lineWidth = 2;
      cCtx.strokeRect(tx, ty, tw, th);

      bCtx.strokeStyle = '#383838';
      bCtx.lineWidth = 3;
      bCtx.strokeRect(tx, ty, tw, th);

      rCtx.strokeStyle = '#E0E0E0';
      rCtx.lineWidth = 3.5;
      rCtx.strokeRect(tx, ty, tw, th);
    }
  }

  const make = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const t = new THREE.CanvasTexture(canvas);
    if (isColor) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    return t;
  };

  return {
    map: make(colorCanvas, true),
    bumpMap: make(bumpCanvas, false),
    roughnessMap: make(roughCanvas, false),
  };
}

/** Solid oak wood albedo + bump map for benches and skylight mullions */
function makeOakWoodMaps(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const w = 256;
  const h = 256;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = w;
  cCanvas.height = h;
  const cCtx = cCanvas.getContext('2d')!;
  cCtx.fillStyle = '#BA9970';
  cCtx.fillRect(0, 0, w, h);

  const bCanvas = document.createElement('canvas');
  bCanvas.width = w;
  bCanvas.height = h;
  const bCtx = bCanvas.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, w, h);

  let seed = 909;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 72; i++) {
    const x = rand() * w;
    cCtx.strokeStyle =
      rand() > 0.35
        ? `rgba(122, 90, 56, ${0.1 + rand() * 0.16})`
        : `rgba(218, 192, 156, ${0.08 + rand() * 0.14})`;
    cCtx.lineWidth = 1 + rand() * 2.2;
    cCtx.beginPath();
    cCtx.moveTo(x, 0);
    cCtx.bezierCurveTo(
      x + (rand() - 0.5) * 10,
      h * 0.35,
      x + (rand() - 0.5) * 10,
      h * 0.7,
      x,
      h,
    );
    cCtx.stroke();

    bCtx.strokeStyle = rand() > 0.5 ? 'rgba(60,60,60,0.35)' : 'rgba(180,180,180,0.25)';
    bCtx.lineWidth = 1.2;
    bCtx.stroke();
  }

  const wrap = (t: THREE.CanvasTexture, isColor: boolean) => {
    if (isColor) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1.2, 2.2);
    return t;
  };

  return {
    map: wrap(new THREE.CanvasTexture(cCanvas), true),
    bumpMap: wrap(new THREE.CanvasTexture(bCanvas), false),
  };
}

/** Vertical ambient occlusion gradient anchoring walls to floor and ceiling */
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
  grad.addColorStop(0, 'rgba(48, 38, 28, 0.32)');
  grad.addColorStop(0.45, 'rgba(48, 38, 28, 0.11)');
  grad.addColorStop(1, 'rgba(48, 38, 28, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/** Soft blurred shadow placed behind frames */
function makeSoftShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  ctx.save();
  ctx.filter = 'blur(18px)';
  ctx.fillStyle = 'rgba(32, 24, 16, 0.5)';
  ctx.fillRect(42, 42, size - 84, size - 84);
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

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, cw, ch);

  ctx.strokeStyle = '#DEDEDE';
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, cw - 8, ch - 8);

  ctx.fillStyle = '#141414';
  ctx.font = '500 36px Georgia, serif';
  ctx.textBaseline = 'top';
  const title =
    placed.work.title.length > 24 ? `${placed.work.title.slice(0, 23)}…` : placed.work.title;
  ctx.fillText(title, 28, 32);

  ctx.fillStyle = '#4A4A4A';
  ctx.font = '400 24px system-ui, sans-serif';
  ctx.fillText(placed.work.medium, 28, 96);

  const dims = [
    placed.work.year > 0 ? String(placed.work.year) : '',
    placed.work.dimensions,
  ]
    .filter(Boolean)
    .join(' · ');
  if (dims) {
    ctx.fillStyle = '#525252';
    ctx.font = '500 22px system-ui, sans-serif';
    ctx.fillText(dims, 28, 142);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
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
  ctx.fillStyle = '#5C554C';
  ctx.font = '500 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(subtitle, cw / 2, 48);

  ctx.fillStyle = '#1E1B18';
  ctx.font = '400 50px Georgia, serif';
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
    curveSegments: 36,
  });
}

export function createGalleryScene(
  canvas: HTMLCanvasElement,
  layout: GalleryLayout,
  onTextureProgress?: (loaded: number, total: number) => void,
): GallerySceneHandle {
  const isMobile =
    typeof window !== 'undefined' &&
    (window.matchMedia('(pointer: coarse)').matches ||
      Math.min(window.innerWidth, window.innerHeight) < 768);

  const createRenderer = (): THREE.WebGLRenderer => {
    try {
      return new THREE.WebGLRenderer({
        canvas,
        antialias: !isMobile,
        powerPreference: isMobile ? 'default' : 'high-performance',
        failIfMajorPerformanceCaveat: false,
      });
    } catch {
      return new THREE.WebGLRenderer({
        canvas,
        antialias: false,
        powerPreference: 'default',
        precision: 'mediump',
        failIfMajorPerformanceCaveat: false,
      });
    }
  };

  const renderer = createRenderer();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
  renderer.setSize(
    canvas.clientWidth || window.innerWidth,
    canvas.clientHeight || window.innerHeight,
    false,
  );
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.98;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = isMobile ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#E8E0D4');
  scene.fog = new THREE.Fog('#E8E0D4', 24, 58);

  // Real PBR environment reflections via RoomEnvironment + PMREMGenerator
  let envRT: THREE.WebGLRenderTarget | null = null;
  let pmremFailed = false;
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRoom = new RoomEnvironment();
    try {
      envRT = pmrem.fromScene(envRoom, 0.04);
      scene.environment = envRT.texture;
      scene.environmentIntensity = 0.4;
    } finally {
      envRoom.dispose();
      pmrem.dispose();
    }
  } catch {
    pmremFailed = true;
  }

  const camera = new THREE.PerspectiveCamera(
    50,
    (canvas.clientWidth || window.innerWidth) /
      Math.max(1, canvas.clientHeight || window.innerHeight),
    0.1,
    85,
  );
  camera.rotation.order = 'YXZ';

  // Sculptural lighting with real shadow contrast (much less flat ambient fill!)
  const hemi = new THREE.HemisphereLight('#FFFDF7', '#9F917C', pmremFailed ? 0.85 : 0.62);
  hemi.position.set(0, WALL_HEIGHT + 4, -layout.totalLength / 2);
  scene.add(hemi);

  const ambient = new THREE.AmbientLight('#FFFFFF', 0.14);
  scene.add(ambient);

  // Directional afternoon sun streaming diagonally through the recessed oak skylights
  const sunLight = new THREE.DirectionalLight('#FFEED0', 2.0);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048);
  sunLight.shadow.camera.near = 0.5;
  sunLight.shadow.camera.far = 36;
  const shadowBound = 11.5;
  sunLight.shadow.camera.left = -shadowBound;
  sunLight.shadow.camera.right = shadowBound;
  sunLight.shadow.camera.top = shadowBound;
  sunLight.shadow.camera.bottom = -shadowBound;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.035;
  sunLight.shadow.radius = 3.2;
  scene.add(sunLight);
  scene.add(sunLight.target);

  // Pool of 3 real museum SpotLights aimed dynamically at the paintings nearest to the viewer
  const trackRailX = ROOM_WIDTH / 2 - 1.35;
  const spotPool: THREE.SpotLight[] = [];
  for (let i = 0; i < 3; i++) {
    const sl = new THREE.SpotLight('#FFF4DF', 18, 9.5, Math.PI * 0.24, 0.72, 1.4);
    sl.castShadow = false;
    scene.add(sl);
    scene.add(sl.target);
    spotPool.push(sl);
  }

  // Procedural PBR texture maps
  const travertine = makeTravertineMaps();
  const repeatX = ROOM_WIDTH / 2.6;
  const repeatZ = Math.max(4, layout.totalLength / 2.6);
  travertine.map.repeat.set(repeatX, repeatZ);
  travertine.bumpMap.repeat.set(repeatX, repeatZ);
  travertine.roughnessMap.repeat.set(repeatX, repeatZ);

  const wallMaps = makeLimePlasterMaps(2.2, 1.4);
  const archMaps = makeLimePlasterMaps(0.18, 0.18);
  const oakMaps = makeOakWoodMaps();
  const softShadowTex = makeSoftShadowTexture();
  const aoBottomTex = makeWallAOTexture(true);
  const aoTopTex = makeWallAOTexture(false);

  // PBR Materials
  const floorMat = new THREE.MeshStandardMaterial({
    map: travertine.map,
    bumpMap: travertine.bumpMap,
    bumpScale: 0.015,
    roughnessMap: travertine.roughnessMap,
    roughness: 1.0, // modulated by roughnessMap (0.36 satin slabs, 0.88 matte joints)
    metalness: 0.04,
    envMapIntensity: 0.78,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    map: wallMaps.map,
    bumpMap: wallMaps.bumpMap,
    bumpScale: 0.008,
    color: '#FBF7F0',
    roughness: 0.92,
    metalness: 0.0,
    envMapIntensity: 0.45,
  });
  const archWallMat = new THREE.MeshStandardMaterial({
    map: archMaps.map,
    bumpMap: archMaps.bumpMap,
    bumpScale: 0.008,
    color: '#F5EFE5',
    roughness: 0.93,
    metalness: 0.0,
    envMapIntensity: 0.45,
  });
  const ceilingMat = new THREE.MeshStandardMaterial({
    color: '#F4EFE6',
    roughness: 0.95,
    metalness: 0.0,
  });
  const shaftWallMat = new THREE.MeshStandardMaterial({
    color: '#FAF6EE',
    roughness: 0.92,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const oakMullionMat = new THREE.MeshStandardMaterial({
    map: oakMaps.map,
    bumpMap: oakMaps.bumpMap,
    bumpScale: 0.01,
    color: '#C7A982',
    roughness: 0.6,
    metalness: 0.02,
  });
  const trackMat = new THREE.MeshStandardMaterial({
    color: '#C8BFAF',
    roughness: 0.42,
    metalness: 0.35,
  });
  const spotHeadMat = new THREE.MeshStandardMaterial({
    color: '#E7E0D5',
    roughness: 0.38,
    metalness: 0.25,
  });
  const baseboardMat = new THREE.MeshStandardMaterial({
    color: '#D5CAB6',
    roughness: 0.82,
    metalness: 0.0,
  });
  const oakFrameMat = new THREE.MeshStandardMaterial({
    map: oakMaps.map,
    color: '#BA9B74',
    roughness: 0.54,
    metalness: 0.03,
  });
  const shadowGapMat = new THREE.MeshStandardMaterial({
    color: '#2E2720',
    roughness: 0.92,
    metalness: 0.0,
  });
  const matBoardMat = new THREE.MeshStandardMaterial({
    color: '#FDFBF7',
    roughness: 0.92,
    metalness: 0.0,
  });
  const benchOakMat = new THREE.MeshStandardMaterial({
    map: oakMaps.map,
    bumpMap: oakMaps.bumpMap,
    bumpScale: 0.012,
    color: '#C8AA84',
    roughness: 0.52,
    metalness: 0.03,
    envMapIntensity: 0.65,
  });
  const shadowMat = new THREE.MeshBasicMaterial({
    map: softShadowTex,
    transparent: true,
    opacity: 0.6,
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
  const skyPanelMat = new THREE.MeshBasicMaterial({
    color: '#FFFDF8',
  });

  const archGeo = buildArchPartitionGeometry();

  const disposables: { dispose: () => void }[] = [
    travertine.map,
    travertine.bumpMap,
    travertine.roughnessMap,
    wallMaps.map,
    wallMaps.bumpMap,
    archMaps.map,
    archMaps.bumpMap,
    oakMaps.map,
    oakMaps.bumpMap,
    softShadowTex,
    aoBottomTex,
    aoTopTex,
    floorMat,
    wallMat,
    archWallMat,
    ceilingMat,
    shaftWallMat,
    oakMullionMat,
    trackMat,
    spotHeadMat,
    baseboardMat,
    oakFrameMat,
    shadowGapMat,
    matBoardMat,
    benchOakMat,
    shadowMat,
    aoBottomMat,
    aoTopMat,
    skyPanelMat,
    archGeo,
  ];
  if (envRT) {
    disposables.push(envRT);
  }
  let disposed = false;

  const halfW = ROOM_WIDTH / 2;
  const floorMeshes: THREE.Mesh[] = [];

  // Subtle floor ring marker for click-to-walk in free exploration mode
  const markerGeo = new THREE.RingGeometry(0.18, 0.24, 32);
  const markerMat = new THREE.MeshBasicMaterial({
    color: '#141414',
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const floorMarker = new THREE.Mesh(markerGeo, markerMat);
  floorMarker.rotation.x = -Math.PI / 2;
  floorMarker.position.y = 0.015;
  floorMarker.visible = false;
  scene.add(floorMarker);
  disposables.push(markerGeo, markerMat);

  // Build sunlit rooms with REAL carved skylight ceiling openings
  layout.rooms.forEach((room) => {
    const { zStart, zEnd, length, centerZ } = room;
    const totalLen = length + WALL_THICKNESS;

    // Travertine floor receiving crisp soft real shadows
    const floorGeo = new THREE.PlaneGeometry(ROOM_WIDTH, totalLen);
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, centerZ - WALL_THICKNESS / 2);
    floor.receiveShadow = true;
    scene.add(floor);
    floorMeshes.push(floor);
    disposables.push(floorGeo);

    // REAL carved ceiling around skylight well so directional sun casts crisp mullion shadows down!
    const skyW = 2.6;
    const skyL = Math.max(3.8, length - 3.4);
    const sideStripW = (ROOM_WIDTH - skyW) / 2;
    const backEdgeZ = zEnd - WALL_THICKNESS;
    const frontLen = Math.max(0.2, zStart - (centerZ + skyL / 2));
    const backLen = Math.max(0.2, centerZ - skyL / 2 - backEdgeZ);

    const ceilSideGeo = new THREE.BoxGeometry(sideStripW, 0.14, totalLen);
    const ceilLeft = new THREE.Mesh(ceilSideGeo, ceilingMat);
    ceilLeft.position.set(-halfW + sideStripW / 2, WALL_HEIGHT + 0.07, centerZ - WALL_THICKNESS / 2);
    ceilLeft.castShadow = true;
    ceilLeft.receiveShadow = true;
    const ceilRight = new THREE.Mesh(ceilSideGeo, ceilingMat);
    ceilRight.position.set(halfW - sideStripW / 2, WALL_HEIGHT + 0.07, centerZ - WALL_THICKNESS / 2);
    ceilRight.castShadow = true;
    ceilRight.receiveShadow = true;
    scene.add(ceilLeft, ceilRight);
    disposables.push(ceilSideGeo);

    const ceilFrontGeo = new THREE.BoxGeometry(skyW, 0.14, frontLen);
    const ceilFront = new THREE.Mesh(ceilFrontGeo, ceilingMat);
    ceilFront.position.set(0, WALL_HEIGHT + 0.07, zStart - frontLen / 2);
    ceilFront.castShadow = true;
    ceilFront.receiveShadow = true;
    const ceilBackGeo = new THREE.BoxGeometry(skyW, 0.14, backLen);
    const ceilBack = new THREE.Mesh(ceilBackGeo, ceilingMat);
    ceilBack.position.set(0, WALL_HEIGHT + 0.07, backEdgeZ + backLen / 2);
    ceilBack.castShadow = true;
    ceilBack.receiveShadow = true;
    scene.add(ceilFront, ceilBack);
    disposables.push(ceilFrontGeo, ceilBackGeo);

    // Recessed skylight shaft rising 0.72 m above ceiling (with open top for sun rays!)
    const shaftH = 0.72;
    const shaftLongGeo = new THREE.PlaneGeometry(skyL, shaftH);
    const shaftShortGeo = new THREE.PlaneGeometry(skyW, shaftH);
    const sl1 = new THREE.Mesh(shaftLongGeo, shaftWallMat);
    sl1.rotation.y = Math.PI / 2;
    sl1.position.set(-skyW / 2, WALL_HEIGHT + shaftH / 2, centerZ);
    const sl2 = new THREE.Mesh(shaftLongGeo, shaftWallMat);
    sl2.rotation.y = -Math.PI / 2;
    sl2.position.set(skyW / 2, WALL_HEIGHT + shaftH / 2, centerZ);
    const ss1 = new THREE.Mesh(shaftShortGeo, shaftWallMat);
    ss1.position.set(0, WALL_HEIGHT + shaftH / 2, centerZ - skyL / 2);
    const ss2 = new THREE.Mesh(shaftShortGeo, shaftWallMat);
    ss2.rotation.y = Math.PI;
    ss2.position.set(0, WALL_HEIGHT + shaftH / 2, centerZ + skyL / 2);
    scene.add(sl1, sl2, ss1, ss2);
    disposables.push(shaftLongGeo, shaftShortGeo);

    // Luminous sky plane above the shaft (castShadow = false so sunlight passes through freely)
    const skyGeo = new THREE.PlaneGeometry(skyW + 0.1, skyL + 0.1);
    const sky = new THREE.Mesh(skyGeo, skyPanelMat);
    sky.rotation.x = Math.PI / 2;
    sky.position.set(0, WALL_HEIGHT + shaftH + 0.01, centerZ);
    scene.add(sky);
    disposables.push(skyGeo);

    // Oak skylight frame + cross-mullions casting REAL crisp diagonal grid shadows onto floor & walls!
    const trimLongGeo = new THREE.BoxGeometry(0.09, 0.11, skyL + 0.12);
    const trimShortGeo = new THREE.BoxGeometry(skyW + 0.18, 0.11, 0.09);
    const tl = new THREE.Mesh(trimLongGeo, oakMullionMat);
    tl.position.set(-skyW / 2, WALL_HEIGHT + 0.055, centerZ);
    tl.castShadow = true;
    const tr = new THREE.Mesh(trimLongGeo, oakMullionMat);
    tr.position.set(skyW / 2, WALL_HEIGHT + 0.055, centerZ);
    tr.castShadow = true;
    const ts1 = new THREE.Mesh(trimShortGeo, oakMullionMat);
    ts1.position.set(0, WALL_HEIGHT + 0.055, centerZ - skyL / 2);
    ts1.castShadow = true;
    const ts2 = new THREE.Mesh(trimShortGeo, oakMullionMat);
    ts2.position.set(0, WALL_HEIGHT + 0.055, centerZ + skyL / 2);
    ts2.castShadow = true;
    scene.add(tl, tr, ts1, ts2);
    disposables.push(trimLongGeo, trimShortGeo);

    // Central spine oak beam along skylight
    const spineGeo = new THREE.BoxGeometry(0.065, 0.09, skyL);
    const spine = new THREE.Mesh(spineGeo, oakMullionMat);
    spine.position.set(0, WALL_HEIGHT + 0.07, centerZ);
    spine.castShadow = true;
    scene.add(spine);
    disposables.push(spineGeo);

    // Transverse oak mullions
    const mullionCount = Math.max(3, Math.floor(skyL / 1.65));
    const mullionGeo = new THREE.BoxGeometry(skyW, 0.09, 0.065);
    for (let m = 1; m < mullionCount; m++) {
      const mz = centerZ - skyL / 2 + (skyL * m) / mullionCount;
      const mul = new THREE.Mesh(mullionGeo, oakMullionMat);
      mul.position.set(0, WALL_HEIGHT + 0.07, mz);
      mul.castShadow = true;
      scene.add(mul);
    }
    disposables.push(mullionGeo);

    // Discreet lighting track rails
    const railGeo = new THREE.BoxGeometry(0.035, 0.035, length - 0.8);
    const leftRail = new THREE.Mesh(railGeo, trackMat);
    leftRail.position.set(-trackRailX, WALL_HEIGHT - 0.04, centerZ);
    const rightRail = new THREE.Mesh(railGeo, trackMat);
    rightRail.position.set(trackRailX, WALL_HEIGHT - 0.04, centerZ);
    scene.add(leftRail, rightRail);
    disposables.push(railGeo);

    // Thick lime-plaster side walls receiving & casting subtle shadows
    const sideGeo = new THREE.BoxGeometry(WALL_THICKNESS, WALL_HEIGHT, totalLen);
    const leftWall = new THREE.Mesh(sideGeo, wallMat);
    leftWall.position.set(
      -halfW - WALL_THICKNESS / 2,
      WALL_HEIGHT / 2,
      centerZ - WALL_THICKNESS / 2,
    );
    leftWall.receiveShadow = true;
    leftWall.castShadow = true;
    scene.add(leftWall);

    const rightWall = new THREE.Mesh(sideGeo, wallMat);
    rightWall.position.set(
      halfW + WALL_THICKNESS / 2,
      WALL_HEIGHT / 2,
      centerZ - WALL_THICKNESS / 2,
    );
    rightWall.receiveShadow = true;
    rightWall.castShadow = true;
    scene.add(rightWall);
    disposables.push(sideGeo);

    // Soft ambient occlusion strips at base and ceiling line
    const aoBottomGeo = new THREE.PlaneGeometry(length, 0.36);
    const aoTopGeo = new THREE.PlaneGeometry(length, 0.3);

    const lbAo = new THREE.Mesh(aoBottomGeo, aoBottomMat);
    lbAo.rotation.y = Math.PI / 2;
    lbAo.position.set(-halfW + 0.008, 0.27, centerZ);
    const rbAo = new THREE.Mesh(aoBottomGeo, aoBottomMat);
    rbAo.rotation.y = -Math.PI / 2;
    rbAo.position.set(halfW - 0.008, 0.27, centerZ);

    const ltAo = new THREE.Mesh(aoTopGeo, aoTopMat);
    ltAo.rotation.y = Math.PI / 2;
    ltAo.position.set(-halfW + 0.008, WALL_HEIGHT - 0.15, centerZ);
    const rtAo = new THREE.Mesh(aoTopGeo, aoTopMat);
    rtAo.rotation.y = -Math.PI / 2;
    rtAo.position.set(halfW - 0.008, WALL_HEIGHT - 0.15, centerZ);
    scene.add(lbAo, rbAo, ltAo, rtAo);
    disposables.push(aoBottomGeo, aoTopGeo);

    // Subtle plaster baseboards
    const baseGeo = new THREE.BoxGeometry(0.025, 0.11, length);
    const lb = new THREE.Mesh(baseGeo, baseboardMat);
    lb.position.set(-halfW + 0.012, 0.055, centerZ);
    lb.receiveShadow = true;
    const rb = new THREE.Mesh(baseGeo, baseboardMat);
    rb.position.set(halfW - 0.012, 0.055, centerZ);
    rb.receiveShadow = true;
    scene.add(lb, rb);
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
      frontWall.receiveShadow = true;
      frontWall.castShadow = true;
      scene.add(frontWall);
      disposables.push(fGeo);

      const fBaseGeo = new THREE.BoxGeometry(ROOM_WIDTH, 0.11, 0.025);
      const fb = new THREE.Mesh(fBaseGeo, baseboardMat);
      fb.position.set(0, 0.055, zStart - 0.012);
      scene.add(fb);
      disposables.push(fBaseGeo);
    }

    // Closing back wall OR sculpted Mediterranean archway casting deep interior shadow
    if (room.hasBackWall) {
      const bGeo = new THREE.BoxGeometry(
        ROOM_WIDTH + WALL_THICKNESS * 2,
        WALL_HEIGHT,
        WALL_THICKNESS,
      );
      const backWall = new THREE.Mesh(bGeo, wallMat);
      backWall.position.set(0, WALL_HEIGHT / 2, zEnd - WALL_THICKNESS / 2);
      backWall.receiveShadow = true;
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
      archMesh.castShadow = true;
      archMesh.receiveShadow = true;
      scene.add(archMesh);

      const nextRoom = layout.rooms[room.index + 1];
      if (nextRoom) {
        const signTex = makeRoomSignTexture(
          nextRoom.meta.name,
          `Salle ${String(nextRoom.index + 1)}`,
        );
        const signMat = new THREE.MeshBasicMaterial({ map: signTex, transparent: true });
        const signGeo = new THREE.PlaneGeometry(2.0, 0.42);
        const signMesh = new THREE.Mesh(signGeo, signMat);
        signMesh.position.set(0, 3.88, zEnd + 0.015);
        scene.add(signMesh);
        disposables.push(signTex, signMat, signGeo);
      }
    }

    // Minimalist sculptural solid-oak bench casting REAL directional shadow onto travertine
    if (room.hasBench) {
      const benchGroup = new THREE.Group();
      const seatGeo = new THREE.BoxGeometry(0.92, 0.08, 2.4);
      const seat = new THREE.Mesh(seatGeo, benchOakMat);
      seat.position.y = 0.44;
      seat.castShadow = true;
      seat.receiveShadow = true;
      benchGroup.add(seat);

      const legGeo = new THREE.BoxGeometry(0.76, 0.4, 0.14);
      const leg1 = new THREE.Mesh(legGeo, benchOakMat);
      leg1.position.set(0, 0.2, -0.82);
      leg1.castShadow = true;
      leg1.receiveShadow = true;
      const leg2 = new THREE.Mesh(legGeo, benchOakMat);
      leg2.position.set(0, 0.2, 0.82);
      leg2.castShadow = true;
      leg2.receiveShadow = true;
      benchGroup.add(leg1, leg2);

      benchGroup.position.set(0, 0, centerZ);
      scene.add(benchGroup);
      disposables.push(seatGeo, legGeo);
    }
  });

  // Spotlight cylinder heads mounted on tracks
  const spotGeo = new THREE.CylinderGeometry(0.036, 0.044, 0.14, 12);
  disposables.push(spotGeo);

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
    const frameDepth = 0.05;

    // Soft ambient contact shadow behind frame
    const sGeo = new THREE.PlaneGeometry(
      innerW + frameThick * 2 + 0.3,
      innerH + frameThick * 2 + 0.3,
    );
    const sMesh = new THREE.Mesh(sGeo, shadowMat);
    sMesh.position.set(0.03, -0.04, 0.004);
    group.add(sMesh);
    disposables.push(sGeo);

    // Subtle dark float shadow-gap backing for oils
    if (!isWater) {
      const gapGeo = new THREE.PlaneGeometry(innerW + 0.018, innerH + 0.018);
      const gapMesh = new THREE.Mesh(gapGeo, shadowGapMat);
      gapMesh.position.z = 0.018;
      group.add(gapMesh);
      disposables.push(gapGeo);
    }

    // Oak frame rails casting subtle real shadow
    const gapOffset = isWater ? 0 : 0.009;
    const fw = innerW + gapOffset * 2;
    const fh = innerH + gapOffset * 2;
    const topGeo = new THREE.BoxGeometry(fw + frameThick * 2, frameThick, frameDepth);
    const sideGeo = new THREE.BoxGeometry(frameThick, fh, frameDepth);

    const topRail = new THREE.Mesh(topGeo, oakFrameMat);
    topRail.position.set(0, fh / 2 + frameThick / 2, frameDepth / 2);
    topRail.castShadow = true;
    const bottomRail = new THREE.Mesh(topGeo, oakFrameMat);
    bottomRail.position.set(0, -fh / 2 - frameThick / 2, frameDepth / 2);
    bottomRail.castShadow = true;
    const leftRail = new THREE.Mesh(sideGeo, oakFrameMat);
    leftRail.position.set(-fw / 2 - frameThick / 2, 0, frameDepth / 2);
    leftRail.castShadow = true;
    const rightRail = new THREE.Mesh(sideGeo, oakFrameMat);
    rightRail.position.set(fw / 2 + frameThick / 2, 0, frameDepth / 2);
    rightRail.castShadow = true;
    group.add(topRail, bottomRail, leftRail, rightRail);
    disposables.push(topGeo, sideGeo);

    if (isWater) {
      const matGeo = new THREE.PlaneGeometry(innerW, innerH);
      const matMesh = new THREE.Mesh(matGeo, matBoardMat);
      matMesh.position.z = 0.02;
      matMesh.receiveShadow = true;
      group.add(matMesh);
      disposables.push(matGeo);
    }

    // Artwork canvas receiving real museum SpotLight & sun shadow gradation
    const artGeo = new THREE.PlaneGeometry(p.width, p.height);
    const artMat = new THREE.MeshStandardMaterial({
      color: '#EDE5D7',
      roughness: isWater ? 0.86 : 0.56,
      metalness: 0.0,
      envMapIntensity: 0.35,
    });
    const artMesh = new THREE.Mesh(artGeo, artMat);
    artMesh.position.z = isWater ? 0.026 : 0.038;
    artMesh.receiveShadow = true;
    artMesh.userData.workIndex = p.index;
    group.add(artMesh);
    paintingMeshes.push({ placed: p, mesh: artMesh });
    disposables.push(artGeo, artMat);

    // Readable museum plaque
    const labelTex = makeWallLabelTexture(p);
    const labelMat = new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.9 });
    const labelGeo = new THREE.PlaneGeometry(0.32, 0.138);
    const labelMesh = new THREE.Mesh(labelGeo, labelMat);
    labelMesh.position.set(fw / 2 + frameThick + 0.25, -fh / 2 + 0.12, 0.012);
    labelMesh.receiveShadow = true;
    group.add(labelMesh);
    disposables.push(labelTex, labelMat, labelGeo);

    scene.add(group);

    // Ceiling track fixture aimed at this painting
    const spot = new THREE.Mesh(spotGeo, spotHeadMat);
    const sx = p.side === 'left' ? -trackRailX : trackRailX;
    spot.position.set(sx, WALL_HEIGHT - 0.11, p.z);
    spot.rotation.z = p.side === 'left' ? -0.46 : 0.46;
    scene.add(spot);

    const url = getBestTextureUrl(p.work, isMobile ? 800 : 1080);
    loader.load(
      url,
      (tex) => {
        if (disposed) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = Math.min(isMobile ? 4 : 8, renderer.capabilities.getMaxAnisotropy());
        artMat.map = tex;
        artMat.color.set('#FFFFFF');
        artMat.needsUpdate = true;
        disposables.push(tex);
        loadedCount += 1;
        onTextureProgress?.(loadedCount, totalCount);
      },
      undefined,
      () => {
        if (disposed) return;
        loadedCount += 1;
        onTextureProgress?.(loadedCount, totalCount);
      },
    );
  });

  // Bake directional shadows once per room change and update SpotLight pool only when moving > 0.5 m
  let lastRoomIdx = -1;
  let lastSpotX = Number.POSITIVE_INFINITY;
  let lastSpotZ = Number.POSITIVE_INFINITY;

  const updateLighting = (camX: number, camZ: number) => {
    const activeRoom = roomAtZ(layout, camZ);
    if (activeRoom && activeRoom.index !== lastRoomIdx) {
      lastRoomIdx = activeRoom.index;
      const bound = Math.max(12, activeRoom.length * 0.72);
      sunLight.shadow.camera.left = -bound;
      sunLight.shadow.camera.right = bound;
      sunLight.shadow.camera.top = bound;
      sunLight.shadow.camera.bottom = -bound;
      sunLight.shadow.camera.updateProjectionMatrix();
      sunLight.target.position.set(0, 0, activeRoom.centerZ);
      sunLight.position.set(6.5, 11.2, activeRoom.centerZ + 4.8);
      sunLight.target.updateMatrixWorld();
      renderer.shadowMap.needsUpdate = true;
    }

    if (Math.hypot(camX - lastSpotX, camZ - lastSpotZ) > 0.5) {
      lastSpotX = camX;
      lastSpotZ = camZ;
      const nearest = [...layout.placed]
        .sort((a, b) => Math.hypot(a.x - camX, a.z - camZ) - Math.hypot(b.x - camX, b.z - camZ))
        .slice(0, spotPool.length);

      spotPool.forEach((sl, i) => {
        const p = nearest[i];
        if (!p) {
          sl.intensity = 0;
          return;
        }
        const sx = p.side === 'left' ? -trackRailX : trackRailX;
        sl.position.set(sx, WALL_HEIGHT - 0.16, p.z);
        sl.target.position.set(p.x, p.y, p.z);
        sl.target.updateMatrixWorld();
        sl.intensity = 22;
      });
    }
  };

  updateLighting(layout.entrancePose.x, layout.entrancePose.z);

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
    updateLighting,
    dispose: () => {
      disposed = true;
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
