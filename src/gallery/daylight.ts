/**
 * Lumière du jour **visible** : le lanterneau de chaque salle et le faisceau qui en tombe.
 *
 * Critère C2 : « une source visible par salle (verrière, vasistas ou conduit), avec son
 * cône et sa pénombre ». La verrière existait déjà (vitrage émissif + meneaux, voir
 * `ceiling.ts`) mais **rien ne la reliait au sol** : on voyait une plaque claire au
 * plafond et, en dessous, un mur uniforme. Une source sans faisceau ne se lit pas comme
 * une source, elle se lit comme une texture claire.
 *
 * Ici, chaque pièce reçoit donc :
 *  1. un **ouverture lumineuse** (`sky`) posée juste sous la trémie, qui donne au vitrage
 *     une valeur de ciel franche (au-dessus du seuil de bloom : c'est le point le plus
 *     clair de l'image, et le seul avec le papier des œuvres) ;
 *  2. un **faisceau volumétrique** (`shaft`) — un prisme de 8 triangles, pas une
 *     géométrie de lumière coûteuse — incliné selon la direction réelle du soleil, avec
 *     des bords qui s'éteignent en douceur (texture de dégradé, blending additif) ;
 *  3. une **tache de soleil** (`pool`) au sol, à l'aplomb de l'ouverture : le faisceau doit
 *     *atterrir* quelque part, sinon il flotte.
 *
 * Coût : **1 draw call par pièce et par élément**, aucune texture supplémentaire au-delà
 * d'un dégradé 64 × 256 partagé, et la variante -1024 n'existe même pas ici (le dégradé
 * fait 16 Ko). Le soleil, lui, projette déjà sa trame réelle via la shadow map.
 *
 * Réglage : tout est dans `SHAFT`. Les valeurs sont en mètres et en facteurs linéaires
 * (avant tone mapping), donc reproductibles.
 */
import * as THREE from 'three';

import type { Layout, Room } from './layout';
import { SUN } from './lights';

export interface DaylightBuild {
  group: THREE.Group;
  dispose(): void;
}

/** Réglages du faisceau. */
export const SHAFT = {
  /** Couleur du faisceau (linéaire, très légèrement chaude). */
  color: [1.0, 0.97, 0.9] as [number, number, number],
  /** Opacité du faisceau au sommet. */
  opacity: 0.16,
  /** Élargissement du faisceau en arrivant au sol (facteur des demi-largeurs). */
  spread: 1.06,
  /** Fondu du faisceau au ras du sol (0 = pas de fondu). */
  floorFade: 0.22,
  /**
   * Valeur du ciel vu à travers la verrière (linéaire ; > 1 = au-dessus du seuil de bloom).
   *
   * 2,6 et non 1,4 (C2, 2ᵉ passe) : la force du bloom est descendue à 0,12 parce qu'elle
   * encadrait chaque toile d'un voile (voir `POST_TUNING.bloom`). C'est donc la **source**
   * qui doit porter son propre halo, pas le post-traitement : à 2,6 elle garde son
   * débordement de 20-30 px alors que le passe-partout (1,6) n'en a presque plus.
   */
  sky: 2.6,
  /** Valeur de la tache de soleil au sol. */
  pool: 0.16,
} as const;

/** Direction de propagation de la lumière (du soleil vers le sol), normalisée. */
function sunDir(): THREE.Vector3 {
  return new THREE.Vector3(-SUN.position.x, -SUN.position.y, -SUN.position.z).normalize();
}

/**
 * Dégradé du faisceau : horizontalement, les bords s'éteignent (pénombre latérale) ;
 * verticalement, il est dense au ras de la verrière et s'éteint en arrivant au sol.
 */
function shaftTexture(): THREE.CanvasTexture {
  const w = 64;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (!g) throw new Error('Contexte 2D indisponible');
  const img = g.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    // v = 0 en haut (source), 1 au sol
    const v = y / (h - 1);
    const along = Math.pow(1 - v, 0.85) * (1 - SHAFT.floorFade * v * v);
    for (let x = 0; x < w; x++) {
      const u = x / (w - 1);
      // bords : extinction en sin^2, cœur légèrement plus dense
      const across = Math.pow(Math.sin(Math.PI * u), 1.6);
      const a = Math.max(0, Math.min(1, along * across));
      const i = (y * w + x) * 4;
      img.data[i] = 255;
      img.data[i + 1] = 250;
      img.data[i + 2] = 240;
      img.data[i + 3] = Math.round(a * 255);
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.ClampToEdgeWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

/** Dégradé radial de la tache de soleil au sol (partagé par toutes les pièces). */
function poolTexture(): THREE.CanvasTexture {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  if (!g) throw new Error('Contexte 2D indisponible');
  const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  grad.addColorStop(0, 'rgba(255,252,244,0.95)');
  grad.addColorStop(0.55, 'rgba(255,250,238,0.55)');
  grad.addColorStop(1, 'rgba(255,248,232,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, s, s);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Trémie d'une pièce, en repère monde (mêmes bornes que `ceiling.ts`). */
function well(room: Room): { x0: number; x1: number; z0: number; z1: number; y: number } | null {
  const axisZ = room.inZ !== 0;
  const halfX = (room.rect.x1 - room.rect.x0) / 2;
  const halfZ = (room.rect.z1 - room.rect.z0) / 2;
  const halfA = axisZ ? halfZ : halfX;
  const halfB = axisZ ? halfX : halfZ;
  const wellA = Math.min(halfA - 1.2, room.shell.skyL / 2);
  const wellB = Math.min(halfB - 1.35, room.shell.skyW / 2);
  if (wellA <= 0.2 || wellB <= 0.2) return null;
  const cx = (room.rect.x0 + room.rect.x1) / 2;
  const cz = (room.rect.z0 + room.rect.z1) / 2;
  const wx = axisZ ? wellB : wellA;
  const wz = axisZ ? wellA : wellB;
  return { x0: cx - wx, x1: cx + wx, z0: cz - wz, z1: cz + wz, y: room.height };
}

/** Quad de l'ouverture lumineuse, vu d'en bas. */
function skyMesh(w: { x0: number; x1: number; z0: number; z1: number; y: number }): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(w.x1 - w.x0, w.z1 - w.z0);
  geo.rotateX(Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(SHAFT.sky, SHAFT.sky * 0.985, SHAFT.sky * 0.955),
    transparent: true,
    opacity: 0.5,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  });
  const m = new THREE.Mesh(geo, mat);
  m.position.set((w.x0 + w.x1) / 2, w.y - 0.05, (w.z0 + w.z1) / 2);
  m.name = 'ouverture-lumiere';
  m.renderOrder = 3;
  return m;
}

/**
 * Prisme du faisceau : quatre faces, de la trémie au sol, incliné du vecteur solaire.
 *
 * La face supérieure et la face inférieure sont absentes (on regarde le volume par
 * transparence) et les faces latérales sont vues recto-verso : la somme des deux traversées
 * donne au centre du faisceau une densité plus forte qu'aux bords, ce qui est le
 * comportement d'un volume et non d'un plan.
 */
function shaftMesh(w: { x0: number; x1: number; z0: number; z1: number; y: number }, tex: THREE.Texture): THREE.Mesh {
  const d = sunDir();
  const h = w.y;
  const shiftX = (-d.x / d.y) * h;
  const shiftZ = (-d.z / d.y) * h;
  const cx = (w.x0 + w.x1) / 2;
  const cz = (w.z0 + w.z1) / 2;
  const hx = ((w.x1 - w.x0) / 2) * SHAFT.spread;
  const hz = ((w.z1 - w.z0) / 2) * SHAFT.spread;
  // sommet = trémie ; base = trémie translatée par la course du soleil jusqu'au sol
  const top = [
    new THREE.Vector3(w.x0, h, w.z0), new THREE.Vector3(w.x1, h, w.z0),
    new THREE.Vector3(w.x1, h, w.z1), new THREE.Vector3(w.x0, h, w.z1),
  ];
  const bot = [
    new THREE.Vector3(cx - hx + shiftX, 0.01, cz - hz + shiftZ),
    new THREE.Vector3(cx + hx + shiftX, 0.01, cz - hz + shiftZ),
    new THREE.Vector3(cx + hx + shiftX, 0.01, cz + hz + shiftZ),
    new THREE.Vector3(cx - hx + shiftX, 0.01, cz + hz + shiftZ),
  ];
  const pos: number[] = [];
  const uv: number[] = [];
  const push = (p: THREE.Vector3, u: number, v: number): void => {
    pos.push(p.x, p.y, p.z);
    uv.push(u, v);
  };
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    // deux triangles par face, u = le long de l'arête, v = 0 en haut / 1 en bas
    push(top[i], 0, 0); push(top[j], 1, 0); push(bot[j], 1, 1);
    push(top[i], 0, 0); push(bot[j], 1, 1); push(bot[i], 0, 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    color: new THREE.Color(SHAFT.color[0], SHAFT.color[1], SHAFT.color[2]),
    transparent: true,
    opacity: SHAFT.opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    // FrontSide : depuis la salle on voit la nappe du faisceau ; dès que la caméra entre
    // dans le volume, plus aucune face n'est dessinée. En DoubleSide, un voile additif
    // recouvrait tout l'écran quand on traversait la salle (constaté en v1 de ce chantier).
    side: THREE.FrontSide,
    fog: true,
  });
  const m = new THREE.Mesh(geo, mat);
  m.name = 'faisceau-lumiere';
  m.renderOrder = 4;
  return m;
}

/** Tache de soleil au sol, à l'aplomb du faisceau. */
function poolMesh(w: { x0: number; x1: number; z0: number; z1: number; y: number }, tex: THREE.Texture): THREE.Mesh {
  const d = sunDir();
  const h = w.y;
  const cx = (w.x0 + w.x1) / 2 + (-d.x / d.y) * h;
  const cz = (w.z0 + w.z1) / 2 + (-d.z / d.y) * h;
  const hx = ((w.x1 - w.x0) / 2) * SHAFT.spread * 1.05;
  const hz = ((w.z1 - w.z0) / 2) * SHAFT.spread * 1.05;
  const geo = new THREE.PlaneGeometry(hx * 2, hz * 2);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    color: new THREE.Color(SHAFT.pool, SHAFT.pool * 0.97, SHAFT.pool * 0.9),
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: true,
  });
  const m = new THREE.Mesh(geo, mat);
  m.position.set(cx, 0.012, cz);
  m.name = 'tache-soleil';
  m.renderOrder = 2;
  return m;
}

/**
 * Construit le jour visible de toutes les pièces.
 *
 * Une pièce sans verrière (`skyW = 0`) est ignorée : elle est éclairée par l'ambiance et
 * par les baies, ce qui est le cas du sas, traversé de part en part.
 */
export function buildDaylight(layout: Layout): DaylightBuild {
  const group = new THREE.Group();
  group.name = 'jour-visible';
  const shaftTex = shaftTexture();
  const poolTex = poolTexture();

  for (const room of layout.rooms) {
    const w = well(room);
    if (!w) continue;
    group.add(skyMesh(w));
    group.add(shaftMesh(w, shaftTex));
    group.add(poolMesh(w, poolTex));
  }

  return {
    group,
    dispose(): void {
      group.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        const mat = m.material as THREE.Material | undefined;
        mat?.dispose();
      });
      shaftTex.dispose();
      poolTex.dispose();
    },
  };
}
