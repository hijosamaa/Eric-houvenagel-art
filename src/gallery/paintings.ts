import * as THREE from 'three';

import type { Layout, PlacedWork } from './layout';

import type { Work } from '../types';

import { MeshBVH, acceleratedRaycast, computeBoundsTree, disposeBoundsTree } from 'three-mesh-bvh';

import { WALL_FACE_Z, buildFrame, type FrameBuild } from './frames';

// Patch unique (niveau module) : raycast accéléré par BVH quand geometry.boundsTree
// est présent, sinon retombe sur le raycast three d'origine (comportement identique).
// Le flag raycaster.firstHitOnly = true (voir controls.ts / main.ts) ne garde que le hit le plus proche.
THREE.Mesh.prototype.raycast = acceleratedRaycast;
THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;

export interface PaintingEntry {
  placed: PlacedWork;
  group: THREE.Group;
  imageMesh: THREE.Mesh;
  frame: FrameBuild;
  tex: THREE.Texture | null;
  loaded: boolean;
  loadStarted: boolean;
}

/**
 * Émissif de la toile (P0-3) : la luminance doit venir de la lumière, pas du matériau.
 * 0 au repos, 0,03 au survol — le survol est porté par le spot (`TABLE_SPOT.hoverBoost`)
 * et par le curseur, pas par la toile qui s'« allume » comme un écran.
 */
const CANVAS_EMISSIVE_IDLE = 0;
const CANVAS_EMISSIVE_HOVER = 0.03;

/** Anisotropie minimale des toiles : le sujet ne doit pas être le moins bien filtré (P1-8). */
const CANVAS_MIN_ANISO = 8;
const CANVAS_MAX_ANISO = 16;

let hoveredId: string | null = null;

function applyHover(e: PaintingEntry): void {
  const mat = e.imageMesh.material as THREE.MeshStandardMaterial;
  const active = e.placed.work.id === hoveredId;
  mat.emissiveIntensity = active && e.loaded ? CANVAS_EMISSIVE_HOVER : CANVAS_EMISSIVE_IDLE;
  // Le tableau ne BOUGE PAS au survol (le scale 1.012 faisait « fake ») : seul le spot
  // et le curseur « Voir » répondent (voir main.ts).
}

export function setHovered(id: string | null, entries: PaintingEntry[]): void {
  hoveredId = id;
  for (const e of entries) applyHover(e);
}

function truncate(s: string, n: number): string {
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
}

// ---------- Atlas de cartels : 1 texture pour toutes les œuvres ----------
//
// C2 a réécrit le cartel : c'était un « sticker ». Mesure avant : **52 × 32 px** à
// 2,9 m, texte de 4 px, filet noir de 1 px collé au bord, aucune épaisseur, aucune ombre.
// Un cartel de musée est un objet imprimé : du papier, **quatre lignes** hiérarchisées,
// un filet intérieur, une carte de 6 mm et l'ombre de la feuille sur le mur.
//
// Géométrie cible : **240 × 166 mm**, posé à 12 cm sous la moulure (une main). À 1,5 m
// (615 px/m pour 900 px de haut et 52° de champ), cela donne 148 px de large et une
// capitale de titre de 20 mm = **12,3 px** — le seuil de lisibilité du cahier des charges
// (≥ 120 px / ≥ 11 px). À 2,9 m il fait 86 px : illisible comme dans une vraie salle, mais
// juste de proportions, ce qui est demandé.
//
// L'atlas est en cellules **au format du cartel** (341 × 234 texels pour 2048/6) : le
// texte est dessiné à 341 px de large, donc ~1,4 texel par pixel d'écran à 0,9 m — net à
// la distance intime que C1 installe.
const ATLAS_SIZE = 2048;
const ATLAS_SIZE_BIG = 4096;
const ATLAS_COLS = 6;
/** Rapport hauteur/largeur du cartel (240 × 166 mm). */
const LABEL_ASPECT = 0.69;
/** Largeur du cartel (m) — dimension réelle d'une étiquette de salle imprimée. */
const CARTEL_W = 0.28;
/** Vide entre la moulure et le haut du cartel (m) : 12 cm, la « main ». */
const CARTEL_GAP = 0.12;
/** Nom porté par les cartels. Une seule ligne, en capitales espacées. */
export const CARTEL_ARTIST = 'Eric Houvenagel';
let atlasSize = ATLAS_SIZE;
let atlasCellW = ATLAS_SIZE / ATLAS_COLS;
let atlasCellH = atlasCellW * LABEL_ASPECT;

/**
 * Une ligne du cartel, décrite en fraction de la hauteur de la cellule : c'est ce qui
 * permet à la mesure de contrôle de calculer la taille de texte **effective** en px
 * (voir `label.userData.lines`).
 */
interface LabelLine {
  text: string;
  /** Corps en fraction de la hauteur du cartel. */
  size: number;
  /** Hauteur de capitale rapportée au corps (Georgia ≈ 0,70 ; Inter ≈ 0,72). */
  cap: number;
  font: string;
  color: string;
  /** Ordonnée (fraction de la hauteur de la cellule, ligne de base). */
  y: number;
  spacing?: number;
}

/** Contexte de mesure partagé (aucun rendu) : ajustement typographique du cartel. */
const measureCtx = document.createElement('canvas').getContext('2d');

/**
 * Taille de fonte **ajustée à la largeur** du cartel.
 *
 * Un cartel de musée ne rogne pas un titre : il le compose. On demande donc la taille
 * nominale la plus grande possible (0,158 de la hauteur du cartel = 26 mm, soit une
 * capitale de 18 mm → **11,2 px à 1,5 m**, le seuil du cahier des charges) puis on la
 * réduit si la ligne ne tient pas dans la largeur utile. Un titre court (« Littoral »)
 * garde 26 mm, un titre long (« Maison blanche, ciel mauve ») descend à ~19 mm.
 */
function fitFontSize(line: LabelLine, nominal: number, maxPx: number): number {
  if (!measureCtx) return nominal;
  measureCtx.font = `${line.font.includes('Georgia') ? 'italic ' : ''}${Math.round(nominal)}px ${line.font}`;
  const w = measureCtx.measureText(line.text).width + (line.spacing ?? 0) * nominal * line.text.length;
  if (w <= maxPx || w === 0) return nominal;
  return Math.max(nominal * 0.62, nominal * (maxPx / w));
}

function labelLines(work: Work, roomName: string): LabelLine[] {
  const medium = work.medium.replace(/\s*\(.*?\)\s*/g, ' ').trim();
  const year = work.year > 0 ? String(work.year) : '';
  return [
    {
      text: CARTEL_ARTIST.toUpperCase(),
      size: 0.052, cap: 0.72, font: 'Inter, system-ui, sans-serif',
      color: '#4a463e', y: 0.2, spacing: 0.24,
    },
    {
      text: truncate(work.title, 28),
      size: 0.158, cap: 0.7, font: 'Georgia, "Times New Roman", serif',
      color: '#15181c', y: 0.47,
    },
    {
      text: truncate([medium, work.dimensions].filter(Boolean).join(', '), 46),
      size: 0.052, cap: 0.72, font: 'Inter, system-ui, sans-serif',
      color: '#3b3833', y: 0.68,
    },
    {
      text: truncate([year, roomName].filter(Boolean).join(' · '), 40),
      size: 0.046, cap: 0.72, font: 'Inter, system-ui, sans-serif',
      color: '#5a554b', y: 0.85, spacing: 0.06,
    },
  ];
}

function drawLabel(
  g: CanvasRenderingContext2D,
  work: Work,
  roomName: string,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  // Papier : crème neutre, très légèrement plus clair en haut (la lumière vient du
  // plafond). Une carte blanche en MeshBasicMaterial s'allumait comme une boîte à
  // lumière ; ici c'est un papier éclairé comme le mur, mais dont l'albédo (0,94) est
  // supérieur à celui de la chaux (0,79).
  const grad = g.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, '#fdfaf3');
  grad.addColorStop(0.55, '#f9f5ec');
  grad.addColorStop(1, '#f3eee3');
  g.fillStyle = grad;
  g.fillRect(x, y, w, h);
  // Filet intérieur : une règle imprimée, pas un contour d'auto-collant. 2 texels sur
  // 341 = 1,4 mm sur le papier, gris chaud, à 3 % du bord.
  const inset = Math.round(w * 0.032);
  g.strokeStyle = 'rgba(112,104,88,0.42)';
  g.lineWidth = Math.max(1, Math.round(w * 0.004));
  g.strokeRect(x + inset, y + inset, w - inset * 2, h - inset * 2);

  const pad = Math.round(w * 0.07);
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  for (const line of labelLines(work, roomName)) {
    // ajustement à la largeur (voir fitFontSize) : le titre perd de la taille plutôt
    // que d'être rogné, et garde au moins 11 px de capitale à 1,5 m sur les titres courts.
    const nominal = h * line.size;
    const size = fitFontSize(line, nominal, w - pad * 2);
    g.fillStyle = line.color;
    g.font = `${line.font.includes('Georgia') ? 'italic ' : ''}${size.toFixed(1)}px ${line.font}`;
    g.letterSpacing = `${(size * (line.spacing ?? 0)).toFixed(2)}px`;
    g.fillText(line.text, x + pad, y + h * line.y, w - pad * 2);
  }
  g.letterSpacing = '0px';
}

function buildLabelAtlas(works: Work[], rooms: string[]): THREE.CanvasTexture {
  const rowsNeeded = Math.ceil(works.length / ATLAS_COLS);
  const sizeFor = (s: number): { size: number; cw: number; ch: number } => {
    const cw = s / ATLAS_COLS;
    return { size: s, cw, ch: cw * LABEL_ASPECT };
  };
  let layout = sizeFor(ATLAS_SIZE);
  if (rowsNeeded > Math.floor(layout.size / layout.ch)) layout = sizeFor(ATLAS_SIZE_BIG);
  atlasSize = layout.size;
  atlasCellW = layout.cw;
  atlasCellH = layout.ch;
  const c = document.createElement('canvas');
  c.width = c.height = layout.size;
  const g = c.getContext('2d');
  if (!g) throw new Error('Contexte 2D indisponible');
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, layout.size, layout.size);
  works.forEach((w, i) => {
    const col = i % ATLAS_COLS;
    const row = Math.floor(i / ATLAS_COLS);
    drawLabel(g, w, rooms[i] ?? '', col * layout.cw, row * layout.ch, layout.cw, layout.ch);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/**
 * Ombre **de la feuille** sur le mur : un dégradé rectangulaire doux, partagé.
 *
 * Toutes les ombres de cartel sont fusionnées dans **une** géométrie au moment de la
 * construction (voir `buildPaintings`) : 15 cartels coûtent donc 1 draw call d'ombre,
 * pas 15. Un cartel décollé du mur de 6 mm projette une ombre qui meurt en 2 cm.
 */
function cartelShadowTexture(): THREE.CanvasTexture {
  const w = 96;
  const h = 66;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (!g) throw new Error('Contexte 2D indisponible');
  g.fillStyle = '#000000';
  g.filter = 'blur(3px)';
  g.fillRect(10, 10, w - 20, h - 20);
  g.filter = 'none';
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

/**
 * Halo d'ombre de contact **sur le mur**, autour du cadre.
 *
 * Un cadre de 7 cm de saillie projette sur le parement une ombre qui meurt en 4 à 8 cm.
 * Elle manquait totalement : la mesure donnait 150 ± 2,3 sur le mur à 10 cm sous un
 * cadre, c'est-à-dire **exactement la valeur du mur nu**. C'est ce détail qui fait la
 * différence entre une image de synthèse et une photo d'accrochage.
 *
 * Un seul matériau et un seul dégradé sont partagés : 30 quads, 1 texture, 1 draw call
 * par toile (les quads sont fusionnés avec le groupe de l'œuvre, donc rien de plus).
 */
function wallHaloTexture(): THREE.CanvasTexture {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  if (!g) throw new Error('Contexte 2D indisponible');
  // cœur plein (caché derrière le cadre) puis décroissance : l'ombre ne se voit que dans
  // la couronne, entre le bord du cadre et 8 cm plus loin.
  const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  grad.addColorStop(0, 'rgba(255,255,255,0.9)');
  grad.addColorStop(0.62, 'rgba(255,255,255,0.62)');
  grad.addColorStop(0.8, 'rgba(255,255,255,0.34)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, s, s);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

function labelGeometry(index: number, w: number, h: number): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(w, h);
  const col = index % ATLAS_COLS;
  const row = Math.floor(index / ATLAS_COLS);
  const u0 = col / ATLAS_COLS;
  const du = 1 / ATLAS_COLS;
  const dv = atlasCellH / atlasSize;
  const v0 = 1 - (row + 1) * dv; // flipY : la rangée 0 est en haut du canvas
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, u0 + uv.getX(i) * du, v0 + uv.getY(i) * dv);
  }
  uv.needsUpdate = true;
  return geo;
}

// -----------------------------------------------------------------------------

/**
 * Construit les œuvres : cadre + passe-partout + luminaire via `frames.ts` (P0-1, P0-2),
 * toile seule à recevoir la texture.
 *
 * `coarse` est optionnel pour rester compatible avec l'appel actuel de `main.ts` ;
 * il ne sert qu'à couper le verre de la variante muséale.
 */
export function buildPaintings(
  scene: THREE.Scene,
  layout: Layout,
  shadows: boolean,
  coarse = false,
): PaintingEntry[] {
  const atlas = buildLabelAtlas(layout.placed.map((p) => p.work), layout.placed.map((p) => p.roomName));
  const labelMat = new THREE.MeshStandardMaterial({ map: atlas, roughness: 0.94, envMapIntensity: 0.12 });
  const haloMat = new THREE.MeshBasicMaterial({
    map: wallHaloTexture(),
    color: 0x2a2118,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
    fog: true,
  });
  const entries: PaintingEntry[] = [];
  /** Sommets des ombres de cartel, en **monde** : une seule géométrie pour les 15. */
  const shadowPos: number[] = [];
  const shadowUv: number[] = [];

  layout.placed.forEach((p, i) => {
    const group = new THREE.Group();
    group.position.set(p.x, p.y, p.z);
    // +π/2 quand le tableau est au mur gauche (faceX = +1) : la normale +z locale part
    // vers +x, c'est-à-dire vers la salle.
    group.rotation.y = p.rotY;

    // Cadres : dorure pour les huiles, moulure fine noire pour les œuvres sur papier.
    // Un cadre doré de 70 mm autour d'une aquarelle de 30 cm pesait plus lourd que le
    // sujet ; à l'inverse, une moulure noire sur une huile de 1 m fait « galerie
    // contemporaine » et jure avec la matière. La variante suit donc la technique.
    const onPaper = /aquarelle|gouache|papier|encre/i.test(p.work.medium);
    const variant = onPaper ? 'paper' : i % 4 === 1 ? 'museum' : 'gilt';
    const frame = buildFrame(p.w, p.h, { shadows, coarse, variant });
    group.add(frame.root);

    // Toile : plan nu, mate (pas de vernis spéculaire qui refléterait la verrière),
    // BVH pour le picking.
    const imgMat = new THREE.MeshStandardMaterial({
      color: 0xe3ded6,
      // Papier mat : roughness 1 étale le reflet de l'appareil en un voile large.
      // Avec 0,8 le spot dessinait une petite tache blanche nette sur la toile.
      roughness: 1,
      metalness: 0,
      envMapIntensity: 0.06,
    });
    const imgGeo = new THREE.PlaneGeometry(p.w, p.h);
    imgGeo.boundsTree = new MeshBVH(imgGeo);
    const imageMesh = new THREE.Mesh(imgGeo, imgMat);
    imageMesh.position.z = frame.imageZ;
    imageMesh.userData.workId = p.work.id;
    imageMesh.name = 'toile';
    group.add(imageMesh);

    // Halo d'ombre de contact : 1 mm devant le parement, débord de 9 cm.
    const halo = new THREE.Mesh(
      new THREE.PlaneGeometry(frame.halfWidth * 2 + 0.18, frame.halfHeight * 2 + 0.18),
      haloMat,
    );
    halo.position.z = WALL_FACE_Z + 0.002;
    halo.name = 'halo-cadre';
    group.add(halo);

    // Cartel — 240 × 166 mm, **12 cm sous la moulure**, posé sur une carte de 6 mm, avec
    // l'ombre de la feuille sur le mur. Voir l'en-tête de l'atlas pour les mesures et le
    // pourquoi de chaque chiffre.
    //
    // Largeur **fixe** : un cartel de musée a une dimension de papier constante, sinon la
    // même salle montre trois tailles d'étiquettes selon la taille des toiles (c'était le
    // cas : 14,8 cm sous une aquarelle de 32 cm, 24,8 cm sous une huile de 1 m).
    const cartelW = CARTEL_W;
    const cartelH = cartelW * LABEL_ASPECT;
    const boardMat = new THREE.MeshStandardMaterial({
      color: 0xf4efe4,
      roughness: 0.9,
      envMapIntensity: 0.18,
      // 6 mm de carte : une tranche claire, jamais un liseré noir.
    });
    const cartelY = -(frame.halfHeight + CARTEL_GAP + cartelH / 2);
    // carte (6 mm) : dos à 4 mm du nu du mur, face avant à 10 mm
    const board = new THREE.Mesh(new THREE.BoxGeometry(cartelW, cartelH, 0.006), boardMat);
    board.position.set(0, cartelY, 0.05);
    board.receiveShadow = shadows;
    board.name = 'cartel-plaque';
    group.add(board);
    // papier imprimé, 1 mm devant la carte
    const label = new THREE.Mesh(labelGeometry(i, cartelW - 0.004, cartelH - 0.004), labelMat);
    label.position.set(0, cartelY, 0.0535);
    label.name = 'cartel';
    // Métriques publiées pour la mesure de contrôle (taille de texte effective).
    label.userData.label = {
      wM: cartelW,
      hM: cartelH,
      gapM: CARTEL_GAP,
      lines: labelLines(p.work, p.roomName).map((l) => {
        // taille **après ajustement** : c'est elle qui est imprimée, donc c'est elle qu'on
        // publie (la mesure de contrôle doit lire 11 px de capitale à 1,5 m sur le titre).
        const cellW = atlasCellW - 2 * Math.round(atlasCellW * 0.07);
        const sizePx = fitFontSize(l, atlasCellH * l.size, cellW);
        const sizeMm = (sizePx / atlasCellH) * cartelH * 1000;
        return {
          text: l.text,
          /** corps en mm sur le papier */
          sizeMm: +sizeMm.toFixed(1),
          /** hauteur de capitale en mm */
          capMm: +(sizeMm * l.cap).toFixed(1),
        };
      }),
    };
    group.add(label);

    // Ombre de la feuille : quad en **monde**, fusionné pour tous les cartels (1 draw
    // call). Décalée de 8 mm vers le bas et de 12 mm plus large que la carte : la lumière
    // vient du luminaire au-dessus du cadre, l'ombre tombe donc sous la feuille.
    {
      const sw = cartelW + 0.03;
      const sh = cartelH + 0.03;
      const cy = cartelY - 0.008;
      const cz = 0.0458;
      const cos = Math.cos(p.rotY);
      const sin = Math.sin(p.rotY);
      const corner = (lx: number, ly: number): [number, number, number] => [
        p.x + lx * cos + cz * sin,
        p.y + cy + ly,
        p.z - lx * sin + cz * cos,
      ];
      const c0 = corner(-sw / 2, -sh / 2);
      const c1 = corner(sw / 2, -sh / 2);
      const c2 = corner(sw / 2, sh / 2);
      const c3 = corner(-sw / 2, sh / 2);
      const tri = (a: [number, number, number], b: [number, number, number], c: [number, number, number],
        ua: [number, number], ub: [number, number], uc: [number, number]): void => {
        shadowPos.push(...a, ...b, ...c);
        shadowUv.push(...ua, ...ub, ...uc);
      };
      tri(c0, c1, c2, [0, 0], [1, 0], [1, 1]);
      tri(c0, c2, c3, [0, 0], [1, 1], [0, 1]);
    }

    scene.add(group);
    entries.push({ placed: p, group, imageMesh, frame, tex: null, loaded: false, loadStarted: false });
  });

  // ---- Ombres de cartel : une seule géométrie, un seul matériau, 1 draw call ----
  if (shadowPos.length > 0) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(shadowPos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(shadowUv, 2));
    const shadow = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({
        map: cartelShadowTexture(),
        color: 0x2b241c,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        fog: true,
      }),
    );
    shadow.name = 'ombres-cartels';
    shadow.renderOrder = 1;
    scene.add(shadow);
  }

  return entries;
}

export function ensureTexture(entry: PaintingEntry, baseUrl: string, aniso: number, onLoad?: () => void): void {
  if (entry.loadStarted) return;
  entry.loadStarted = true;
  new THREE.TextureLoader().load(baseUrl + entry.placed.work.image, (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    // P1-8 : les toiles sont vues en incidence rasante (mur latéral) ; 8 minimum, 16 si
    // le renderer le permet (three borne à `capabilities.getMaxAnisotropy()`).
    tex.anisotropy = Math.min(CANVAS_MAX_ANISO, Math.max(CANVAS_MIN_ANISO, aniso));
    const mat = entry.imageMesh.material as THREE.MeshStandardMaterial;
    mat.map = tex;
    // L'emissiveMap reste branchée : c'est le canal du survol (intensité 0,03), donc
    // aucune texture supplémentaire et aucun re-upload au hover.
    mat.emissiveMap = tex;
    mat.emissive = new THREE.Color(0xffffff);
    mat.color.set(0xffffff);
    mat.needsUpdate = true;
    entry.tex = tex;
    entry.loaded = true;
    applyHover(entry);
    onLoad?.();
  });
}

/** Libère la texture GPU d'une œuvre trop éloignée (LRU) — rechargeable via ensureTexture. */
export function releaseTexture(entry: PaintingEntry): void {
  if (!entry.loaded) return;
  entry.tex?.dispose();
  entry.tex = null;
  const mat = entry.imageMesh.material as THREE.MeshStandardMaterial;
  mat.map = null;
  mat.emissiveMap = null;
  mat.color.set(0xe3ded6);
  mat.needsUpdate = true;
  entry.loaded = false;
  entry.loadStarted = false;
}
