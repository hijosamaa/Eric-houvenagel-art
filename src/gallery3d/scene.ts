import * as THREE from 'three';
import {
  DOOR_HEIGHT,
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
  dispose: () => void;
}

function makeOakFloorTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#E1D5C3';
  ctx.fillRect(0, 0, w, h);

  const planks = 8;
  const pw = w / planks;
  let seed = 42;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < planks; i++) {
    const shade = Math.round((rand() - 0.5) * 14);
    const r = Math.min(255, Math.max(0, 224 + shade));
    const g = Math.min(255, Math.max(0, 211 + shade));
    const b = Math.min(255, Math.max(0, 191 + shade));
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(i * pw, 0, pw, h);

    // Soft wood grain lines
    ctx.strokeStyle = `rgba(148, 128, 102, ${0.06 + rand() * 0.08})`;
    ctx.lineWidth = 1;
    for (let s = 0; s < 14; s++) {
      const lx = i * pw + rand() * pw;
      ctx.beginPath();
      ctx.moveTo(lx, 0);
      ctx.bezierCurveTo(
        lx + (rand() - 0.5) * 4,
        h * 0.33,
        lx + (rand() - 0.5) * 4,
        h * 0.66,
        lx,
        h,
      );
      ctx.stroke();
    }

    // Staggered horizontal plank seam
    const cutY = Math.round((rand() * 0.65 + 0.18) * h);
    ctx.fillStyle = 'rgba(130, 110, 88, 0.28)';
    ctx.fillRect(i * pw, cutY, pw, 1.5);

    // Vertical seam
    ctx.fillStyle = 'rgba(130, 110, 88, 0.3)';
    ctx.fillRect(i * pw, 0, 1.5, h);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

function makePlasterTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#F7F3EC';
  ctx.fillRect(0, 0, size, size);

  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 4200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const alpha = 0.015 + rand() * 0.02;
    ctx.fillStyle = rand() > 0.5 ? `rgba(180,168,150,${alpha})` : `rgba(255,255,255,${alpha})`;
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  return tex;
}

function makeWallLabelTexture(placed: PlacedWork): THREE.CanvasTexture {
  const cw = 512;
  const ch = 220;
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#FFFDF9';
  ctx.fillRect(0, 0, cw, ch);

  ctx.strokeStyle = '#CFC4B3';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, cw - 8, ch - 8);

  ctx.fillStyle = '#14171B';
  ctx.font = '600 36px Georgia, serif';
  ctx.textBaseline = 'top';
  const title =
    placed.work.title.length > 24 ? `${placed.work.title.slice(0, 23)}…` : placed.work.title;
  ctx.fillText(title, 28, 30);

  ctx.fillStyle = '#3D3831';
  ctx.font = '500 24px system-ui, sans-serif';
  ctx.fillText(placed.work.medium, 28, 92);

  const dims = [
    placed.work.year > 0 ? String(placed.work.year) : '',
    placed.work.dimensions,
  ]
    .filter(Boolean)
    .join('  ·  ');
  if (dims) {
    ctx.fillStyle = '#1E4057';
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

  ctx.fillStyle = '#F7F3EC';
  ctx.fillRect(0, 0, cw, ch);

  ctx.fillStyle = '#2E526B';
  ctx.font = '500 22px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(subtitle.toUpperCase(), cw / 2, 48);

  ctx.fillStyle = '#1D2126';
  ctx.font = '500 54px Georgia, serif';
  ctx.fillText(title, cw / 2, 114);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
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
  renderer.setSize(canvas.clientWidth || window.innerWidth, canvas.clientHeight || window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#F2EDE4');
  scene.fog = new THREE.Fog('#F2EDE4', 24, 58);

  const camera = new THREE.PerspectiveCamera(
    50,
    (canvas.clientWidth || window.innerWidth) / Math.max(1, canvas.clientHeight || window.innerHeight),
    0.1,
    80,
  );
  camera.rotation.order = 'YXZ';

  // Soft contemporary gallery lighting
  const hemi = new THREE.HemisphereLight('#FFFDF8', '#D8CFC0', 1.35);
  hemi.position.set(0, WALL_HEIGHT + 2, -layout.totalLength / 2);
  scene.add(hemi);

  const ambient = new THREE.AmbientLight('#FFFFFF', 0.35);
  scene.add(ambient);

  const keyLight = new THREE.DirectionalLight('#FFFBF2', 0.85);
  keyLight.position.set(4, 9, 4);
  scene.add(keyLight);

  // Materials
  const floorTex = makeOakFloorTexture();
  floorTex.repeat.set(ROOM_WIDTH / 2.2, Math.max(4, layout.totalLength / 2.2));
  const wallTex = makePlasterTexture();

  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    roughness: 0.78,
    metalness: 0.02,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    map: wallTex,
    color: '#FAF7F2',
    roughness: 0.94,
    metalness: 0.0,
  });
  const ceilingMat = new THREE.MeshStandardMaterial({
    color: '#FAF8F4',
    roughness: 0.96,
    metalness: 0.0,
  });
  const skylightMat = new THREE.MeshBasicMaterial({
    color: '#FFFFFF',
  });
  const baseboardMat = new THREE.MeshStandardMaterial({
    color: '#C7B8A1',
    roughness: 0.65,
    metalness: 0.02,
  });
  const oakFrameMat = new THREE.MeshStandardMaterial({
    color: '#A78A68',
    roughness: 0.58,
    metalness: 0.04,
  });
  const darkFrameMat = new THREE.MeshStandardMaterial({
    color: '#3B3631',
    roughness: 0.52,
    metalness: 0.06,
  });
  const matBoardMat = new THREE.MeshStandardMaterial({
    color: '#FFFEFC',
    roughness: 0.92,
    metalness: 0.0,
  });
  const benchWoodMat = new THREE.MeshStandardMaterial({
    color: '#B89B78',
    roughness: 0.62,
    metalness: 0.03,
  });
  const benchLegMat = new THREE.MeshStandardMaterial({
    color: '#2A2E33',
    roughness: 0.45,
    metalness: 0.25,
  });

  const disposables: { dispose: () => void }[] = [
    floorTex,
    wallTex,
    floorMat,
    wallMat,
    ceilingMat,
    skylightMat,
    baseboardMat,
    oakFrameMat,
    darkFrameMat,
    matBoardMat,
    benchWoodMat,
    benchLegMat,
  ];

  const halfW = ROOM_WIDTH / 2;

  // Build rooms
  layout.rooms.forEach((room) => {
    const { zStart, zEnd, length, centerZ } = room;

    // Floor
    const floorGeo = new THREE.PlaneGeometry(ROOM_WIDTH, length + WALL_THICKNESS);
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, centerZ - WALL_THICKNESS / 2);
    floor.receiveShadow = true;
    scene.add(floor);
    disposables.push(floorGeo);

    // Ceiling
    const ceilGeo = new THREE.PlaneGeometry(ROOM_WIDTH, length + WALL_THICKNESS);
    const ceil = new THREE.Mesh(ceilGeo, ceilingMat);
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(0, WALL_HEIGHT, centerZ - WALL_THICKNESS / 2);
    scene.add(ceil);
    disposables.push(ceilGeo);

    // Recessed luminous skylight panel
    const skyW = 2.6;
    const skyL = Math.max(3.6, length - 2.6);
    const skyGeo = new THREE.PlaneGeometry(skyW, skyL);
    const sky = new THREE.Mesh(skyGeo, skylightMat);
    sky.rotation.x = Math.PI / 2;
    sky.position.set(0, WALL_HEIGHT - 0.02, centerZ);
    scene.add(sky);
    disposables.push(skyGeo);

    // Subtle skylight border trim
    const trimGeo = new THREE.BoxGeometry(skyW + 0.16, 0.06, skyL + 0.16);
    const trimMat = new THREE.MeshStandardMaterial({ color: '#E8E2D7', roughness: 0.9 });
    const trim = new THREE.Mesh(trimGeo, trimMat);
    trim.position.set(0, WALL_HEIGHT + 0.01, centerZ);
    scene.add(trim);
    disposables.push(trimGeo, trimMat);

    // Overhead soft point light inside each room
    const roomLight = new THREE.PointLight('#FFFDF7', 14, length * 1.9, 1.35);
    roomLight.position.set(0, WALL_HEIGHT - 0.6, centerZ);
    scene.add(roomLight);

    // Side walls
    const sideGeo = new THREE.BoxGeometry(WALL_THICKNESS, WALL_HEIGHT, length + WALL_THICKNESS);
    const leftWall = new THREE.Mesh(sideGeo, wallMat);
    leftWall.position.set(-halfW - WALL_THICKNESS / 2, WALL_HEIGHT / 2, centerZ - WALL_THICKNESS / 2);
    scene.add(leftWall);

    const rightWall = new THREE.Mesh(sideGeo, wallMat);
    rightWall.position.set(halfW + WALL_THICKNESS / 2, WALL_HEIGHT / 2, centerZ - WALL_THICKNESS / 2);
    scene.add(rightWall);
    disposables.push(sideGeo);

    // Oak baseboards
    const baseGeo = new THREE.BoxGeometry(0.03, 0.12, length);
    const lb = new THREE.Mesh(baseGeo, baseboardMat);
    lb.position.set(-halfW + 0.015, 0.06, centerZ);
    scene.add(lb);
    const rb = new THREE.Mesh(baseGeo, baseboardMat);
    rb.position.set(halfW - 0.015, 0.06, centerZ);
    scene.add(rb);
    disposables.push(baseGeo);

    // Entrance south wall (room 0)
    if (room.hasFrontWall) {
      const fGeo = new THREE.BoxGeometry(ROOM_WIDTH + WALL_THICKNESS * 2, WALL_HEIGHT, WALL_THICKNESS);
      const frontWall = new THREE.Mesh(fGeo, wallMat);
      frontWall.position.set(0, WALL_HEIGHT / 2, zStart + WALL_THICKNESS / 2);
      scene.add(frontWall);
      disposables.push(fGeo);

      const fBaseGeo = new THREE.BoxGeometry(ROOM_WIDTH, 0.12, 0.03);
      const fb = new THREE.Mesh(fBaseGeo, baseboardMat);
      fb.position.set(0, 0.06, zStart - 0.015);
      scene.add(fb);
      disposables.push(fBaseGeo);
    }

    // Partition wall with centered portal OR closing back wall
    if (room.hasBackWall) {
      const bGeo = new THREE.BoxGeometry(ROOM_WIDTH + WALL_THICKNESS * 2, WALL_HEIGHT, WALL_THICKNESS);
      const backWall = new THREE.Mesh(bGeo, wallMat);
      backWall.position.set(0, WALL_HEIGHT / 2, zEnd - WALL_THICKNESS / 2);
      scene.add(backWall);
      disposables.push(bGeo);

      const bBaseGeo = new THREE.BoxGeometry(ROOM_WIDTH, 0.12, 0.03);
      const bb = new THREE.Mesh(bBaseGeo, baseboardMat);
      bb.position.set(0, 0.06, zEnd + 0.015);
      scene.add(bb);
      disposables.push(bBaseGeo);

      // Subtle closing wall signature
      const signTex = makeRoomSignTexture('Eric Houvenagel', 'Fin de la visite');
      const signMat = new THREE.MeshBasicMaterial({ map: signTex });
      const signGeo = new THREE.PlaneGeometry(2.6, 0.54);
      const signMesh = new THREE.Mesh(signGeo, signMat);
      signMesh.position.set(0, 2.0, zEnd + 0.012);
      scene.add(signMesh);
      disposables.push(signTex, signMat, signGeo);
    } else {
      const sideW = (ROOM_WIDTH - DOOR_WIDTH) / 2;
      const pillarGeo = new THREE.BoxGeometry(sideW, WALL_HEIGHT, WALL_THICKNESS);
      const leftPillar = new THREE.Mesh(pillarGeo, wallMat);
      leftPillar.position.set(-halfW + sideW / 2, WALL_HEIGHT / 2, zEnd - WALL_THICKNESS / 2);
      scene.add(leftPillar);
      const rightPillar = new THREE.Mesh(pillarGeo, wallMat);
      rightPillar.position.set(halfW - sideW / 2, WALL_HEIGHT / 2, zEnd - WALL_THICKNESS / 2);
      scene.add(rightPillar);
      disposables.push(pillarGeo);

      const lintelH = WALL_HEIGHT - DOOR_HEIGHT;
      const lintelGeo = new THREE.BoxGeometry(DOOR_WIDTH, lintelH, WALL_THICKNESS);
      const lintel = new THREE.Mesh(lintelGeo, wallMat);
      lintel.position.set(0, DOOR_HEIGHT + lintelH / 2, zEnd - WALL_THICKNESS / 2);
      scene.add(lintel);
      disposables.push(lintelGeo);

      // Thin oak door frame trim
      const doorFrameGeo = new THREE.BoxGeometry(0.05, DOOR_HEIGHT, WALL_THICKNESS + 0.02);
      const dfL = new THREE.Mesh(doorFrameGeo, baseboardMat);
      dfL.position.set(-DOOR_WIDTH / 2 + 0.025, DOOR_HEIGHT / 2, zEnd - WALL_THICKNESS / 2);
      scene.add(dfL);
      const dfR = new THREE.Mesh(doorFrameGeo, baseboardMat);
      dfR.position.set(DOOR_WIDTH / 2 - 0.025, DOOR_HEIGHT / 2, zEnd - WALL_THICKNESS / 2);
      scene.add(dfR);
      disposables.push(doorFrameGeo);

      // Next room title above the portal
      const nextRoom = layout.rooms[room.index + 1];
      if (nextRoom) {
        const signTex = makeRoomSignTexture(
          nextRoom.meta.name,
          `Salle ${String(nextRoom.index + 1).padStart(2, '0')}`,
        );
        const signMat = new THREE.MeshBasicMaterial({ map: signTex });
        const signGeo = new THREE.PlaneGeometry(1.9, 0.4);
        const signMesh = new THREE.Mesh(signGeo, signMat);
        signMesh.position.set(0, DOOR_HEIGHT + lintelH * 0.5, zEnd + 0.012);
        scene.add(signMesh);
        disposables.push(signTex, signMat, signGeo);
      }
    }

    // Minimalist oak bench in center of larger rooms
    if (room.hasBench) {
      const benchGroup = new THREE.Group();
      const seatGeo = new THREE.BoxGeometry(1.15, 0.07, 2.3);
      const seat = new THREE.Mesh(seatGeo, benchWoodMat);
      seat.position.y = 0.45;
      seat.castShadow = true;
      seat.receiveShadow = true;
      benchGroup.add(seat);

      const legGeo = new THREE.BoxGeometry(0.95, 0.42, 0.08);
      const leg1 = new THREE.Mesh(legGeo, benchLegMat);
      leg1.position.set(0, 0.21, -0.82);
      const leg2 = new THREE.Mesh(legGeo, benchLegMat);
      leg2.position.set(0, 0.21, 0.82);
      benchGroup.add(leg1, leg2);

      // Subtle contact shadow plane underneath bench
      const shadowGeo = new THREE.PlaneGeometry(1.38, 2.52);
      const shadowMat = new THREE.MeshBasicMaterial({
        color: '#2A241C',
        transparent: true,
        opacity: 0.09,
        depthWrite: false,
      });
      const shadow = new THREE.Mesh(shadowGeo, shadowMat);
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.005;
      benchGroup.add(shadow);

      benchGroup.position.set(0, 0, centerZ);
      scene.add(benchGroup);
      disposables.push(seatGeo, legGeo, shadowGeo, shadowMat);
    }
  });

  // Build framed artworks + museum labels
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
    const frameThick = isWater ? 0.032 : 0.042;
    const frameDepth = 0.045;
    const frameMat = isWater ? oakFrameMat : darkFrameMat;

    // Soft wall drop shadow behind the frame
    const dropGeo = new THREE.PlaneGeometry(innerW + frameThick * 2 + 0.08, innerH + frameThick * 2 + 0.08);
    const dropMat = new THREE.MeshBasicMaterial({
      color: '#1D1A16',
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
    });
    const drop = new THREE.Mesh(dropGeo, dropMat);
    drop.position.set(0.02, -0.025, 0.003);
    group.add(drop);
    disposables.push(dropGeo, dropMat);

    // Outer frame rails
    const topGeo = new THREE.BoxGeometry(innerW + frameThick * 2, frameThick, frameDepth);
    const sideGeo = new THREE.BoxGeometry(frameThick, innerH, frameDepth);

    const topRail = new THREE.Mesh(topGeo, frameMat);
    topRail.position.set(0, innerH / 2 + frameThick / 2, frameDepth / 2);
    const bottomRail = new THREE.Mesh(topGeo, frameMat);
    bottomRail.position.set(0, -innerH / 2 - frameThick / 2, frameDepth / 2);
    const leftRail = new THREE.Mesh(sideGeo, frameMat);
    leftRail.position.set(-innerW / 2 - frameThick / 2, 0, frameDepth / 2);
    const rightRail = new THREE.Mesh(sideGeo, frameMat);
    rightRail.position.set(innerW / 2 + frameThick / 2, 0, frameDepth / 2);
    group.add(topRail, bottomRail, leftRail, rightRail);
    disposables.push(topGeo, sideGeo);

    // White passe-partout backing for watercolors
    if (isWater) {
      const matGeo = new THREE.PlaneGeometry(innerW, innerH);
      const matMesh = new THREE.Mesh(matGeo, matBoardMat);
      matMesh.position.z = 0.02;
      group.add(matMesh);
      disposables.push(matGeo);
    }

    // Canvas / artwork mesh
    const artGeo = new THREE.PlaneGeometry(p.width, p.height);
    const artMat = new THREE.MeshStandardMaterial({
      color: '#EDE7DC',
      roughness: isWater ? 0.88 : 0.62,
      metalness: 0.0,
    });
    const artMesh = new THREE.Mesh(artGeo, artMat);
    artMesh.position.z = isWater ? 0.026 : 0.032;
    artMesh.userData.workIndex = p.index;
    group.add(artMesh);
    paintingMeshes.push({ placed: p, mesh: artMesh });
    disposables.push(artGeo, artMat);

    // Museum wall label right next to bottom corner
    const labelTex = makeWallLabelTexture(p);
    const labelMat = new THREE.MeshBasicMaterial({ map: labelTex });
    const labelGeo = new THREE.PlaneGeometry(0.32, 0.138);
    const labelMesh = new THREE.Mesh(labelGeo, labelMat);
    labelMesh.position.set(
      innerW / 2 + frameThick + 0.24,
      -innerH / 2 + 0.12,
      0.012,
    );
    group.add(labelMesh);
    disposables.push(labelTex, labelMat, labelGeo);

    scene.add(group);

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
    dispose: () => {
      disposables.forEach((d) => {
        try {
          d.dispose();
        } catch {
          // ignore already-disposed resources
        }
      });
      renderer.dispose();
    },
  };
}
