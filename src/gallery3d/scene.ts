import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { Work } from '../types';
import { getBestTextureUrl, getMediumCategory, withBase } from '../lib/data';
import type { ManifestSlot, RotundaManifest } from './manifest';

export interface PlacedArtwork {
  work: Work;
  slot: ManifestSlot;
  displayWidth: number;
  displayHeight: number;
  artWidth: number;
  artHeight: number;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
}

export interface GallerySceneHandle {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  placed: PlacedArtwork[];
  floorMesh: THREE.Mesh | null;
  pickables: THREE.Object3D[];
  floorMarker: THREE.Mesh;
  activeSpot: THREE.SpotLight;
  activeSpotTarget: THREE.Object3D;
  updateFoliage?: (timeSec: number) => void;
  resize: (width: number, height: number) => void;
  render: () => void;
  dispose: () => void;
}

// Deterministic seeded PRNG so botanical sprigs and placements look identical on every load
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createSoftShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  // Soft museum drop shadow strictly contained inside canvas bounds (zero hard edges)
  ctx.fillStyle = 'rgba(28, 24, 20, 0.28)';
  ctx.filter = 'blur(18px)';
  ctx.fillRect(58, 64, size - 116, size - 116);
  ctx.filter = 'none';

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSpotlightWashTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  // Warm 3000K museum scalloped spotlight cone strictly inside canvas bounds (zero edge clip)
  ctx.save();
  ctx.translate(size * 0.5, size * 0.44);
  ctx.scale(0.88, 1.12);
  const grad = ctx.createRadialGradient(0, -size * 0.08, size * 0.015, 0, 0, size * 0.35);
  grad.addColorStop(0.0, 'rgba(255, 244, 222, 0.62)');
  grad.addColorStop(0.28, 'rgba(255, 240, 212, 0.34)');
  grad.addColorStop(0.62, 'rgba(255, 236, 204, 0.10)');
  grad.addColorStop(1.0, 'rgba(255, 236, 204, 0.0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Crisp 256x256 RGBA botanical olive branch sprig (woody stem + veined lanceolate silvery-sage leaves). */
function createOliveSprigTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);
  ctx.scale(0.5, 0.5);

  const drawLeaf = (x: number, y: number, angle: number, len: number, wid: number, tone: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    // Subtle olive leaf palette (deep sage to silvery underside)
    const r = Math.round(88 + tone * 46);
    const g = Math.round(104 + tone * 48);
    const b = Math.round(78 + tone * 44);
    const rTip = Math.min(255, r + 18);
    const gTip = Math.min(255, g + 18);
    const bTip = Math.min(255, b + 16);

    const grad = ctx.createLinearGradient(0, 0, len, 0);
    grad.addColorStop(0.0, `rgb(${r - 10}, ${g - 10}, ${b - 8})`);
    grad.addColorStop(0.55, `rgb(${r}, ${g}, ${b})`);
    grad.addColorStop(1.0, `rgb(${rTip}, ${gTip}, ${bTip})`);

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(len * 0.28, -wid, len * 0.72, -wid * 0.78, len, 0);
    ctx.bezierCurveTo(len * 0.72, wid * 0.78, len * 0.28, wid, 0, 0);
    ctx.closePath();
    ctx.fill();

    // Fine pale midrib vein
    ctx.strokeStyle = `rgba(${Math.min(255, r + 42)}, ${Math.min(255, g + 44)}, ${Math.min(255, b + 36)}, 0.55)`;
    ctx.lineWidth = Math.max(1.2, wid * 0.08);
    ctx.beginPath();
    ctx.moveTo(len * 0.05, 0);
    ctx.lineTo(len * 0.90, 0);
    ctx.stroke();

    ctx.restore();
  };

  // Gentle arching slender woody stems (main stem + two delicate forks)
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#6D6557';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(256, 488);
  ctx.bezierCurveTo(246, 360, 266, 220, 250, 72);
  ctx.stroke();

  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(254, 340);
  ctx.quadraticCurveTo(175, 290, 108, 224);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(256, 315);
  ctx.quadraticCurveTo(334, 262, 404, 198);
  ctx.stroke();

  // Paired opposite lanceolate olive leaves along main stem and forks
  const leaves: Array<[number, number, number, number, number, number]> = [
    // Main stem pairs
    [253, 412, -2.35, 96, 22, 0.25],
    [254, 412, -0.78, 92, 21, 0.62],
    [255, 344, -2.50, 108, 23, 0.45],
    [256, 336, -0.62, 104, 22, 0.18],
    [258, 262, -2.28, 104, 22, 0.72],
    [258, 254, -0.82, 100, 21, 0.35],
    [258, 184, -2.18, 96, 20, 0.55],
    [257, 178, -0.94, 92, 20, 0.85],
    [254, 118, -2.02, 78, 17, 0.68],
    [253, 116, -1.12, 78, 17, 0.42],
    [250, 72, -1.62, 68, 15, 0.90],
    // Left fork
    [194, 298, -2.85, 94, 20, 0.70],
    [186, 292, -1.62, 86, 19, 0.22],
    [142, 256, -2.98, 86, 18, 0.50],
    [136, 250, -1.78, 76, 17, 0.82],
    [108, 224, -2.35, 68, 15, 0.60],
    // Right fork
    [322, 266, -0.25, 94, 20, 0.32],
    [318, 260, -1.42, 86, 19, 0.78],
    [368, 228, -0.18, 84, 18, 0.64],
    [364, 222, -1.32, 78, 17, 0.28],
    [404, 198, -0.74, 70, 15, 0.88],
  ];
  for (const [x, y, ang, len, wid, tone] of leaves) {
    drawLeaf(x, y, ang, len, wid, tone);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Crisp physical museum wall cartel texture placed directly beside each artwork. */
function createCartelTexture(work: Work, artistName: string): THREE.CanvasTexture {
  const w = 512;
  const h = 320;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Warm archival off-white card stock contrasting cleanly with alabaster wall
  ctx.fillStyle = '#FDFBF7';
  ctx.fillRect(0, 0, w, h);

  // Crisp museum hairline border
  ctx.strokeStyle = '#C2B7A6';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, w - 20, h - 20);

  // Artist small-caps label
  ctx.fillStyle = '#6A6256';
  ctx.font = '500 21px Inter, system-ui, sans-serif';
  ctx.fillText(artistName.toUpperCase(), 38, 66);

  // Title in serif (wrap neatly up to 2 lines)
  ctx.fillStyle = '#1C1B19';
  ctx.font = '500 44px "Cormorant Garamond", Georgia, serif';
  const words = work.title.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > w - 76 && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  lines.slice(0, 2).forEach((ln, idx) => {
    ctx.fillText(ln, 38, 128 + idx * 48);
  });

  const metaY = lines.length > 1 ? 236 : 204;
  // Thin editorial divider
  ctx.strokeStyle = '#C9BFAE';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(38, metaY - 26);
  ctx.lineTo(118, metaY - 26);
  ctx.stroke();

  // Medium & dimensions
  ctx.fillStyle = '#4E4942';
  ctx.font = '400 24px Inter, system-ui, sans-serif';
  ctx.fillText(work.medium, 38, metaY + 8);
  if (work.dimensions) {
    ctx.fillStyle = '#6A6256';
    ctx.font = '400 22px Inter, system-ui, sans-serif';
    ctx.fillText(work.dimensions, 38, metaY + 44);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Understated architectural series lettering painted cleanly onto the curved outer wall. */
function createSeriesSignageTexture(index: number, roomName: string): THREE.CanvasTexture {
  const w = 1024;
  const h = 192;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  const num = String(index + 1).padStart(2, '0');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Subtle bronze-taupe index number
  ctx.fillStyle = 'rgba(94, 85, 73, 0.72)';
  ctx.font = '500 24px Inter, system-ui, sans-serif';
  ctx.fillText(`${num}`, w * 0.5, 42);

  // Elegant thin hairline
  ctx.strokeStyle = 'rgba(94, 85, 73, 0.34)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(w * 0.5 - 32, 68);
  ctx.lineTo(w * 0.5 + 32, 68);
  ctx.stroke();

  // Architectural serif room name
  ctx.fillStyle = 'rgba(66, 60, 52, 0.78)';
  ctx.font = '400 66px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(roomName, w * 0.5, 126);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createOakFrameMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color('#BCA688'),
    roughness: 0.56,
    metalness: 0.02,
  });
}

function createDarkRevealMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color('#23201C'),
    roughness: 0.85,
    metalness: 0.0,
  });
}

function createMatboardMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color('#FAF8F3'),
    roughness: 0.92,
    metalness: 0.0,
  });
}

function buildFramedArtwork(
  work: Work,
  slot: ManifestSlot,
  texLoader: THREE.TextureLoader,
  shadowTex: THREE.CanvasTexture,
  washTex: THREE.CanvasTexture,
  oakMat: THREE.MeshStandardMaterial,
  revealMat: THREE.MeshStandardMaterial,
  matboardMat: THREE.MeshStandardMaterial,
  glazingMat: THREE.MeshStandardMaterial,
  maxAnisotropy: number,
  disposables: Array<{ dispose: () => void }>,
  onDirty?: () => void,
): PlacedArtwork {
  const isWatercolor = getMediumCategory(work.medium) === 'aquarelle';
  const ratio = work.ratio > 0 ? work.ratio : slot.width / Math.max(0.01, slot.height);

  // Use true physical size from manifest, clamped tastefully so small watercolors read nicely on the wall
  const rawW = slot.width;
  const rawH = rawW / ratio;
  const minDim = isWatercolor ? 0.58 : 0.72;
  const maxDim = 1.65;
  let scale = 1.0;
  if (Math.max(rawW, rawH) < minDim) scale = minDim / Math.max(rawW, rawH);
  if (Math.max(rawW, rawH) * scale > maxDim) scale = maxDim / Math.max(rawW, rawH);

  const artW = rawW * scale;
  const artH = rawH * scale;
  // Watercolors receive a generous archival passe-partout mat
  const matPad = isWatercolor ? Math.max(0.075, Math.min(0.11, Math.min(artW, artH) * 0.14)) : 0;
  const outerW = artW + matPad * 2;
  const outerH = artH + matPad * 2;
  const frameFace = isWatercolor ? 0.018 : 0.022;
  const frameDepth = isWatercolor ? 0.028 : 0.048;

  const group = new THREE.Group();
  group.name = `Artwork_${work.id}`;
  group.position.set(slot.position[0], slot.position[1], slot.position[2]);
  // Orient local +Z along the slot surface normal
  const n = new THREE.Vector3(slot.normal[0], slot.normal[1], slot.normal[2]).normalize();
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
  group.quaternion.copy(quat);

  // Bends a subdivided local quad cleanly onto the exact concentric curved wall radius
  // (eliminates vertical intersection seams on concave outer and convex inner walls!)
  const bendToSlotWall = (geo: THREE.PlaneGeometry, wallOffset: number) => {
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const R = slot.mountRadius;
    const isOuter = slot.surface === 'outer';
    const cleat = 0.048;
    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);
      const clampedX = Math.max(-R * 0.9, Math.min(R * 0.9, lx));
      const sag = R - Math.sqrt(R * R - clampedX * clampedX);
      // Outer concave wall curves forward (+Z) as |x| grows; inner convex curves back (-Z)
      const zCurve = isOuter ? -cleat + sag : -cleat - sag;
      pos.setZ(i, zCurve + wallOffset);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  };

  // 1) Soft radial drop shadow hugging the curved alabaster wall (zero GPU shadow cost, zero clipping)
  const shGeo = new THREE.PlaneGeometry(outerW + 0.56, outerH + 0.58, 12, 2);
  bendToSlotWall(shGeo, 0.015);
  const shMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.78,
  });
  const shMesh = new THREE.Mesh(shGeo, shMat);
  shMesh.position.set(0, -0.024, 0);
  group.add(shMesh);
  disposables.push(shGeo, shMat);

  // 2) Warm 3000K museum spotlight pool smoothly conforming to the curved wall
  const washSize = Math.max(outerW, outerH) + 2.5;
  const washGeo = new THREE.PlaneGeometry(washSize, washSize * 1.15, 20, 4);
  bendToSlotWall(washGeo, 0.009);
  const washMat = new THREE.MeshBasicMaterial({
    map: washTex,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    opacity: 0.34,
  });
  const washMesh = new THREE.Mesh(washGeo, washMat);
  washMesh.position.set(0, 0.52, 0);
  group.add(washMesh);
  disposables.push(washGeo, washMat);

  // 3) Invisible rear museum cleat + solid opaque backing panel (zero transparency from any angle!)
  const cleatGeo = new THREE.BoxGeometry(outerW * 0.78, outerH * 0.72, 0.034);
  const cleatMesh = new THREE.Mesh(cleatGeo, revealMat);
  cleatMesh.position.set(0, 0, -0.017);
  group.add(cleatMesh);
  disposables.push(cleatGeo);

  const backGeo = new THREE.BoxGeometry(outerW + frameFace * 2, outerH + frameFace * 2, 0.014);
  const backMesh = new THREE.Mesh(backGeo, revealMat);
  backMesh.position.set(0, 0, -0.005);
  group.add(backMesh);
  disposables.push(backGeo);

  // 4) Artwork canvas / paper texture (subtle inner crop on raw oil photos)
  const texUrl = getBestTextureUrl(work, 1200);
  const artGeo = new THREE.PlaneGeometry(artW, artH);
  if (!isWatercolor) {
    // 4.2% UV crop removes thin photographic table/frame edge slivers on raw oil photos
    const uv = artGeo.attributes.uv as THREE.BufferAttribute;
    const inset = 0.042;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(
        i,
        inset + uv.getX(i) * (1 - inset * 2),
        inset + uv.getY(i) * (1 - inset * 2),
      );
    }
    uv.needsUpdate = true;
  }

  const artMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#FFFFFF'),
    roughness: isWatercolor ? 0.94 : 0.68,
    metalness: 0.0,
    envMapIntensity: 0.14,
  });

  // Immediate LQIP texture fallback if present, replaced seamlessly by crisp 1200px WebP
  if (work.lqip) {
    texLoader.load(work.lqip, (t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      if (!artMat.map) {
        artMat.map = t;
        artMat.needsUpdate = true;
        onDirty?.();
      }
      disposables.push(t);
    });
  }

  texLoader.load(texUrl, (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(8, maxAnisotropy);
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    artMat.map = tex;
    artMat.needsUpdate = true;
    disposables.push(tex);
    onDirty?.();
  });

  const canvasZ = isWatercolor ? 0.008 : frameDepth * 0.66;
  const artMesh = new THREE.Mesh(artGeo, artMat);
  artMesh.position.set(0, 0, canvasZ);
  artMesh.userData = { workId: work.id };
  group.add(artMesh);
  disposables.push(artGeo, artMat);

  if (isWatercolor) {
    // Archival warm-white passe-partout mat behind/around the paper
    const matGeo = new THREE.BoxGeometry(outerW, outerH, 0.008);
    const matMesh = new THREE.Mesh(matGeo, matboardMat);
    matMesh.position.set(0, 0, 0.003);
    group.add(matMesh);
    disposables.push(matGeo);

    // Subtle anti-reflective museum glazing
    const glzGeo = new THREE.PlaneGeometry(outerW, outerH);
    const glzMesh = new THREE.Mesh(glzGeo, glazingMat);
    glzMesh.position.set(0, 0, frameDepth * 0.85);
    group.add(glzMesh);
    disposables.push(glzGeo);
  } else {
    // Dark recessed reveal gap of a museum floating shadow-box frame (caisse américaine)
    const gap = 0.009;
    const revGeo = new THREE.BoxGeometry(artW + gap * 2, artH + gap * 2, frameDepth * 0.62);
    const revMesh = new THREE.Mesh(revGeo, revealMat);
    revMesh.position.set(0, 0, frameDepth * 0.31);
    group.add(revMesh);
    disposables.push(revGeo);
  }

  // 5) Slender natural pale oak perimeter frame bars
  const revealPad = isWatercolor ? 0 : 0.009;
  const fw = outerW + revealPad * 2;
  const fh = outerH + revealPad * 2;
  const topBotGeo = new THREE.BoxGeometry(fw + frameFace * 2, frameFace, frameDepth);
  const sideGeo = new THREE.BoxGeometry(frameFace, fh, frameDepth);
  const fz = frameDepth * 0.5;

  const topBar = new THREE.Mesh(topBotGeo, oakMat);
  topBar.position.set(0, fh * 0.5 + frameFace * 0.5, fz);
  const botBar = new THREE.Mesh(topBotGeo, oakMat);
  botBar.position.set(0, -fh * 0.5 - frameFace * 0.5, fz);
  const leftBar = new THREE.Mesh(sideGeo, oakMat);
  leftBar.position.set(-fw * 0.5 - frameFace * 0.5, 0, fz);
  const rightBar = new THREE.Mesh(sideGeo, oakMat);
  rightBar.position.set(fw * 0.5 + frameFace * 0.5, 0, fz);
  group.add(topBar, botBar, leftBar, rightBar);
  disposables.push(topBotGeo, sideGeo);

  // 6) Physical museum wall cartel mounted cleanly beside the right lower frame edge
  const cartelW = 0.21;
  const cartelH = 0.132;
  const cartelX = fw * 0.5 + frameFace + 0.195;
  const cartelY = Math.max(-0.42, -fh * 0.36);
  const R = slot.mountRadius;
  const clampedCX = Math.max(-R * 0.9, Math.min(R * 0.9, cartelX));
  const cSag = R - Math.sqrt(R * R - clampedCX * clampedCX);
  const cWallZ = (slot.surface === 'outer' ? -0.048 + cSag : -0.048 - cSag) + 0.012;
  const cYaw = slot.surface === 'outer' ? -Math.asin(clampedCX / R) : Math.asin(clampedCX / R);

  const cartelTex = createCartelTexture(work, 'Eric Houvenagel');
  const cartelBackGeo = new THREE.BoxGeometry(cartelW, cartelH, 0.008);
  const cartelBackMat = new THREE.MeshStandardMaterial({ color: '#D2C9BA', roughness: 0.92, metalness: 0.0 });
  const cartelFaceMat = new THREE.MeshStandardMaterial({ map: cartelTex, roughness: 0.88, metalness: 0.0, envMapIntensity: 0.10 });
  const cartelMesh = new THREE.Mesh(cartelBackGeo, [
    cartelBackMat,
    cartelBackMat,
    cartelBackMat,
    cartelBackMat,
    cartelFaceMat,
    cartelBackMat,
  ]);
  cartelMesh.position.set(cartelX, cartelY, cWallZ + 0.004);
  cartelMesh.rotation.y = cYaw;
  group.add(cartelMesh);
  disposables.push(cartelTex, cartelBackGeo, cartelBackMat, cartelFaceMat);

  // Clean invisible hit mesh for effortless click/tap targeting (slightly larger for accessibility)
  const hitGeo = new THREE.PlaneGeometry(fw + 0.16, fh + 0.16);
  const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  const hitMesh = new THREE.Mesh(hitGeo, hitMat);
  hitMesh.position.set(0, 0, frameDepth + 0.01);
  hitMesh.userData = { workId: work.id };
  group.add(hitMesh);
  disposables.push(hitGeo, hitMat);

  return {
    work,
    slot,
    displayWidth: fw + frameFace * 2,
    displayHeight: fh + frameFace * 2,
    artWidth: artW,
    artHeight: artH,
    group,
    hitMesh,
  };
}

function buildOliveFoliage(
  scene: THREE.Scene,
  manifest: RotundaManifest,
  disposables: Array<{ dispose: () => void }>,
): (timeSec: number) => void {
  const anchors = manifest.oliveAnchors;
  if (!anchors || anchors.length === 0) return () => {};

  const sprigTex = createOliveSprigTexture();
  // Lightweight 2-triangle botanical leaf card (pivot near stem base) for silky mobile & WebGL FPS
  const cardGeo = new THREE.PlaneGeometry(0.48, 0.48, 1, 1);
  cardGeo.translate(0, 0.14, 0);

  const leafMat = new THREE.MeshLambertMaterial({
    map: sprigTex,
    alphaTest: 0.45,
    side: THREE.DoubleSide,
  });
  disposables.push(sprigTex, cardGeo, leafMat);

  // Group anchors by tree id for graceful independent breeze sway (only 2 draw calls!)
  const byTree = new Map<number, typeof anchors>();
  for (const a of anchors) {
    const arr = byTree.get(a.tree) ?? [];
    arr.push(a);
    byTree.set(a.tree, arr);
  }

  const canopyGroups: Array<{ group: THREE.Group; phase: number }> = [];
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  const palette = ['#E4E8DA', '#CFD9C3', '#BCC8B0', '#DCE2D1', '#AEBC9F'];

  byTree.forEach((treeAnchors, treeId) => {
    const rng = mulberry32(treeId * 7919 + 42);
    // Compute canopy pivot centroid so sway bends gracefully above the trunk
    const cx = treeAnchors.reduce((s, a) => s + a.pos[0], 0) / treeAnchors.length;
    const cy = treeAnchors.reduce((s, a) => s + a.pos[1], 0) / treeAnchors.length - 0.18;
    const cz = treeAnchors.reduce((s, a) => s + a.pos[2], 0) / treeAnchors.length;

    const treeGroup = new THREE.Group();
    treeGroup.name = `OliveCanopy_${treeId}`;
    treeGroup.position.set(cx, cy, cz);

    const sprigsPerAnchor = 3;
    const total = treeAnchors.length * sprigsPerAnchor;
    const inst = new THREE.InstancedMesh(cardGeo, leafMat, total);

    let idx = 0;
    for (const anchor of treeAnchors) {
      const [ax, ay, az] = anchor.pos;
      const spread = anchor.radius;
      for (let k = 0; k < sprigsPerAnchor; k++) {
        const phi = (k / sprigsPerAnchor) * Math.PI * 2 + rng() * 0.85;
        const elev = (rng() - 0.28) * 1.05;
        const r = spread * (0.14 + rng() * 0.56);
        const lx = ax - cx + Math.cos(phi) * Math.cos(elev) * r;
        const ly = ay - cy + Math.sin(elev) * r * 0.65;
        const lz = az - cz + Math.sin(phi) * Math.cos(elev) * r;

        dummy.position.set(lx, ly, lz);
        // Fan sprigs organically outward & upward like real olive boughs
        dummy.rotation.order = 'YXZ';
        dummy.rotation.y = phi + (rng() - 0.5) * 1.1;
        dummy.rotation.x = 0.26 + rng() * 0.82;
        dummy.rotation.z = (rng() - 0.5) * 0.55;
        const sc = (0.78 + rng() * 0.44) * (anchor.scale ?? 1.0);
        dummy.scale.set(sc, sc * (0.94 + rng() * 0.16), sc);
        dummy.updateMatrix();
        inst.setMatrixAt(idx, dummy.matrix);

        tint.set(palette[Math.floor(rng() * palette.length)]);
        inst.setColorAt(idx, tint);
        idx++;
      }
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    treeGroup.add(inst);
    scene.add(treeGroup);
    canopyGroups.push({ group: treeGroup, phase: treeId * 1.7 });
  });

  return (timeSec: number) => {
    for (const c of canopyGroups) {
      c.group.rotation.z = Math.sin(timeSec * 0.55 + c.phase) * 0.008;
      c.group.rotation.x = Math.cos(timeSec * 0.42 + c.phase) * 0.006;
    }
  };
}

function buildSeriesSignage(
  scene: THREE.Scene,
  manifest: RotundaManifest,
  disposables: Array<{ dispose: () => void }>,
) {
  const R = manifest.rOuter;
  const signW = 2.40;
  const signH = 0.45;
  // Lowered to 2.68m so architectural series titles stay cleanly in view on both desktop and portrait mobile
  const signY = 2.68;

  manifest.rooms.forEach((room, index) => {
    const a = room.startAngle;
    const tex = createSeriesSignageTexture(index, room.name);
    const geo = new THREE.PlaneGeometry(signW, signH, 16, 1);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);
      const clampedX = Math.max(-R * 0.9, Math.min(R * 0.9, lx));
      const sag = R - Math.sqrt(R * R - clampedX * clampedX);
      pos.setZ(i, sag + 0.016);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();

    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      opacity: 0.92,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = `SeriesSign_${room.id}`;
    mesh.position.set(R * Math.cos(a), signY, -R * Math.sin(a));
    const n = new THREE.Vector3(-Math.cos(a), 0, Math.sin(a)).normalize();
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
    scene.add(mesh);
    disposables.push(tex, geo, mat);
  });
}

export async function createRotundaScene(
  container: HTMLElement,
  manifest: RotundaManifest,
  works: Work[],
  onProgress?: (pct: number) => void,
  onDirty?: () => void,
): Promise<GallerySceneHandle> {
  const disposables: Array<{ dispose: () => void }> = [];

  const width = container.clientWidth || window.innerWidth;
  const height = container.clientHeight || window.innerHeight;

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#EFEAE1');
  scene.fog = new THREE.Fog('#EFEAE1', 26, 56);

  const aspect = width / Math.max(1, height);
  const camera = new THREE.PerspectiveCamera(aspect < 0.85 ? 58 : 48, aspect, 0.15, 85);

  // Subtle neutral interior environment reflection (for warm oak sheen, bronze track, ceramics & watercolor glass)
  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envRT = pmrem.fromScene(roomEnv, 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.26;
  roomEnv.dispose();
  pmrem.dispose();
  disposables.push(envRT);

  // Soft warm gallery daylight rig for dynamic artworks, olive foliage, cartels & oak frames
  const hemi = new THREE.HemisphereLight('#FFF8EC', '#E3D6C3', 1.18);
  scene.add(hemi);

  const keyDir = new THREE.DirectionalLight('#FFF1D6', 0.68);
  keyDir.position.set(4, 7, 3);
  scene.add(keyDir);

  // One lightweight dynamic warm 3000K museum spotlight gliding onto the focused artwork
  const activeSpot = new THREE.SpotLight('#FFF0D4', 6.5, 9.5, Math.PI / 5.4, 0.72, 1.4);
  const activeSpotTarget = new THREE.Object3D();
  scene.add(activeSpot);
  scene.add(activeSpotTarget);
  activeSpot.target = activeSpotTarget;

  const texLoader = new THREE.TextureLoader();
  const gltfLoader = new GLTFLoader();
  const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();

  onProgress?.(10);

  // Load compressed architectural shell + baked Day lightmap in parallel
  const [gltf, lightmapTex] = await Promise.all([
    new Promise<import('three/examples/jsm/loaders/GLTFLoader.js').GLTF>((resolve, reject) => {
      gltfLoader.load(
        withBase(manifest.assets.glb.replace(/^\//, '')),
        (res) => {
          onProgress?.(72);
          resolve(res);
        },
        (evt) => {
          if (evt.total > 0) {
            onProgress?.(10 + Math.round((evt.loaded / evt.total) * 58));
          }
        },
        reject,
      );
    }),
    new Promise<THREE.Texture>((resolve, reject) => {
      texLoader.load(
        withBase(manifest.assets.lightmapDay.replace(/^\//, '')),
        (tex) => {
          tex.flipY = false;
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.channel = 1; // TEXCOORD_1 (LightmapUV)
          tex.wrapS = THREE.ClampToEdgeWrapping;
          tex.wrapT = THREE.ClampToEdgeWrapping;
          tex.minFilter = THREE.LinearFilter;
          tex.magFilter = THREE.LinearFilter;
          resolve(tex);
        },
        undefined,
        reject,
      );
    }),
  ]);
  disposables.push(lightmapTex);

  let floorMesh: THREE.Mesh | null = null;
  const root = gltf.scene;
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const mat = obj.material as THREE.MeshStandardMaterial;
    const hasUV1 = Boolean(obj.geometry.getAttribute('uv1'));
    const lower = obj.name.toLowerCase();

    if (lower.includes('covelight')) {
      const coveMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#FFFBF2') });
      obj.material = coveMat;
      disposables.push(coveMat);
      return;
    }

    if (lower.includes('spotlenses')) {
      const lensMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#FFF5DF') });
      obj.material = lensMat;
      disposables.push(lensMat);
      return;
    }

    if (lower.includes('floor') || lower.includes('loungerug')) {
      if (lower.includes('floor')) floorMesh = obj;
    }

    if (mat && hasUV1) {
      const isFloor = lower.includes('floor');
      const isRug = lower.includes('loungerug') || lower.includes('courtyardrug');
      const isCeramic = lower.includes('ceramic') || lower.includes('budvase');
      const isPebble = lower.includes('pebbles');
      const isSkirting = lower.includes('skirting');
      const isTrack = lower.includes('spottrim');
      const isWall =
        lower.includes('wall') ||
        lower.includes('drum') ||
        lower.includes('arc') ||
        lower.includes('ceiling');
      const tuned = mat.clone();
      tuned.lightMap = lightmapTex;
      // Preserve true cove gradients, rich warm oiled oak depth, natural skirting, and discreet matte-white spots
      tuned.lightMapIntensity = isFloor
        ? Math.PI * 0.88
        : isSkirting
          ? Math.PI * 0.96
          : isRug
            ? Math.PI * 0.90
            : isTrack
              ? Math.PI * 0.92
              : isWall
                ? Math.PI * 0.98
                : Math.PI * 0.94;
      tuned.envMapIntensity = isFloor
        ? 0.38
        : isTrack
          ? 0.24
          : isSkirting
            ? 0.14
            : isCeramic
              ? 0.34
              : isRug || isPebble
                ? 0.08
                : 0.16;
      if (tuned.map) tuned.map.anisotropy = Math.min(8, maxAnisotropy);
      if (tuned.normalMap) tuned.normalMap.anisotropy = Math.min(4, maxAnisotropy);
      obj.material = tuned;
      disposables.push(tuned);
    } else if (mat) {
      // Olive trunks keep rich natural bark shading
      const cloned = mat.clone();
      cloned.envMapIntensity = 0.18;
      obj.material = cloned;
      disposables.push(cloned);
    }
    disposables.push(obj.geometry);
  });
  scene.add(root);

  // Mount lush realistic botanical olive canopies directly onto sculpted Blender branch tips
  const updateFoliage = buildOliveFoliage(scene, manifest, disposables);

  // Mount understated architectural series lettering curved onto the outer alabaster wall
  buildSeriesSignage(scene, manifest, disposables);

  onProgress?.(85);

  // Shared artwork materials & feathered shadow/wash sprites
  const shadowTex = createSoftShadowTexture();
  const washTex = createSpotlightWashTexture();
  const oakMat = createOakFrameMaterial();
  const revealMat = createDarkRevealMaterial();
  const matboardMat = createMatboardMaterial();
  const glazingMat = new THREE.MeshStandardMaterial({
    color: '#FFFFFF',
    transparent: true,
    opacity: 0.05,
    roughness: 0.12,
    metalness: 0.0,
    depthWrite: false,
  });
  disposables.push(shadowTex, washTex, oakMat, revealMat, matboardMat, glazingMat);

  // Map works dynamically onto manifest slots (works seamlessly even if works are edited in CMS!)
  const worksById = new Map(works.map((w) => [w.id, w]));
  const placed: PlacedArtwork[] = [];
  const usedIds = new Set<string>();

  for (const slot of manifest.slots) {
    let work = worksById.get(slot.workId);
    if (!work) {
      work =
        works.find((w) => !usedIds.has(w.id) && w.room === slot.room) ??
        works.find((w) => !usedIds.has(w.id));
    }
    if (!work || usedIds.has(work.id)) continue;
    usedIds.add(work.id);

    const item = buildFramedArtwork(
      work,
      slot,
      texLoader,
      shadowTex,
      washTex,
      oakMat,
      revealMat,
      matboardMat,
      glazingMat,
      maxAnisotropy,
      disposables,
      onDirty,
    );
    scene.add(item.group);
    placed.push(item);
  }

  // Crisp Matterport-style click/tap-to-walk destination ring (slate blue accent #33566E)
  const markerGeo = new THREE.RingGeometry(0.18, 0.26, 40);
  markerGeo.rotateX(-Math.PI / 2);
  const markerMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#33566E'),
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const floorMarker = new THREE.Mesh(markerGeo, markerMat);
  floorMarker.position.set(0, 0.016, 0);
  scene.add(floorMarker);
  disposables.push(markerGeo, markerMat);

  onProgress?.(100);

  const resize = (w: number, h: number) => {
    const sw = Math.max(1, w);
    const sh = Math.max(1, h);
    const nextAspect = sw / sh;
    camera.fov = nextAspect < 0.85 ? 58 : 48;
    camera.aspect = nextAspect;
    camera.updateProjectionMatrix();
    renderer.setSize(sw, sh);
  };

  const render = () => {
    renderer.render(scene, camera);
  };

  const dispose = () => {
    for (const d of disposables) {
      try {
        d.dispose();
      } catch {
        // ignore double dispose
      }
    }
    renderer.dispose();
    if (renderer.domElement.parentElement === container) {
      container.removeChild(renderer.domElement);
    }
  };

  return {
    scene,
    camera,
    renderer,
    placed,
    floorMesh,
    pickables: placed.map((p) => p.hitMesh),
    floorMarker,
    activeSpot,
    activeSpotTarget,
    updateFoliage,
    resize,
    render,
    dispose,
  };
}
