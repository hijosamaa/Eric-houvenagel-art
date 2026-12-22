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
  resize: (width: number, height: number) => void;
  render: () => void;
  dispose: () => void;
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
  glazingMat: THREE.MeshPhysicalMaterial,
  maxAnisotropy: number,
  disposables: Array<{ dispose: () => void }>,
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
    group,
    hitMesh,
  };
}

export async function createRotundaScene(
  container: HTMLElement,
  manifest: RotundaManifest,
  works: Work[],
  onProgress?: (pct: number) => void,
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

  const camera = new THREE.PerspectiveCamera(58, width / Math.max(1, height), 0.15, 85);

  // Subtle neutral interior environment reflection (for warm oak sheen, bronze track & watercolor glass)
  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envRT = pmrem.fromScene(roomEnv, 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.26;
  roomEnv.dispose();
  pmrem.dispose();
  disposables.push(envRT);

  // Soft warm gallery daylight rig for dynamic artworks, olive foliage & oak frames
  const hemi = new THREE.HemisphereLight('#FFF8EC', '#E3D6C3', 1.15);
  scene.add(hemi);

  const keyDir = new THREE.DirectionalLight('#FFF1D6', 0.65);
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

    if (lower.includes('floor')) {
      floorMesh = obj;
    }

    if (mat && hasUV1) {
      const isFloor = lower.includes('floor');
      const isGap = lower.includes('base');
      const isTrack = lower.includes('spottrim') || lower.includes('ceilingtrack');
      const isWall = lower.includes('wall') || lower.includes('arc') || lower.includes('ceiling');
      const tuned = mat.clone();
      tuned.lightMap = lightmapTex;
      // Preserve true cove gradients, sunlit floor warmth, and soft shadows of trees/benches
      tuned.lightMapIntensity = isGap
        ? 1.5
        : isFloor
          ? Math.PI * 0.92
          : isTrack
            ? 1.05
            : isWall
              ? Math.PI * 0.98
              : Math.PI * 0.95;
      tuned.envMapIntensity = isFloor ? 0.34 : isTrack ? 0.55 : 0.16;
      if (tuned.map) tuned.map.anisotropy = Math.min(8, maxAnisotropy);
      if (tuned.normalMap) tuned.normalMap.anisotropy = Math.min(4, maxAnisotropy);
      obj.material = tuned;
      disposables.push(tuned);
    } else if (mat) {
      // Olive trunks & foliage keep warm natural shading
      const cloned = mat.clone();
      cloned.envMapIntensity = 0.18;
      obj.material = cloned;
      disposables.push(cloned);
    }
    disposables.push(obj.geometry);
  });
  scene.add(root);

  onProgress?.(85);

  // Shared artwork materials & feathered shadow/wash sprites
  const shadowTex = createSoftShadowTexture();
  const washTex = createSpotlightWashTexture();
  const oakMat = createOakFrameMaterial();
  const revealMat = createDarkRevealMaterial();
  const matboardMat = createMatboardMaterial();
  const glazingMat = new THREE.MeshPhysicalMaterial({
    color: '#FFFFFF',
    transparent: true,
    opacity: 0.06,
    roughness: 0.12,
    metalness: 0.0,
    reflectivity: 0.45,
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
      // Fallback: assign first unassigned work from the same room, or any unassigned work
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
    );
    scene.add(item.group);
    placed.push(item);
  }

  // Subtle click-to-walk floor marker ring (slate blue accent #33566E)
  const markerGeo = new THREE.RingGeometry(0.16, 0.21, 36);
  markerGeo.rotateX(-Math.PI / 2);
  const markerMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#33566E'),
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const floorMarker = new THREE.Mesh(markerGeo, markerMat);
  floorMarker.position.set(0, 0.012, 0);
  scene.add(floorMarker);
  disposables.push(markerGeo, markerMat);

  onProgress?.(100);

  const resize = (w: number, h: number) => {
    const sw = Math.max(1, w);
    const sh = Math.max(1, h);
    camera.aspect = sw / sh;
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
    resize,
    render,
    dispose,
  };
}
