import * as THREE from 'three';

import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import { SAS_HALF, WALL_T, type Layout } from './layout';

import { oakTexture } from './textures';

import { timberGeometry, timberX, timberY, prismY } from './wood';

import { hasExternalProp, resolveProp } from './prop-assets';

/**
 * Mobilier de la galerie — module UNIQUE consommé par `scene.ts` (meshes) et
 * `physics.ts` (colliders) : les positions sont calculées une seule fois ici,
 * il est donc impossible que la physique diverge du visuel.
 *
 * Tout est fusionné par matériau : bancs, socles et console = 4 draw calls pour
 * tout le bâtiment, quoi qu'il contienne. Les pièces de bois passent par `wood.ts`
 * (sections chanfreinées, grain le long du fil) : une arête vive donnait des
 * meubles en carton.
 *
 * **Point d'injection d'un asset 3D** (arbitrage A2) : le banc peut être remplacé par un
 * GLTF fourni par le peintre sans toucher à ce fichier ni à `scene.ts` — déclarer l'URL
 * dans `PROP_SOURCES` (`src/gallery/prop-assets.ts`) et la géométrie procédurale cède la
 * place aux instances chargées, à la même position, à la même rotation, au même sol.
 */

export interface ColliderBox {
  hx: number;
  hy: number;
  hz: number;
  x: number;
  y: number;
  z: number;
}

/** Dimensions du banc (m). */
const BENCH_L = 1.86;
const BENCH_D = 0.44;

export interface BenchSpot {
  x: number;
  z: number;
  /** True si le banc court selon x (sinon selon z). */
  alongX: boolean;
}

/**
 * Bancs : **au centre de chaque pièce accrochée**, parallèle au mur du fond.
 *
 * Les œuvres occupent trois murs : un banc latéral passerait devant une toile. Au
 * centre, il sert exactement à ce pour quoi il est fait — s'asseoir et regarder — et le
 * parcours le contourne (le tracé passe à 1,1 m de la baie, le banc commence à 3 m).
 */
export function benchPlacements(layout: Layout): BenchSpot[] {
  const benches = layout.rooms
    .filter((r) => !r.lobby)
    .map((room) => ({
      x: (room.rect.x0 + room.rect.x1) / 2,
      z: (room.rect.z0 + room.rect.z1) / 2,
      alongX: room.inZ !== 0,
    }));
  // Sas : un banc contre le mur du nord, **à côté** de la baie (le passage fait 2,6 m,
  // le banc est décalé de 2,6 m sur la gauche). Il meuble le hall et sert vraiment —
  // on s'y assoit face au mur du nom pendant que d'autres regardent.
  const lobby = layout.rooms.find((r) => r.lobby);
  if (lobby) {
    benches.push({
      x: -2.6,
      z: lobby.rect.z0 + 0.62,
      alongX: true,
    });
  }
  return benches;
}

export interface PedestalSpot {
  x: number;
  z: number;
}

/**
 * Socles : **contre le mur de la baie**, de part et d'autre du passage (2 par salle).
 * C'est le seul pan de mur qui ne porte pas de toile, et un socle y tient sans jamais
 * passer devant un cadre.
 */
export function pedestalPlacements(layout: Layout): PedestalSpot[] {
  const out: PedestalSpot[] = [];
  for (const room of layout.rooms) {
    if (room.lobby) continue;
    // **dans** la salle : on part de la baie et l'on avance vers l'intérieur (inX, inZ).
    // (Le sens inverse posait les socles dans le sas, à 2 m du mur, au milieu du passage.)
    const nx = room.inX;
    const nz = room.inZ;
    const tx = -nz;
    const tz = nx;
    for (const s of [-1, 1]) {
      out.push({
        x: room.doorX + nx * (WALL_T / 2 + 0.55) + tx * s * 3.5,
        z: room.doorZ + nz * (WALL_T / 2 + 0.55) + tz * s * 3.5,
      });
    }
  }
  return out;
}

/**
 * Console du mur du nom (sas) : plateau, pieds fuselés, livres, coupe.
 *
 * **Décalée de 2,9 m sur la gauche (C1).** Depuis que la quatrième salle est rétablie
 * (bd7af80), le mur sud du sas porte la **baie des Architectures** : centrée en x = 0, la
 * console bouchait le passage. Mesuré au banc de C1 (`c1-sweep.mjs`) : la caméra du
 * parcours guidé passait *dans* le collider (distance 0,00 m) en t = 0,74 — entre la
 * dernière toile des Figures et la première des Architectures — et de nouveau en
 * t = 0,96 sur le retour au centre du sas. La baie fait 2,60 m, la console 1,80 m : elle
 * laisse désormais 0,70 m entre son bord et le montant, et le bandeau du nom
 * (2,90 m de large, à 3,45 m de haut) reste au-dessus du passage.
 */
export function consoleSpec(_layout: Layout): { x: number; z: number } {
  return { x: -2.9, z: SAS_HALF - WALL_T / 2 - 0.32 };
}

/** Tous les colliders du mobilier, dans le repère monde (pour Rapier). */
export function furnitureColliders(layout: Layout): ColliderBox[] {
  const out: ColliderBox[] = [];
  for (const b of benchPlacements(layout)) {
    out.push({
      hx: b.alongX ? BENCH_L / 2 : BENCH_D / 2,
      hy: 0.22,
      hz: b.alongX ? BENCH_D / 2 : BENCH_L / 2,
      x: b.x,
      y: 0.22,
      z: b.z,
    });
  }
  for (const p of pedestalPlacements(layout)) {
    out.push({ hx: 0.22, hy: 0.47, hz: 0.22, x: p.x, y: 0.47, z: p.z });
  }
  const c = consoleSpec(layout);
  out.push({ hx: 0.9, hy: 0.45, hz: 0.3, x: c.x, y: 0.45, z: c.z });
  return out;
}

/* ------------------------------- géométries ------------------------------- */

function lathe(points: [number, number][], segments = 30): THREE.LatheGeometry {
  return new THREE.LatheGeometry(
    points.map(([x, y]) => new THREE.Vector2(x, y)),
    segments,
  );
}

/** Vase en grès : panse basse, col resserré. */
function vesselGeometry(scale = 1): THREE.BufferGeometry {
  const pts: [number, number][] = [
    [0.001, 0],
    [0.09, 0],
    [0.115, 0.012],
    [0.145, 0.06],
    [0.152, 0.115],
    [0.138, 0.17],
    [0.105, 0.205],
    [0.093, 0.225],
    [0.1, 0.24],
    [0.001, 0.24],
  ];
  const g = lathe(pts, 34);
  g.scale(scale, scale, scale);
  return g;
}

/** Coupe basse en céramique (sur la console). */
function bowlGeometry(scale = 1): THREE.BufferGeometry {
  const pts: [number, number][] = [
    [0.001, 0],
    [0.075, 0],
    [0.115, 0.03],
    [0.145, 0.075],
    [0.15, 0.09],
    [0.138, 0.092],
    [0.12, 0.062],
    [0.09, 0.022],
    [0.001, 0.02],
  ];
  const g = lathe(pts, 30);
  g.scale(scale, scale, scale);
  return g;
}

export interface FurnitureMaterials {
  oak: THREE.MeshStandardMaterial;
  lacquer: THREE.MeshPhysicalMaterial;
  ceramic: THREE.MeshPhysicalMaterial;
  paper: THREE.MeshStandardMaterial;
  bronze: THREE.MeshStandardMaterial;
}

export function furnitureMaterials(aniso: number, maxSize = 2048): FurnitureMaterials {
  const oakMap = oakTexture(aniso, 1, maxSize);
  return {
    oak: new THREE.MeshStandardMaterial({
      map: oakMap,
      color: 0xffffff,
      roughness: 0.52,
      metalness: 0,
      envMapIntensity: 0.45,
    }),
    lacquer: new THREE.MeshPhysicalMaterial({
      color: 0xe9e5dd,
      roughness: 0.34,
      metalness: 0,
      clearcoat: 0.55,
      clearcoatRoughness: 0.28,
      envMapIntensity: 0.55,
    }),
    ceramic: new THREE.MeshPhysicalMaterial({
      color: 0x55504a,
      roughness: 0.36,
      clearcoat: 0.7,
      clearcoatRoughness: 0.22,
      envMapIntensity: 0.7,
    }),
    paper: new THREE.MeshStandardMaterial({ color: 0xe8e2d4, roughness: 0.9, envMapIntensity: 0.15 }),
    bronze: new THREE.MeshStandardMaterial({
      color: 0x8a7350,
      roughness: 0.35,
      metalness: 0.85,
      envMapIntensity: 1.0,
    }),
  };
}

/**
 * Construit tous les meshes du mobilier (fusionnés par matériau) dans un seul Group.
 * `colliders` documente les volumes bloquants pour Rapier (voir furnitureColliders).
 */
export function buildFurniture(layout: Layout, mats: FurnitureMaterials, shadows: boolean): THREE.Group {
  const group = new THREE.Group();
  group.name = 'mobilier';
  const oak: THREE.BufferGeometry[] = [];
  const lacquer: THREE.BufferGeometry[] = [];
  const ceramic: THREE.BufferGeometry[] = [];
  const paper: THREE.BufferGeometry[] = [];
  const bronze: THREE.BufferGeometry[] = [];

  const push = (
    src: THREE.BufferGeometry,
    arr: THREE.BufferGeometry[],
    x: number,
    y: number,
    z: number,
    ry = 0,
  ): void => {
    // toutes les pièces fusionnées doivent avoir le même jeu d'attributs : on
    // dé-indexe systématiquement (les primitives three sont indexées, wood.ts non)
    const g = src.index ? src.toNonIndexed() : src;
    if (g !== src) src.dispose();
    if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    arr.push(g);
  };

  // ---- bancs : plateau massif chanfreiné, joues en retrait sur pieds engagés ----
  // Un banc de galerie doit se lire d'un coup : une ligne horizontale franche, deux
  // appuis fins, une ligne d'ombre au sol. Les joues s'arrêtent à 6 cm du sol sur un
  // patin en retrait — c'est ce détail qui évite l'effet « table de pique-nique ».
  //
  // C2 (arbitrage A2) — **assemblages lisibles** : ce banc était « un plateau + quatre
  // pieds » (constat de la critique). Il reçoit maintenant ce qu'on voit sur un vrai banc
  // de menuisier à 1 m, en volume et non en texture :
  //   • une **entretoise** basse entre les joues ;
  //   • quatre **tenons débouchants** qui traversent les joues de part en part et
  //     affleurent leur face extérieure (le détail qui dit « assemblage », pas « moulage ») ;
  //   • quatre **claies** (clavettes) en coin dans les tenons ;
  //   • un **sabot** de 6 mm sous chaque joue, en retrait, qui pose le banc sur le parquet.
  // Coût : 0 draw call (tout est fusionné dans la même géométrie de chêne).
  const benchL = BENCH_L;
  const benchD = BENCH_D;
  const benchH = 0.44;
  const topT = 0.045;
  const joueW = benchD - 0.08;
  for (const spot of benchPlacements(layout)) {
    if (hasExternalProp('bench')) break;
    const rot = spot.alongX ? Math.PI / 2 : 0;
    // Le banc est construit dans son repère local (longueur selon z) puis tourné :
    // `push` applique la rotation avant la translation, donc l'axe suit le mur du fond.
    const part = (src: THREE.BufferGeometry, ly: number, lz: number): void => {
      src.translate(0, ly, lz);
      push(src, oak, spot.x, 0, spot.z, rot);
    };
    // plateau
    part(
      timberGeometry({ length: benchL, width: benchD, height: topT, chamfer: 0.007, tileV: 1.9 }),
      benchH - topT / 2,
      0,
    );
    for (const sz of [-1, 1]) {
      const lz = sz * (benchL / 2 - 0.2);
      // joue
      part(
        timberY({ length: benchH - topT - 0.07, width: benchD - 0.08, height: 0.048, chamfer: 0.005, tileV: 1.2 }),
        0.07,
        lz,
      );
      // sabot : 6 mm, en retrait de 15 mm sur tout le pourtour
      part(
        timberY({ length: 0.07, width: joueW - 0.03, height: 0.042, chamfer: 0.004, tileV: 1 }),
        0,
        lz,
      );
      // tenons débouchants : ils sortent de 6 mm de la face extérieure de la joue
      for (const sx of [-1, 1]) {
        const tenonY = benchH - topT - 0.055;
        const face = sx * (joueW / 2 + 0.003);
        // tenon
        const t = new THREE.BoxGeometry(0.012, 0.05, 0.075);
        t.translate(face, tenonY, lz);
        push(t, oak, spot.x, 0, spot.z, rot);
        // claie (clavette) enfoncée dans le tenon, légèrement de biais
        const k = new THREE.BoxGeometry(0.014, 0.072, 0.012);
        k.rotateX(0.06);
        k.translate(face, tenonY + 0.012, lz);
        push(k, oak, spot.x, 0, spot.z, rot);
      }
    }
    // traverse basse (entretoise)
    part(
      timberGeometry({ length: benchL - 0.46, width: 0.04, height: 0.055, chamfer: 0.005, tileV: 1.4 }),
      0.19,
      0,
    );
  }

  // ---- socles laqués : fût sur socle en retrait (effet « posé ») + objet ----
  pedestalPlacements(layout).forEach((p, i) => {
    // socle en retrait (2 cm) → ligne d'ombre au sol
    push(new THREE.BoxGeometry(0.35, 0.032, 0.35), lacquer, p.x, 0.016, p.z);
    // fût
    push(prismY(0.4, 0.4, 0.875, 0.005), lacquer, p.x, 0.032, p.z);
    // objet exposé (vase ou coupe, alterné)
    const obj = i % 2 === 0 ? vesselGeometry(1.25) : bowlGeometry(1.1);
    push(obj, ceramic, p.x, 0.907, p.z, i * 1.1);
  });

  // ---- console du mur du fond : plateau, pieds fuselés, livres, coupe ----
  const c = consoleSpec(layout);
  const topW = 1.74;
  const topD = 0.44;
  push(
    timberX({ length: topW, width: topD, height: 0.048, chamfer: 0.006, tileV: 1.7 }),
    oak,
    c.x,
    0.86,
    c.z,
  );
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const leg = timberY({ length: 0.836, width: 0.042, height: 0.042, chamfer: 0.005, tileV: 1.7 });
      leg.scale(1, 1, 1);
      push(leg, oak, c.x + sx * (topW / 2 - 0.1), 0, c.z + sz * (topD / 2 - 0.09));
    }
  }
  push(
    timberX({ length: topW - 0.24, width: 0.03, height: 0.05, chamfer: 0.004, tileV: 1.5 }),
    oak,
    c.x,
    0.2,
    c.z,
  );
  // pile de livres
  let y = 0.884;
  const books: { w: number; d: number; h: number; r: number }[] = [
    { w: 0.3, d: 0.22, h: 0.045, r: 0.06 },
    { w: 0.27, d: 0.2, h: 0.038, r: -0.04 },
    { w: 0.24, d: 0.18, h: 0.03, r: 0.11 },
  ];
  for (const b of books) {
    const g = new THREE.BoxGeometry(b.w, b.h, b.d);
    push(g, paper, c.x - 0.44, y + b.h / 2, c.z + 0.01, b.r);
    y += b.h;
  }
  push(bowlGeometry(1.0), ceramic, c.x + 0.16, 0.884, c.z - 0.02, 0.6);

  const add = (parts: THREE.BufferGeometry[], mat: THREE.Material, name: string): void => {
    if (parts.length === 0) return;
    const merged = mergeGeometries(parts, false);
    for (const p of parts) p.dispose();
    if (!merged) return;
    const m = new THREE.Mesh(merged, mat);
    m.name = name;
    m.castShadow = shadows;
    m.receiveShadow = shadows;
    group.add(m);
  };
  add(oak, mats.oak, 'mobilier-chene');
  add(lacquer, mats.lacquer, 'socles');
  add(ceramic, mats.ceramic, 'ceramiques');
  add(paper, mats.paper, 'livres');
  add(bronze, mats.bronze, 'bronze');

  // ---- Asset externe (voir l'en-tête et `prop-assets.ts`) ----
  // Chargé seulement si `PROP_SOURCES.bench.url` est renseigné : une instance par banc,
  // à la position et à la rotation de la version procédurale. Le reste du mobilier
  // (socles, console) continue de vivre ici.
  if (hasExternalProp('bench')) {
    void resolveProp('bench', shadows).then((prop) => {
      if (!prop) return;
      for (const spot of benchPlacements(layout)) {
        const inst = prop.root.clone(true);
        inst.position.set(spot.x, 0, spot.z);
        inst.rotation.y = spot.alongX ? Math.PI / 2 : 0;
        inst.name = 'banc-asset';
        group.add(inst);
      }
    });
  }

  return group;
}
