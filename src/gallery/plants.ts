import * as THREE from 'three';

import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import { SAS_HALF, WALL_T, type Layout } from './layout';


import { leafTexture } from './textures';

import { hasExternalProp, resolveProp } from './prop-assets';/**
 * Végétation de la galerie — géométrie de feuilles réelle (pas de « blobs »).
 *
 * Chaque espèce est construite feuille par feuille : une feuille est une bande
 * paramétrique (largeur variable le long de la nervure, pli en V, affaissement,
 * vrille), ce qui donne une silhouette reconnaissable même à contre-jour et une
 * ombre portée crédible. Les feuilles sont fusionnées par matériau → 2 draw calls
 * pour toute la végétation du hall.
 *
 * Trois détails qui font la différence :
 *  1. **couleur par sommet** : les feuilles du cœur sont plus sombres que celles de
 *     l'extérieur, comme sur une vraie plante (une couleur unique donne du plastique) ;
 *  2. **`aSway`** : un poids d'oscillation par sommet (0 au pied, 1 à la pointe) qui
 *     anime la végétation dans le vertex shader — un souffle de quelques millimètres,
 *     coupé si `prefers-reduced-motion` ;
 *  3. **placement déterministe** (PRNG semé sur la position) : le visuel et les
 *     colliders Rapier ne peuvent pas diverger.
 */

/* ------------------------------- aléatoire -------------------------------- */

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Graine stable à partir d'une position (jamais Math.random dans la géométrie). */
function hash2(x: number, z: number): number {
  const a = Math.round(x * 1000) ^ Math.round(z * 1000) * 2654435761;
  return (a >>> 0) || 1;
}

/* --------------------------------- types ---------------------------------- */

export type PlantSpecies = 'olivier' | 'ficus' | 'monstera' | 'sansevieria' | 'fougere' | 'pothos' | 'eucalyptus';
export type PotStyle = 'terracotta' | 'blanc' | 'pierre' | 'zinc';

export interface PlantPlacement {
  x: number;
  z: number;
  species: PlantSpecies;
  pot: PotStyle;
  /** Échelle globale de la plante (1 = taille de référence de l'espèce). */
  scale: number;
  /** Rotation autour de Y (rad). */
  rot: number;
  /** Sur un socle / une console (pas de collider au sol). */
  elevated?: boolean;
}

export interface PlantMaterials {
  leaf: THREE.MeshStandardMaterial;
  foliage: THREE.MeshStandardMaterial;
  stem: THREE.MeshStandardMaterial;
  pot: THREE.MeshStandardMaterial;
  potWhite: THREE.MeshStandardMaterial;
  potStone: THREE.MeshStandardMaterial;
  potZinc: THREE.MeshStandardMaterial;
  soil: THREE.MeshStandardMaterial;
}

/* ------------------------------ feuille ----------------------------------- */

interface LeafOpts {
  /** Longueur (m). */
  length: number;
  /** Largeur max (m). */
  width: number;
  /** Nombre de segments le long de la nervure. */
  segments?: number;
  /** Affaissement de la pointe (m à t = 1). */
  droop?: number;
  /** Pli en V (fraction de la demi-largeur, 0 = plat). */
  fold?: number;
  /** Vrille (rad) : la feuille se tourne autour de sa nervure. */
  twist?: number;
  /** Découpes latérales (monstera) : nombre de fentes par côté. */
  slits?: number;
  /** Profondeur des fentes (0..1). */
  slitDepth?: number;
  /** Pincement du pétiole à la base (0..1). */
  pinch?: number;
  /** Décalage de la feuille hors du plan (relief de nervure). */
  rib?: number;
}

/**
 * Feuille : bande paramétrique non indexée. Normale +Z au repos, base à l'origine,
 * pointe vers +Y. Deux quads par segment (moitié gauche / moitié droite) : les fentes
 * de monstera sont obtenues en supprimant des quads sur toute la demi-largeur, ce qui
 * ouvre une vraie découpe jusqu'à la nervure centrale.
 */
function leafGeometry(o: LeafOpts): THREE.BufferGeometry {
  const seg = o.segments ?? 6;
  const fold = o.fold ?? 0.18;
  const droop = o.droop ?? 0.16;
  const twist = o.twist ?? 0;
  const rib = o.rib ?? 0.004;
  const pinch = o.pinch ?? 0.35;
  const slits = o.slits ?? 0;
  const slitDepth = o.slitDepth ?? 0.8;

  const pos: number[] = [];
  const nrm: number[] = [];
  const uvs: number[] = [];

  /** Demi-largeur à t ∈ [0,1] : base pincée, ventre large, pointe fine. */
  const halfWidth = (t: number): number => {
    const env = Math.pow(Math.sin(Math.PI * Math.pow(t, 0.78)), 0.72);
    const pinchMask = 1 - pinch * Math.pow(1 - t, 3.2);
    let v = (o.width / 2) * env * pinchMask;
    if (slits > 0) {
      // dents : la largeur plonge par intermittence → découpes en peigne
      const phase = (t * slits) % 1;
      const notch = Math.pow(Math.abs(Math.sin(Math.PI * phase)), 0.5);
      v *= 1 - slitDepth * (1 - notch) * (t > 0.08 ? 1 : 0);
    }
    return Math.max(0, v);
  };
  /** Axe de la nervure : affaissement quadratique + léger ventre. */
  const spine = (t: number): THREE.Vector3 =>
    new THREE.Vector3(0, o.length * t, droop * Math.pow(t, 2.1) - rib * Math.sin(Math.PI * t));

  const rows: { t: number; l: THREE.Vector3; r: THREE.Vector3; c: THREE.Vector3 }[] = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    const c = spine(t);
    const w = halfWidth(t);
    const ang = twist * t;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    // pli en V : les bords remontent (ou descendent) par rapport à la nervure
    const off = new THREE.Vector3(-w, 0, fold * w);
    const offR = new THREE.Vector3(w, 0, fold * w);
    const l = new THREE.Vector3(c.x + off.x * ca - off.z * sa, c.y, c.z + off.x * sa + off.z * ca);
    const r = new THREE.Vector3(c.x + offR.x * ca - offR.z * sa, c.y, c.z + offR.x * sa + offR.z * ca);
    rows.push({ t, l, r, c });
  }

  const isNotch = (t: number): boolean => {
    if (slits <= 0) return false;
    const phase = (t * slits) % 1;
    return t > 0.12 && t < 0.92 && Math.abs(Math.sin(Math.PI * phase)) < 0.34;
  };

  const pushTri = (
    a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3,
    ua: [number, number], ub: [number, number], uc: [number, number],
  ): void => {
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    const ab = new THREE.Vector3().subVectors(b, a);
    const ac = new THREE.Vector3().subVectors(c, a);
    const n = new THREE.Vector3().crossVectors(ab, ac).normalize();
    for (let k = 0; k < 3; k++) nrm.push(n.x, n.y, n.z);
    uvs.push(ua[0], ua[1], ub[0], ub[1], uc[0], uc[1]);
  };

  for (let i = 0; i < seg; i++) {
    const a = rows[i];
    const b = rows[i + 1];
    const notch = isNotch((a.t + b.t) / 2);
    const va = a.t;
    const vb = b.t;
    if (!notch) {
      // C2 — UV **utiles** : u = 0 sur la nervure médiane, 1 au bord de la feuille ;
      // v = 0 à la base, 1 à la pointe. Avant, v valait 0/1/0,5 par triangle : la texture
      // de feuille n'était qu'une bande verticale répétée, donc **aucune nervure** ne
      // pouvait se lire (constat « feuilles plates, sans nervure »). C'est ce repère qui
      // fait apparaître la médiane et les nervures latérales de `leafTexture`.
      // moitié gauche (nervure → bord), face +Z
      pushTri(a.c, b.c, b.l, [0, va], [0, vb], [1, vb]);
      pushTri(a.c, b.l, a.l, [0, va], [1, vb], [1, va]);
      // moitié droite
      pushTri(a.c, b.r, b.c, [0, va], [1, vb], [0, vb]);
      pushTri(a.c, a.r, b.r, [0, va], [1, va], [1, vb]);
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return g;
}

/* ------------------------------ assemblage -------------------------------- */

const _q = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);

interface Bucket {
  parts: THREE.BufferGeometry[];
}

/**
 * Normalise une géométrie pour la fusion : non indexée, attributs
 * `position / normal / uv / color / aSway`, transformée par `matrix`.
 */
function finalize(
  g: THREE.BufferGeometry,
  color: THREE.Color,
  sway: number,
  matrix?: THREE.Matrix4,
): THREE.BufferGeometry {
  let geo = g.index ? g.toNonIndexed() : g;
  if (geo !== g) g.dispose();
  if (!geo.attributes.normal) geo.computeVertexNormals();
  if (!geo.attributes.uv) {
    const n = geo.attributes.position.count;
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
  }
  const n = geo.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    col[i * 3] = color.r;
    col[i * 3 + 1] = color.g;
    col[i * 3 + 2] = color.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const sw = new Float32Array(n).fill(sway);
  geo.setAttribute('aSway', new THREE.BufferAttribute(sw, 1));
  if (matrix) geo.applyMatrix4(matrix);
  // attributs utiles seulement
  for (const key of Object.keys(geo.attributes)) {
    if (!['position', 'normal', 'uv', 'color', 'aSway'].includes(key)) geo.deleteAttribute(key);
  }
  return geo;
}

function matrixAt(
  x: number,
  y: number,
  z: number,
  rx: number,
  ry: number,
  rz: number,
  scale = 1,
): THREE.Matrix4 {
  _q.setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ'));
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q, new THREE.Vector3(scale, scale, scale));
}

/** Tige (cylindre effilé) orientée de `from` vers `to`. */
function stemGeometry(from: THREE.Vector3, to: THREE.Vector3, r0: number, r1: number, sides = 6): THREE.BufferGeometry {
  const dir = new THREE.Vector3().subVectors(to, from);
  const len = dir.length();
  const g = new THREE.CylinderGeometry(Math.max(0.0015, r1), Math.max(0.0015, r0), len, sides, 1, false);
  // le cylindre est centré sur Y : on le décale pour que sa base soit à l'origine
  g.translate(0, len / 2, 0);
  _q.setFromUnitVectors(UP, dir.clone().normalize());
  g.applyQuaternion(_q);
  g.translate(from.x, from.y, from.z);
  return g;
}

/* ------------------------------ espèces ----------------------------------- */

const GREEN_DARK = new THREE.Color(0x3f5a34);
const GREEN_MID = new THREE.Color(0x587747);
const GREEN_LIGHT = new THREE.Color(0x75935b);
const GREEN_OLIVE = new THREE.Color(0x7c8b5f);
const GREEN_SAGE = new THREE.Color(0x9aa885);
const BARK = new THREE.Color(0x4a3a2c);

/** Feuille posée en éventail autour d'un point, orientée par (yaw, pitch). */
function addLeaf(
  bucket: Bucket,
  opts: LeafOpts,
  at: THREE.Vector3,
  yaw: number,
  pitch: number,
  roll: number,
  color: THREE.Color,
  sway: number,
  scale = 1,
): void {
  const g = leafGeometry(opts);
  const m = matrixAt(at.x, at.y, at.z, pitch, yaw, roll, scale);
  bucket.parts.push(finalize(g, color, sway, m));
}

/** Olive (Olea) : tronc noueux, houppier aéré de petites feuilles. */
function buildOlivier(b: { leaf: Bucket; stem: Bucket; rng: () => number }): void {
  const { rng } = b;
  const h = 1.75 + rng() * 0.3;
  let base = new THREE.Vector3(0, 0.14, 0);
  let top = base;
  // tronc en 3 segments légèrement coudés
  for (let i = 0; i < 3; i++) {
    const next = new THREE.Vector3(
      base.x + (rng() - 0.5) * 0.08,
      0.14 + (h * 0.5 * (i + 1)) / 3,
      base.z + (rng() - 0.5) * 0.08,
    );
    b.stem.parts.push(
      finalize(stemGeometry(base, next, 0.058 - i * 0.012, 0.046 - i * 0.012, 7), BARK, 0.05 + i * 0.12),
    );
    base = next;
    top = next;
  }

  /** Petites feuilles groupées en bouquets autour d'un point. */
  const tuft = (center: THREE.Vector3, count: number, spread: number, swayBase: number): void => {
    for (let k = 0; k < count; k++) {
      const p = new THREE.Vector3(
        center.x + (rng() - 0.5) * spread,
        center.y + (rng() - 0.5) * spread * 0.85,
        center.z + (rng() - 0.5) * spread,
      );
      const shade = GREEN_OLIVE.clone().lerp(GREEN_SAGE, rng() * 0.75);
      shade.multiplyScalar(0.72 + rng() * 0.5);
      addLeaf(
        b.leaf,
        {
          length: 0.1 + rng() * 0.045,
          width: 0.022 + rng() * 0.01,
          segments: 3,
          droop: 0.014,
          fold: 0.3,
          pinch: 0.15,
        },
        p,
        rng() * Math.PI * 2,
        (rng() - 0.5) * 1.7,
        rng() * Math.PI,
        shade,
        swayBase + rng() * 0.3,
      );
    }
  };

  // branches principales, chacune portant 2 rameaux
  const branches = 7;
  for (let i = 0; i < branches; i++) {
    const a = (i / branches) * Math.PI * 2 + rng() * 0.55;
    const tilt = 0.38 + rng() * 0.55;
    const len = 0.55 + rng() * 0.5;
    const end = new THREE.Vector3(
      top.x + Math.cos(a) * Math.sin(tilt) * len,
      top.y + Math.cos(tilt) * len,
      top.z + Math.sin(a) * Math.sin(tilt) * len,
    );
    b.stem.parts.push(finalize(stemGeometry(top, end, 0.023, 0.01, 5), BARK, 0.4));
    tuft(end, 22 + Math.floor(rng() * 10), 0.17, 0.62);
    // rameaux secondaires à mi-branche
    for (let j = 0; j < 2; j++) {
      const t = 0.45 + rng() * 0.4;
      const from = new THREE.Vector3().lerpVectors(top, end, t);
      const a2 = a + (j === 0 ? 0.9 : -0.9) + (rng() - 0.5) * 0.4;
      const l2 = 0.22 + rng() * 0.22;
      const to = new THREE.Vector3(
        from.x + Math.cos(a2) * l2,
        from.y + (rng() - 0.2) * l2,
        from.z + Math.sin(a2) * l2,
      );
      b.stem.parts.push(finalize(stemGeometry(from, to, 0.011, 0.005, 4), BARK, 0.5));
      tuft(to, 14 + Math.floor(rng() * 8), 0.13, 0.7);
    }
  }
}

/**
 * Ficus : tronc qui se fourche, rameaux feuillus, feuilles de 16 × 10 cm.
 *
 * L'ancienne version accrochait 6 à 8 feuilles de 28 × 20 cm au même point de huit
 * nœuds du tronc : elles s'empilaient en rosettes, on n'en voyait que huit et le ficus
 * ressemblait à un jeu de raquettes. Ici chaque rameau porte ses feuilles **le long**
 * de la tige, de tailles et d'angles variés : 120 feuilles de 16 cm font une couronne.
 */
function buildFicus(b: { leaf: Bucket; stem: Bucket; rng: () => number }): void {
  const { rng } = b;
  const h = 1.6 + rng() * 0.3;
  const base = new THREE.Vector3(0, 0.1, 0);
  const fork = new THREE.Vector3((rng() - 0.5) * 0.06, h * 0.46, (rng() - 0.5) * 0.06);
  b.stem.parts.push(finalize(stemGeometry(base, fork, 0.045, 0.03, 8), BARK, 0.15));

  const branches = 5;
  for (let i = 0; i < branches; i++) {
    const a = (i / branches) * Math.PI * 2 + rng() * 0.5;
    const tilt = 0.45 + rng() * 0.4;
    const len = 0.5 + rng() * 0.35;
    const end = new THREE.Vector3(
      fork.x + Math.cos(a) * Math.sin(tilt) * len,
      fork.y + Math.cos(tilt) * len,
      fork.z + Math.sin(a) * Math.sin(tilt) * len,
    );
    b.stem.parts.push(finalize(stemGeometry(fork, end, 0.022, 0.007, 6), BARK, 0.3));

    for (let j = 0; j < 3; j++) {
      const t = 0.35 + j * 0.22;
      const from = new THREE.Vector3().lerpVectors(fork, end, t);
      const a2 = a + (j === 0 ? 0.8 : j === 1 ? -0.85 : 0.15) + (rng() - 0.5) * 0.5;
      const l2 = 0.18 + rng() * 0.16;
      const to = new THREE.Vector3(
        from.x + Math.cos(a2) * l2,
        from.y + 0.05 + rng() * 0.12,
        from.z + Math.sin(a2) * l2,
      );
      b.stem.parts.push(finalize(stemGeometry(from, to, 0.009, 0.004, 4), GREEN_MID, 0.5));
      const leaves = 6 + Math.floor(rng() * 3);
      for (let k = 0; k < leaves; k++) {
        const u = 0.2 + (k / Math.max(1, leaves - 1)) * 0.85;
        const at = new THREE.Vector3().lerpVectors(from, to, u);
        at.x += (rng() - 0.5) * 0.05;
        at.y += (rng() - 0.5) * 0.04;
        at.z += (rng() - 0.5) * 0.05;
        const shade = GREEN_MID.clone().lerp(GREEN_LIGHT, rng() * 0.7).multiplyScalar(0.86 + rng() * 0.28);
        addLeaf(
          b.leaf,
          {
            length: 0.15 + rng() * 0.05,
            width: 0.1 + rng() * 0.025,
            segments: 6,
            droop: 0.035,
            fold: 0.24,
            twist: (rng() - 0.5) * 0.6,
            pinch: 0.26,
            rib: 0.005,
          },
          at,
          a2 + (rng() - 0.5) * 2.2,
          -0.5 + rng() * 1.0,
          (rng() - 0.5) * 0.8,
          shade,
          0.5 + u * 0.5,
        );
      }
    }
  }
}

/** Monstera : feuilles larges et fendues, port retombant. */
function buildMonstera(b: { leaf: Bucket; stem: Bucket; rng: () => number }): void {
  const { rng } = b;
  const base = new THREE.Vector3(0, 0.16, 0);
  const n = 14;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rng() * 0.5;
    const len = 0.32 + rng() * 0.3;
    const end = new THREE.Vector3(
      base.x + Math.cos(a) * len * 0.55,
      base.y + 0.28 + rng() * 0.55,
      base.z + Math.sin(a) * len * 0.55,
    );
    b.stem.parts.push(finalize(stemGeometry(base, end, 0.014, 0.009, 5), GREEN_MID, 0.4 + rng() * 0.4));
    const shade = GREEN_DARK.clone().lerp(GREEN_MID, rng() * 0.6).multiplyScalar(0.88 + rng() * 0.28);
    addLeaf(
      b.leaf,
      {
        length: 0.34 + rng() * 0.14,
        width: 0.3 + rng() * 0.1,
        segments: 16,
        droop: 0.1,
        fold: 0.16,
        twist: (rng() - 0.5) * 0.35,
        slits: 3 + Math.floor(rng() * 2),
        slitDepth: 0.86,
        pinch: 0.12,
        rib: 0.01,
      },
      end,
      a + (rng() - 0.5) * 0.9,
      -1.1 + rng() * 0.7,
      (rng() - 0.5) * 0.5,
      shade,
      0.6 + rng() * 0.4,
    );
  }
}

/** Sansevieria : lames dressées, pliées en V, bord plus clair. */
function buildSansevieria(b: { leaf: Bucket; stem: Bucket; rng: () => number }): void {
  const { rng } = b;
  const n = 12;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rng() * 0.4;
    const r = 0.03 + rng() * 0.09;
    const at = new THREE.Vector3(Math.cos(a) * r, 0.16, Math.sin(a) * r);
    const shade = GREEN_DARK.clone().lerp(GREEN_MID, 0.2 + rng() * 0.7).multiplyScalar(0.9 + rng() * 0.15);
    addLeaf(
      b.leaf,
      {
        length: 0.62 + rng() * 0.34,
        width: 0.075 + rng() * 0.02,
        segments: 6,
        droop: 0.03 + rng() * 0.05,
        fold: 0.55,
        twist: (rng() - 0.5) * 1.1,
        pinch: 0.18,
      },
      at,
      a,
      (rng() - 0.5) * 0.22,
      (rng() - 0.5) * 0.2,
      shade,
      0.3 + rng() * 0.5,
    );
  }
}

/** Fougère : frondes arquées à pinnules. */
function buildFougere(b: { leaf: Bucket; stem: Bucket; rng: () => number }): void {
  const { rng } = b;
  const fronds = 13;
  for (let f = 0; f < fronds; f++) {
    const a = (f / fronds) * Math.PI * 2 + rng() * 0.35;
    const out = 0.44 + rng() * 0.26;
    const base = new THREE.Vector3(0, 0.13, 0);
    const mid = new THREE.Vector3(Math.cos(a) * out * 0.6, 0.13 + 0.44, Math.sin(a) * out * 0.6);
    const tip = new THREE.Vector3(Math.cos(a) * out, 0.13 + 0.2, Math.sin(a) * out);
    b.stem.parts.push(finalize(stemGeometry(base, mid, 0.008, 0.006, 4), GREEN_MID, 0.4));
    b.stem.parts.push(finalize(stemGeometry(mid, tip, 0.006, 0.004, 4), GREEN_MID, 0.8));
    // pinnules le long de la fronde (courbe quadratique base → mid → tip)
    const steps = 11;
    const frondPoint = (u: number): THREE.Vector3 => {
      const a = new THREE.Vector3().lerpVectors(base, mid, u);
      const c = new THREE.Vector3().lerpVectors(mid, tip, u);
      return a.lerp(c, u);
    };
    for (let i = 1; i <= steps; i++) {
      const t = i / (steps + 1);
      const p = frondPoint(t);
      const side = i % 2 === 0 ? 1 : -1;
      const w = 0.1 * (1 - t * 0.6);
      const shade = GREEN_MID.clone().lerp(GREEN_LIGHT, rng() * 0.8).multiplyScalar(0.85 + rng() * 0.25);
      addLeaf(
        b.leaf,
        { length: w, width: 0.026, segments: 3, droop: 0.012, fold: 0.25, pinch: 0.1 },
        p,
        a + side * 1.35,
        -0.25 + (rng() - 0.5) * 0.3,
        side * 0.5,
        shade,
        0.35 + t * 0.65,
      );
    }
  }
}

/** Pothos retombant : tiges qui passent par-dessus le bord du pot. */
function buildPothos(b: { leaf: Bucket; stem: Bucket; rng: () => number }): void {
  const { rng } = b;
  const vines = 5;
  for (let v = 0; v < vines; v++) {
    const a = (v / vines) * Math.PI * 2 + rng() * 0.5;
    let p = new THREE.Vector3(Math.cos(a) * 0.06, 0.2, Math.sin(a) * 0.06);
    const steps = 7;
    for (let i = 0; i < steps; i++) {
      const t = i / steps;
      const dirx = Math.cos(a) * (0.055 + t * 0.02);
      const next = new THREE.Vector3(
        p.x + dirx * (0.7 + rng() * 0.6),
        p.y - (i < 2 ? 0.012 : 0.075 + t * 0.035),
        p.z + Math.sin(a) * (0.055 + t * 0.02) * (0.7 + rng() * 0.6),
      );
      b.stem.parts.push(finalize(stemGeometry(p, next, 0.006, 0.005, 4), GREEN_MID, 0.3 + t * 0.7));
      const shade = GREEN_MID.clone().lerp(GREEN_LIGHT, rng() * 0.6).multiplyScalar(0.85 + rng() * 0.25);
      addLeaf(
        b.leaf,
        { length: 0.085 + rng() * 0.05, width: 0.075 + rng() * 0.04, segments: 4, droop: 0.02, fold: 0.2, pinch: 0.2 },
        next,
        rng() * Math.PI * 2,
        -0.6 + rng() * 1.2,
        rng() * Math.PI,
        shade,
        0.3 + t * 0.7,
      );
      p = next;
    }
  }
}

/** Branches séchées d'eucalyptus : architecture, presque pas de feuilles. */
function buildEucalyptus(b: { leaf: Bucket; stem: Bucket; rng: () => number }): void {
  const { rng } = b;
  const n = 5;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rng() * 0.7;
    const tilt = 0.14 + rng() * 0.3;
    const len = 0.7 + rng() * 0.5;
    const base = new THREE.Vector3(0, 0.28, 0);
    const end = new THREE.Vector3(
      Math.cos(a) * Math.sin(tilt) * len,
      0.28 + Math.cos(tilt) * len,
      Math.sin(a) * Math.sin(tilt) * len,
    );
    b.stem.parts.push(finalize(stemGeometry(base, end, 0.009, 0.004, 4), BARK, 0.5));
    const leaves = 14 + Math.floor(rng() * 8);
    for (let k = 0; k < leaves; k++) {
      const t = 0.25 + rng() * 0.75;
      const p = new THREE.Vector3().lerpVectors(base, end, Math.min(1, t));
      p.x += (rng() - 0.5) * 0.1;
      p.y += (rng() - 0.5) * 0.1;
      p.z += (rng() - 0.5) * 0.1;
      const shade = GREEN_SAGE.clone().multiplyScalar(0.9 + rng() * 0.3);
      addLeaf(
        b.leaf,
        { length: 0.05, width: 0.042, segments: 3, droop: 0.004, fold: 0.3, pinch: 0.05 },
        p,
        rng() * Math.PI * 2,
        (rng() - 0.5) * 1.2,
        rng() * Math.PI,
        shade,
        0.4 + t * 0.6,
      );
    }
  }
}

/* --------------------------------- pots ----------------------------------- */

function potBuckets(kind: PotStyle): 'pot' | 'potWhite' | 'potStone' | 'potZinc' {
  return kind === 'blanc' ? 'potWhite' : kind === 'pierre' ? 'potStone' : kind === 'zinc' ? 'potZinc' : 'pot';
}

/** Pot tourné : profil évasé, lèvre, **soucoupe**. Un pot de 33 cm sous un arbre de
 *  1,7 m était une timbale ; un pot de 42 cm avec sa soucoupe lit comme un vrai bac. */
function potGeometry(style: PotStyle): {
  body: THREE.BufferGeometry;
  rim: THREE.BufferGeometry;
  saucer: THREE.BufferGeometry;
  r: number;
  h: number;
  rInner: number;
} {
  const isTerracotta = style === 'terracotta';
  const isTall = style === 'zinc';
  // C2 : proportions de bac, pas de coupe. Un pot de 47 cm de diamètre pour 38 cm de haut
  // se lisait comme une timbale vue de haut (constat de capture) ; un vrai bac de galerie
  // est plus haut que large. 38 cm de diamètre pour 44 cm de haut, avec un pied marqué.
  const h = isTerracotta ? 0.44 : isTall ? 0.5 : 0.4;
  const rTop = isTerracotta ? 0.19 : isTall ? 0.155 : 0.175;
  const rBot = rTop * (isTall ? 0.78 : 0.7);
  const lipOut = isTerracotta ? 0.026 : 0.014;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(rBot * 0.92, 0),
    new THREE.Vector2(rBot, 0.012),
    new THREE.Vector2(rBot * 1.03, 0.055),
    new THREE.Vector2(rTop * 0.97, h * 0.92),
    new THREE.Vector2(rTop, h - 0.03),
    new THREE.Vector2(rTop + lipOut, h - 0.012),
    new THREE.Vector2(rTop + lipOut, h),
    new THREE.Vector2(rTop + lipOut - 0.018, h),
    new THREE.Vector2(rTop + lipOut - 0.018, h - 0.02),
    new THREE.Vector2(0.001, h - 0.02),
  ];
  const body = new THREE.LatheGeometry(pts, 34);
  const rim = new THREE.TorusGeometry(rTop + lipOut - 0.008, 0.006, 6, 30);
  rim.rotateX(Math.PI / 2);
  rim.translate(0, h - 0.004, 0);
  // soucoupe : un disque à peine plus large que le pied, 28 mm de haut
  const saucer = new THREE.CylinderGeometry(rBot + 0.055, rBot + 0.045, 0.028, 30, 1);
  saucer.translate(0, 0.014, 0);
  return { body, rim, saucer, r: rTop + lipOut, h, rInner: rTop - 0.012 };
}

/* ------------------------------ matériaux --------------------------------- */

export function plantMaterials(aniso: number): PlantMaterials {
  const leafMap = leafTexture(aniso);
  const leaf = new THREE.MeshStandardMaterial({
    map: leafMap,
    vertexColors: true,
    roughness: 0.46,
    metalness: 0,
    // feuilles vernissées : un peu d'IBL pour que les feuilles à l'ombre ne soient pas noires
    envMapIntensity: 0.7,
    // fausse translucidité : une feuille traversée par la lumière n'est jamais noire.
    // 0x121a0e était si sombre qu'un ficus dans l'angle d'une salle virait au noir de
    // jais ; 0x243218 relève les feuilles d'ombre sans les rendre fluorescentes.
    emissive: new THREE.Color(0x243218),
    emissiveIntensity: 0.9,
    side: THREE.DoubleSide,
  });
  // Feuillage fin (olive, eucalyptus) : un peu plus mat et plus clair sous la lumière.
  const foliage = new THREE.MeshStandardMaterial({
    map: leafMap,
    vertexColors: true,
    roughness: 0.62,
    metalness: 0,
    envMapIntensity: 0.65,
    emissive: new THREE.Color(0x26331a),
    side: THREE.DoubleSide,
  });
  const stem = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.82,
    metalness: 0,
    envMapIntensity: 0.12,
  });
  const pot = new THREE.MeshStandardMaterial({ color: 0x9a6a4e, roughness: 0.88, envMapIntensity: 0.2 });
  const potWhite = new THREE.MeshPhysicalMaterial({
    color: 0xf0ece4,
    roughness: 0.42,
    clearcoat: 0.35,
    clearcoatRoughness: 0.4,
    envMapIntensity: 0.4,
  });
  const potStone = new THREE.MeshStandardMaterial({ color: 0x6a6560, roughness: 0.72, metalness: 0.04, envMapIntensity: 0.35 });
  const potZinc = new THREE.MeshStandardMaterial({ color: 0x8d8b86, roughness: 0.5, metalness: 0.7, envMapIntensity: 0.7 });
  const soil = new THREE.MeshStandardMaterial({ color: 0x2a2118, roughness: 0.96, envMapIntensity: 0.05 });
  return { leaf, foliage, stem, pot, potWhite, potStone, potZinc, soil };
}

/* ------------------------------ placement --------------------------------- */

/**
 * Emplacements des plantes, déterministes.
 *
 * Règle de placement : **les angles**, jamais les murs. Les toiles occupent les trois
 * quarts du pourtour de chaque salle ; un pot collé à un mur finissait devant un cadre
 * (c'était le cas avant). Dans les angles, il relaie la plinthe, cadre le mur du fond, et
 * ne masque rien — même règle que dans une vraie salle d'exposition.
 *
 * Le nombre de plantes suit le nombre de pièces : deux grands végétaux aux angles du mur
 * du fond (ils donnent l'échelle du volume), un moyen près de la baie.
 */
export function plantPlacements(layout: Layout): PlantPlacement[] {
  const out: PlantPlacement[] = [];
  const push = (p: Omit<PlantPlacement, 'rot' | 'scale'> & { scale?: number; rot?: number }): void => {
    const r = mulberry32(hash2(p.x, p.z));
    out.push({ rot: r() * Math.PI * 2, scale: p.scale ?? 1, ...p });
  };

  const species: PlantSpecies[] = [
    'olivier', 'ficus', 'monstera', 'sansevieria', 'fougere', 'eucalyptus', 'pothos',
  ];
  /**
   * C2 — **ce qui se voit de près est à grandes feuilles.**
   *
   * L'angle de mur du fond est l'objet le plus proche du visiteur dans trois salles sur
   * quatre. Il recevait `species[(k + 3) % 7]`, soit une fougère : à 2,5 m, ses frondes de
   * 4 mm de large faisaient une silhouette de brindilles (« primitive » au sens de la
   * critique). Les grandes feuilles (ficus, monstera, pothos) vont donc aux angles de
   * salle, et les feuillages fins (olivier, eucalyptus, fougère) au sas et aux seconds
   * rangs, où l'œil ne les juge pas à 1 m.
   */
  const nearCorner: PlantSpecies[] = ['ficus', 'monstera', 'pothos', 'ficus'];
  const farCorner: PlantSpecies[] = ['olivier', 'ficus', 'monstera', 'eucalyptus'];
  const inset = 0.72;
  let k = 0;
  for (const room of layout.rooms) {
    const r = room.rect;
    const corners = [
      { x: r.x0 + inset, z: r.z0 + inset },
      { x: r.x1 - inset, z: r.z0 + inset },
      { x: r.x0 + inset, z: r.z1 - inset },
      { x: r.x1 - inset, z: r.z1 - inset },
    ];
    // profondeur de l'angle depuis la baie : les deux plus profonds encadrent le fond
    const depth = (c: { x: number; z: number }): number =>
      (c.x - room.doorX) * room.inX + (c.z - room.doorZ) * room.inZ;
    const sorted = [...corners].sort((u, v) => depth(v) - depth(u));
    const far = sorted.slice(0, 2);
    const near = sorted[3];

    push({
      x: far[0].x, z: far[0].z,
      species: room.lobby ? species[k % 7] : farCorner[k % farCorner.length],
      pot: 'pierre', scale: 1.08,
    });
    push({
      x: far[1].x,
      z: far[1].z,
      // à côté de la baie : c'est l'objet qu'on frôle, donc grandes feuilles aussi
      species: room.lobby ? species[(k + 3) % 7] : nearCorner[(k + 1) % nearCorner.length],
      pot: 'terracotta',
      scale: 1.02 + (k % 3) * 0.04,
    });
    // Une plante par angle du mur du fond suffit : trois pots dans une salle de
    // 10 × 14 m, c'était une jardinerie. Le troisième ne revient qu'autour du sas.
    if (room.lobby) {
      push({ x: near.x, z: near.z, species: species[(k + 5) % 7], pot: k % 2 ? 'zinc' : 'blanc', scale: 0.9 });
    }
    // Sas : les quatre angles sont dressés (c'est la pièce qu'on traverse trois fois).
    if (room.lobby) {
      push({ x: sorted[2].x, z: sorted[2].z, species: species[(k + 2) % 7], pot: 'zinc', scale: 0.9 });
    }
    k++;
  }

  // console du mur du nom : deux petites plantes sur le plateau (pas de collider)
  const cz = SAS_HALF - WALL_T / 2 - 0.32;
  out.push({ x: -0.52, z: cz, species: 'sansevieria', pot: 'blanc', scale: 0.4, rot: 0.7, elevated: true });
  out.push({ x: 0.58, z: cz - 0.02, species: 'pothos', pot: 'terracotta', scale: 0.86, rot: 2.1, elevated: true });

  return out;
}

/** Colliders des plantes (r = rayon du pot), pour Rapier. */
export function plantColliders(layout: Layout): { hx: number; hy: number; hz: number; x: number; y: number; z: number }[] {
  const out: { hx: number; hy: number; hz: number; x: number; y: number; z: number }[] = [];
  for (const p of plantPlacements(layout)) {
    if (p.elevated) continue;
    const { r } = potGeometry(p.pot);
    const rad = r * p.scale * 0.92;
    const h = 0.5 * p.scale;
    out.push({ hx: rad, hy: h, hz: rad, x: p.x, y: h, z: p.z });
  }
  return out;
}

/* ------------------------------- construction ----------------------------- */

export interface PlantsBuild {
  group: THREE.Group;
  /** Avance l'oscillation (s) ; amplitude nulle si `reduced`. */
  update(elapsed: number, reduced: boolean): void;
  dispose(): void;
}

export function buildPlants(layout: Layout, mats: PlantMaterials, shadows: boolean): PlantsBuild {
  const leafAll: THREE.BufferGeometry[] = [];
  const foliageAll: THREE.BufferGeometry[] = [];
  const stemAll: THREE.BufferGeometry[] = [];
  const potByKey: Record<string, THREE.BufferGeometry[]> = { pot: [], potWhite: [], potStone: [], potZinc: [] };
  const soilAll: THREE.BufferGeometry[] = [];

  for (const p of plantPlacements(layout)) {
    if (hasExternalProp('plant')) break;
    const rng = mulberry32(hash2(p.x, p.z));
    const leaf: Bucket = { parts: [] };
    const stem: Bucket = { parts: [] };
    const ctx = { leaf, stem, rng };

    // socle (pot) + terre
    const { body, rim, saucer, h: potH, rInner } = potGeometry(p.pot);
    const key = potBuckets(p.pot);
    const potM = matrixAt(p.x, 0, p.z, 0, p.rot, 0, p.scale);
    potByKey[key].push(finalize(body, new THREE.Color(0xffffff), 0, potM));
    potByKey[key].push(finalize(rim, new THREE.Color(0xffffff), 0, potM));
    potByKey[key].push(finalize(saucer, new THREE.Color(0xffffff), 0, potM));
    const soilGeo = new THREE.CircleGeometry(Math.max(0.03, rInner * 0.94 * p.scale), 24);
    soilGeo.rotateX(-Math.PI / 2);
    soilGeo.translate(p.x, (potH - 0.05) * p.scale, p.z);
    soilAll.push(finalize(soilGeo, new THREE.Color(0xffffff), 0));

    switch (p.species) {
      case 'olivier':
        buildOlivier(ctx);
        break;
      case 'ficus':
        buildFicus(ctx);
        break;
      case 'monstera':
        buildMonstera(ctx);
        break;
      case 'sansevieria':
        buildSansevieria(ctx);
        break;
      case 'fougere':
        buildFougere(ctx);
        break;
      case 'pothos':
        buildPothos(ctx);
        break;
      case 'eucalyptus':
        buildEucalyptus(ctx);
        break;
    }

    const place = matrixAt(p.x, (potH - 0.045) * p.scale, p.z, 0, p.rot, 0, p.scale);
    const fine = p.species === 'olivier' || p.species === 'eucalyptus';
    for (const g of leaf.parts) {
      g.applyMatrix4(place);
      (fine ? foliageAll : leafAll).push(g);
    }
    for (const g of stem.parts) {
      g.applyMatrix4(place);
      stemAll.push(g);
    }
  }

  const group = new THREE.Group();
  group.name = 'vegetation';
  const merge = (parts: THREE.BufferGeometry[], mat: THREE.Material, name: string): void => {
    if (parts.length === 0) return;
    const merged = mergeGeometries(parts, false);
    for (const g of parts) g.dispose();
    if (!merged) return;
    const mesh = new THREE.Mesh(merged, mat);
    mesh.name = name;
    mesh.castShadow = shadows;
    mesh.receiveShadow = shadows;
    group.add(mesh);
  };
  merge(leafAll, mats.leaf, 'feuillage-large');
  merge(foliageAll, mats.foliage, 'feuillage-fin');
  merge(stemAll, mats.stem, 'tiges');
  merge(potByKey.pot, mats.pot, 'pots-terre-cuite');
  merge(potByKey.potWhite, mats.potWhite, 'pots-blancs');
  merge(potByKey.potStone, mats.potStone, 'pots-pierre');
  merge(potByKey.potZinc, mats.potZinc, 'pots-zinc');
  merge(soilAll, mats.soil, 'terre');

  // ---- souffle : déplacement de sommet, poids `aSway`, coupé en reduced-motion ----
  const uniforms = { uTime: { value: 0 }, uAmp: { value: 0.011 } };
  const animate = (mat: THREE.MeshStandardMaterial): void => {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = uniforms.uTime;
      shader.uniforms.uAmp = uniforms.uAmp;
      shader.vertexShader = 'attribute float aSway;\nuniform float uTime;\nuniform float uAmp;\n' + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         float sw = aSway * aSway;
         float ph = position.x * 2.3 + position.z * 1.7 + position.y * 1.1;
         transformed.x += sin(uTime * 1.15 + ph) * uAmp * sw;
         transformed.z += cos(uTime * 0.9 + ph * 1.31) * uAmp * sw * 0.8;
         transformed.y += sin(uTime * 1.6 + ph * 0.7) * uAmp * 0.25 * sw;`,
      );
    };
    mat.customProgramCacheKey = () => 'sway';
    mat.needsUpdate = true;
  };
  animate(mats.leaf);
  animate(mats.foliage);

  // ---- Asset externe (voir `prop-assets.ts`) ----
  // Si `PROP_SOURCES.plant.url` est renseigné, une instance du GLTF remplace chaque plante
  // procédurale, à la même position, à la même échelle et à la même rotation. Aucun autre
  // fichier n'a besoin de changer : `scene.ts` ajoute toujours ce groupe.
  if (hasExternalProp('plant')) {
    void resolveProp('plant', shadows).then((prop) => {
      if (!prop) return;
      for (const p of plantPlacements(layout)) {
        const inst = prop.root.clone(true);
        inst.position.set(p.x, 0, p.z);
        inst.rotation.y = p.rot;
        inst.scale.multiplyScalar(p.scale);
        inst.name = 'plante-asset';
        group.add(inst);
      }
    });
  }

  return {
    group,
    update(elapsed: number, reduced: boolean): void {
      uniforms.uTime.value = elapsed;
      uniforms.uAmp.value = reduced ? 0 : 0.011;
    },
    dispose(): void {
      for (const child of group.children) {
        const m = child as THREE.Mesh;
        m.geometry.dispose();
      }
    },
  };
}
