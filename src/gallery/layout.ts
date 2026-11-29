import type { GalleryData } from '../types';

/**
 * Plan du lieu — **sas central, trois salles autour, parcours en boucle**.
 *
 * Ce qui a changé (et pourquoi) : la version précédente était une **enfilade** le long de
 * −z. Avec 30 œuvres à 2,8 m de pas, cela faisait 90 m de long pour 8,6 m de large, soit
 * un ratio de 10,5:1 — un couloir. Chaque salle mesurait 28 m de long, et l'on n'y voyait
 * jamais autre chose qu'un mur qui fuit.
 *
 * Ici le plan est **compact et bouclé** :
 *
 * ```
 *            ┌──────────────┐
 *            │   MARINES    │  15 × 15
 *            └──────┬───────┘
 *   ┌──────────┐    │    ┌──────────┐
 *   │ABSTRAKT. │────┼────│ FIGURES  │   sas 9,6 × 9,6 au centre
 *   └──────────┘    │    └──────────┘
 *            ┌──────┴───────┐
 *            │  entrée/nom  │
 *            └──────────────┘
 * ```
 *
 * Chaque salle est accrochée sur **trois murs** (4 + 2 + 4), la quatrième paroi portant la
 * baie vers le sas. Le parcours entre par la baie, fait le tour en U — un mur latéral, le
 * mur du fond, l'autre mur latéral — et ressort par la même baie. On traverse donc le sas
 * trois fois, comme dans un vrai musée : le hall lumineux est le pivot, chaque salle est
 * un cabinet sombre qu'on ouvre l'une après l'autre.
 *
 * Aucune ligne de vue ne dépasse 15 m, et le parcours **revient à son point de départ** —
 * il finit sur le mur du nom, face à l'entrée.
 */

/* ------------------------------- constantes ------------------------------- */

/** Épaisseur des murs (m). La ligne de mur est l'axe de la boîte. */
export const WALL_T = 0.24;
/** Hauteur de l'œil (m) — caméra guidée et capsule du mode libre. */
export const EYE_Y = 1.6;
/** Ordonnée du centre des toiles (m). */
export const WALL_Y = 1.55;
/**
 * Recul de **mise en page** (m) — il ne régit plus l'arrêt du visiteur.
 *
 * Sert encore à trois choses, toutes géométriques : la garde de 1,25 m qui empêche une
 * toile de tomber dans le congé, le jour latéral du mur du fond (`limV`) et la position
 * des congés du parcours. On le garde **constant, quel que soit le viewport**, pour que
 * l'accrochage soit le même au mur sur un téléphone et sur un écran large ; le recul
 * d'arrêt, lui, se calcule par œuvre (`standDistance`).
 */
export const VIEW_DIST = 2.85;
/**
 * Demi-côté du sas : **10,4 m de côté** (il faisait 12).
 *
 * C'est lui qui donne l'échelle de tout le plan : les salles font **exactement** la même
 * largeur que lui, de sorte que les quatre pièces se pavent sans se chevaucher. (Avec un
 * sas de 9,6 m et des salles de 15 m, les angles se superposaient de 2,7 m : une toile de
 * la salle Ouest traversait le mur de la salle Nord.)
 *
 * Pourquoi 10,4 et pas moins : le mur du fond d'une salle porte 2 toiles vues à 2,9 m ;
 * il faut `ROOM_LAT ≥ 10,2` pour que deux cadres de 1,7 m ne se chevauchent pas. À 10,4
 * la traversée du sas tombe sous 5 m et la pièce se meuble (banc, quatre plantes), à 12
 * elle restait un hall vide.
 */
export const SAS_HALF = 5.2;
/** Largeur intérieure d'une salle (m) — égale au côté du sas, par construction. */
export const ROOM_LAT = 10.4;
/** Profondeur intérieure d'une salle, depuis la baie (m). */
export const ROOM_DEPTH = 14;
/** Baie entre le sas et une salle (m). */
export const DOOR_W = 2.6;
export const DOOR_H = 2.9;
/** Hauteur du sas (m) — plus haut que deux salles, plus bas que la grande. */
export const LOBBY_H = 4.0;

/* ----------------------------- cadrage de l'arrêt ------------------------- */

/**
 * **Le cadrage est calculé par œuvre**, à partir de ses dimensions réelles en cm.
 *
 * Constat de départ (mesuré, `check-framing-c1.mjs`) : toutes les toiles étaient vues à
 * la même distance, donc une aquarelle de 32 cm occupait 1 % de l'écran et une huile de
 * 1 m 6 % — l'échelle du lieu ne se lisait pas, et les petits formats étaient illisibles.
 *
 * La règle est une formule à deux contraintes, sans table de valeurs :
 *
 *  1. **Lisibilité** : la toile occupe {@link FRAME_TARGET_H} (46 %) de la hauteur du
 *     viewport — au milieu de la bande 35–55 % arbitrée en A1.
 *  2. **Tenue dans le cadre** : le cadre (toile + moulure) ne dépasse pas
 *     {@link FRAME_FIT} de la hauteur ni de la largeur, y compris du côté rapproché par
 *     le 3/4. Sur un écran portrait, c'est cette contrainte qui commande : à 390 px de
 *     large et 64° de champ vertical, il faut reculer de 2,4 m devant une huile carrée
 *     de 1 m pour la voir entière.
 *
 * Le recul retenu est le **maximum des trois**, borné à [{@link DIST_MIN}, {@link DIST_MAX}].
 */
export interface Framing {
  /** Champ vertical de la caméra (degrés). */
  fov: number;
  /** Format du viewport, largeur / hauteur. */
  aspect: number;
}

/** Part visée de la hauteur du viewport occupée par la toile (bande arbitrée : 35–55 %). */
export const FRAME_TARGET_H = 0.46;
/**
 * Part maximale du viewport occupée par le cadre : au-delà de 96 % de la hauteur **ou**
 * de la largeur, un coin est tranché par le bord. La borne est appliquée au cadre *à plat*
 * (sans le `cos θ` du 3/4), donc la marge réelle mesurée à l'écran est plus large que
 * 4 % : 11 à 15 % de blanc au bord, ce qui laisse respirer la moulure.
 */
export const FRAME_FIT = 0.96;
/** Moulure + passe-partout de chaque côté (m) — même valeur que `spread()`. */
export const FRAME_MARGIN = 0.13;
/**
 * Rayon d'influence d'un arrêt pour le recalage du cadrage (m de parcours). Au-delà, la
 * pose est celle du tracé, sans correction : on ne veut pas que le recul d'une toile
 * déforme la marche dans le sas.
 */
const STOP_BLEND = 1.8;
/** Marge ajoutée au jour calculé pour que le cadre voisin sorte franchement du champ (m). */
const GAP_EDGE = 0.12;
/** Recul minimal (m) : on ne colle pas le nez à la toile. */
export const DIST_MIN = 0.55;
/**
 * Recul maximal (m) : borne de sécurité, jamais atteinte par le catalogue actuel
 * (la plus grande toile, 1 m, demande 2,24 m à 46 %). Elle garantit qu'aucun arrêt ne
 * sort de la salle si un format extrême entrait un jour au catalogue.
 */
export const DIST_MAX = 2.6;

/**
 * Angle 3/4 de l'arrêt, par mur (degrés) : mur de gauche, mur du fond, mur de droite.
 *
 * Aucune toile n'est vue strictement de face : on s'approche de biais, comme un visiteur
 * qui vient de marcher le long du mur. L'angle est **constant par mur** pour que la
 * lumière, le reflet du verre et la lecture du cadre varient d'un mur à l'autre sans
 * jamais dépendre du hasard d'un arrêt.
 */
export const WALL_TILT_DEG = [15, 11, 17] as const;

/**
 * Champ vertical de la caméra selon le format du viewport (degrés).
 *
 * Paysage : 52°, la focale d'origine. Portrait : on ouvre progressivement jusqu'à 64°,
 * parce qu'à 52° le champ horizontal d'un téléphone (25°) ne montre qu'un mètre de mur à
 * 2 m — on ne comprend plus la pièce, et toute toile large se ferait couper. Au-delà de
 * 64° la perspective diverge trop (les montants verticaux s'ouvrent en éventail), et un
 * 78° essayé avant tassait la pièce au point de la rendre méconnaissable.
 */
export function fovForAspect(aspect: number): number {
  if (aspect >= 1) return 52;
  const t = clamp((1 - aspect) / 0.25, 0, 1);
  return 52 + 12 * t;
}

/**
 * Recul œil → toile pour un arrêt (m). Voir {@link Framing} pour la règle.
 * `w`/`h` = dimensions **de la toile** en mètres (le cadre ajoute `FRAME_MARGIN`),
 * `tiltDeg` = angle 3/4 du mur.
 *
 * Trois contraintes, dans cet ordre d'importance — la troisième n'existe qu'à cause du
 * 3/4 : vue de biais, la moitié du cadre la plus proche de l'œil est plus **près** de
 * `(w/2 + marge)·sin θ`, donc elle grossit et sort du bord avant le reste. Sans cette
 * correction, deux petits formats paysage (36 × 25, 40 × 28) avaient la moulure tranchée
 * par le bord de l'écran alors que la toile, elle, tenait.
 */
export function standDistance(w: number, h: number, framing: Framing, tiltDeg = 0): number {
  const fov = clamp(framing.fov, 20, 90);
  const aspect = Math.max(0.2, framing.aspect);
  const tanHalf = Math.tan((fov * Math.PI) / 360);
  const frameW = w + 2 * FRAME_MARGIN;
  const frameH = h + 2 * FRAME_MARGIN;
  // 1. viser 46 % de la hauteur, au centre de la toile
  const byHeight = h / (2 * tanHalf * FRAME_TARGET_H);
  // 2. le cadre entier tient dans FRAME_FIT du bord, du côté rapproché
  const near = (frameW / 2) * Math.sin((tiltDeg * Math.PI) / 180);
  const byFitH = frameH / (2 * tanHalf * FRAME_FIT) + near;
  const byFitW = frameW / (2 * tanHalf * aspect * FRAME_FIT) + near;
  return clamp(Math.max(byHeight, byFitH, byFitW), DIST_MIN, DIST_MAX);
}

/* --------------------------------- types ---------------------------------- */

export interface Rect {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

/** Profil d'une pièce : c'est lui qui donne son caractère au volume. */
export interface RoomShell {
  height: number;
  /** Largeur de la verrière (m, 0 = pas de verrière). */
  skyW: number;
  /** Longueur de la verrière (m). */
  skyL: number;
  /** Nombre de poutres transversales. */
  beams: number;
}

export interface Room {
  id: string;
  name: string;
  /** True pour le sas : ce n'est pas une salle d'accrochage. */
  lobby?: boolean;
  /** Rectangle de la pièce, mesuré **aux axes de murs**. */
  rect: Rect;
  height: number;
  shell: RoomShell;
  /** Direction qui **entre** dans la pièce depuis sa baie (unitaire, axe-alignée). */
  inX: number;
  inZ: number;
  /** Centre de la baie, sur l'axe du mur. */
  doorX: number;
  doorZ: number;
}

/** Morceau de mur plein, prêt à extruder (et à collider). */
export interface WallPiece {
  /** 'x' : mur constant en z (il court selon x) ; 'z' : mur constant en x. */
  dir: 'x' | 'z';
  at: number;
  from: number;
  to: number;
  y0: number;
  y1: number;
  /** True si aucune pièce de l'autre côté (mur de façade). */
  outer: boolean;
}

/** Baie percée dans un mur. */
export interface Opening {
  dir: 'x' | 'z';
  at: number;
  from: number;
  to: number;
  /** Hauteur sous linteau. */
  h: number;
}

export interface PlacedWork {
  work: GalleryData['works'][number];
  /** Centre du cadre, au nu du mur. */
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  /** Rotation Y du cadre : la normale locale +z vise la salle. */
  rotY: number;
  /** Normale de la toile, vers l'intérieur de la salle (unitaire, axe-alignée). */
  nx: number;
  nz: number;
  roomId: string;
  roomName: string;
  /**
   * Pose d'observation (mode guidé) : le point d'où l'on regarde, **de biais** (3/4) et
   * à un recul calculé pour cette œuvre (`standDistance`). C'est aussi le centre du
   * palier de scroll.
   */
  viewX: number;
  viewZ: number;
  /** Recul retenu pour l'arrêt, du centre de la toile à l'œil (m). */
  viewDist: number;
  /** Angle 3/4 de l'arrêt (degrés) — voir `WALL_TILT_DEG`. */
  viewAngle: number;
  /** Cap (rad) qui vise le centre de la toile depuis l'arrêt. */
  viewYaw: number;
  /** Inclinaison (rad) qui vise le centre de la toile depuis l'arrêt. */
  viewPitch: number;
  /** Tangente du mur dans le sens de la marche (unitaire) : la base du 3/4. */
  tanX: number;
  tanZ: number;
  /**
   * True si le point d'arrêt a dû être ramené dans la pièce (marge de 0,5 m aux murs) :
   * exception géométrique assumée, signalée dans `docs/plan/c1-rapport.md`.
   */
  viewClamped: boolean;
  /** Position dans le **scroll** (0..1) : c'est là qu'il faut amener la page. */
  scrollT: number;
  /**
   * Position **curviligne** de l'arrêt (0..1). Les deux diffèrent depuis que le scroll est
   * repondéré : traverser le sas coûtait 8,7 fois le prix d'un pas d'une toile à l'autre
   * (4 830 px de molette dans un hall vide), donc chaque intervalle est plafonné.
   */
  viewU: number;
}

export interface PathNode {
  x: number;
  z: number;
  yaw: number;
  /** Inclinaison (rad) — 0 en marche, celle du `lookAt` de la toile à l'arrêt. */
  pitch?: number;
  /** Position curviligne (m) le long du parcours. */
  s: number;
  /** Index de l'œuvre dont c'est le palier d'arrêt. */
  work?: number;
}

export interface Layout {
  rooms: Room[];
  walls: WallPiece[];
  openings: Opening[];
  placed: PlacedWork[];
  /** Polyligne lissée du parcours guidé (échantillonnée). */
  path: PathNode[];
  /** Longueur totale du parcours (m). */
  length: number;
  /** Bornes du bâti. */
  bounds: Rect;
  /** Hauteur maximale. */
  height: number;
  /** Pose caméra pour u ∈ [0,1] du parcours. */
  at(u: number): { x: number; z: number; yaw: number; pitch: number };
  /**
   * Palier d'arrêt le plus proche de la position curviligne `u` : index de l'œuvre et
   * poids (1 sur le palier, 0 au-delà de quelques mètres de marche). Sert au recalage du
   * cadrage quand le format du viewport change après le chargement.
   */
  stopAt(u: number): { index: number; weight: number };
  /**
   * Pose d'arrêt d'une œuvre **recalculée** pour un format donné. Au format du chargement,
   * elle redonne exactement `placed[i].viewX/viewZ/viewYaw/viewPitch` ; sur un autre
   * format (rotation d'écran), elle redonne le recul juste — d'où le recalage à chaud.
   */
  standPose(
    index: number,
    framing: Framing,
  ): { x: number; z: number; yaw: number; pitch: number; dist: number; clamped: boolean };
}

/* -------------------------------- helpers --------------------------------- */

const r4 = (v: number): number => Math.round(v * 1e4) / 1e4;

/** Cap à donner à la caméra pour regarder dans la direction (dx, dz). */
export function yawFor(dx: number, dz: number): number {
  return Math.atan2(-dx, -dz);
}

/** Gauche d'une direction unitaire axis-alignée (repère x→droite, z→vers soi). */
function leftOf(dx: number, dz: number): [number, number] {
  return [dz, -dx];
}

const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));
const smooth = (u: number): number => {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
};

/**
 * Jour retenu entre deux cadres : on vise `gapTarget`, on resserre si le mur est court,
 * jamais sous 18 cm (deux moulures qui se touchent lisent comme un diptyque).
 */
function totalGap(sum: number, gapTarget: number, span: number, n: number): number {
  const fit = (span - sum) / (n - 1);
  return Math.max(0.18, Math.min(gapTarget, fit));
}

/** Pièce contenant un point (axes de murs inclus). */
export function zoneAt(layout: Layout, x: number, z: number): number {
  const rs = layout.rooms;
  for (let i = 0; i < rs.length; i++) {
    const r = rs[i].rect;
    if (x >= r.x0 - 1e-6 && x <= r.x1 + 1e-6 && z >= r.z0 - 1e-6 && z <= r.z1 + 1e-6) return i;
  }
  // hors bâti : la pièce la plus proche
  let best = 0;
  let bd = Infinity;
  rs.forEach((r, i) => {
    const cx = clamp(x, r.rect.x0, r.rect.x1);
    const cz = clamp(z, r.rect.z0, r.rect.z1);
    const d = Math.hypot(x - cx, z - cz);
    if (d < bd) {
      bd = d;
      best = i;
    }
  });
  return best;
}

/** Index de la salle d'accrochage (0..n-1) contenant le point, pour la numérotation. */
export function roomNumberAt(layout: Layout, x: number, z: number): number {
  const zi = zoneAt(layout, x, z);
  return layout.rooms.slice(0, zi).filter((r) => !r.lobby).length;
}

/** Index des pièces qui accrochent (le sas est en tête, `lobby`). */
export function roomZones(layout: Layout): Room[] {
  return layout.rooms.filter((r) => !r.lobby);
}

/** Quatre côtés d'un rectangle, avec la normale qui pointe vers l'intérieur. */
export function roomEdges(r: Rect): { dir: 'x' | 'z'; at: number; from: number; to: number; nx: number; nz: number }[] {
  return [
    { dir: 'x', at: r.z1, from: r.x0, to: r.x1, nx: 0, nz: -1 },
    { dir: 'x', at: r.z0, from: r.x0, to: r.x1, nx: 0, nz: 1 },
    { dir: 'z', at: r.x1, from: r.z0, to: r.z1, nx: -1, nz: 0 },
    { dir: 'z', at: r.x0, from: r.z0, to: r.z1, nx: 1, nz: 0 },
  ];
}

/**
 * Découpe une arête en tronçons, en retirant les baies qu'elle contient.
 * Sert aux plinthes et à la cimaise : elles doivent s'interrompre dans les passages.
 */
export function edgeRuns(
  edge: { dir: 'x' | 'z'; at: number; from: number; to: number },
  openings: Opening[],
  pad = 0,
): [number, number][] {
  const lo = Math.min(edge.from, edge.to);
  const hi = Math.max(edge.from, edge.to);
  const cuts = openings
    .filter((o) => o.dir === edge.dir && Math.abs(o.at - edge.at) < 1e-3)
    .map((o) => [o.from - pad, o.to + pad] as [number, number])
    .filter(([a, b]) => b > lo && a < hi)
    .sort((a, b) => a[0] - b[0]);
  const out: [number, number][] = [];
  let cur = lo;
  for (const [a, b] of cuts) {
    if (a > cur + 1e-3) out.push([cur, Math.min(a, hi)]);
    cur = Math.max(cur, b);
  }
  if (cur < hi - 1e-3) out.push([cur, hi]);
  return out;
}

/* ------------------------------ construction ------------------------------ */

interface Slot {
  inX: number;
  inZ: number;
}

/** Ordre de visite : nord, est, ouest, sud (sens des aiguilles, sas au centre). */
/**
 * Poutres transversales : **zéro**, volontairement.
 *
 * Chaque salle portait 2 poutres qui encadrent la verrière + 2 ou 3 traverses sous la
 * dalle + un bandeau peint autour de la trémie : six à sept pièces de bois au-dessus
 * d'une pièce de 10 m, vues d'en bas, et le plafond devenait plus occupé que les murs.
 * Il ne reste que les deux poutres qui bordent le puits de lumière et le bandeau de la
 * trémie — la charpente se lit, elle ne meuble plus.
 */
const SLOTS: Slot[] = [
  { inX: 0, inZ: -1 },
  { inX: 1, inZ: 0 },
  { inX: -1, inZ: 0 },
  { inX: 0, inZ: 1 },
];

const SHELLS: RoomShell[] = [
  // Marines : la grande salle, verrière large, plafond haut, une traverse qui porte.
  { height: 4.2, skyW: 3.6, skyL: 8.0, beams: 1 },
  // Paysages : plus basse, verrière plus étroite, une traverse.
  { height: 3.55, skyW: 3.0, skyL: 7.0, beams: 1 },
  // Figures : la plus basse et la plus resserrée — un cabinet, plafond nu.
  { height: 3.2, skyW: 2.4, skyL: 6.0, beams: 0 },
  // Architectures : intermédiaire, une traverse.
  { height: 3.8, skyW: 3.2, skyL: 7.4, beams: 1 },
];

const LOBBY_SHELL: RoomShell = { height: LOBBY_H, skyW: 2.6, skyL: 2.6, beams: 0 };

/**
 * Répartition des œuvres sur les trois murs d'une salle : [gauche, fond, droite].
 *
 * Le mur du fond est privilégié : c'est celui qu'on voit en entrant. Une salle de deux
 * toiles (un « cabinet » de figures) doit les montrer **toutes les deux** en face de la
 * baie, pas une de chaque côté qu'il faut aller chercher. Au-delà de neuf, l'espacement
 * se resserre mais **aucune œuvre n'est perdue**.
 */
function allocate(n: number): [number, number, number] {
  switch (n) {
    case 0:
      return [0, 0, 0];
    case 1:
      return [0, 1, 0];
    case 2:
      return [0, 2, 0];
    case 3:
      return [1, 1, 1];
    case 4:
      return [1, 2, 1];
    case 5:
      return [2, 1, 2];
    case 6:
      return [2, 2, 2];
    case 7:
      return [3, 1, 3];
    case 8:
      return [3, 2, 3];
    case 9:
      return [3, 3, 3];
    default: {
      const far = Math.min(4, Math.max(2, n - 8));
      const rest = n - far;
      const a = Math.ceil(rest / 2);
      return [a, far, rest - a];
    }
  }
}

/**
 * Rectangle d'une pièce pour un emplacement donné, mesuré aux axes de murs.
 *
 * La largeur latérale vaut `ROOM_LAT` = le côté du sas : les pièces se touchent
 * exactement, sans recouvrement. Un plan qui se recouvre produit des murs en double,
 * des toiles dans le mur du voisin et une physique qui bloque au milieu d'une salle.
 */
function rectForSlot(slot: Slot): Rect {
  const lat = ROOM_LAT / 2;
  const d = ROOM_DEPTH;
  if (slot.inZ === -1) return { x0: -lat, z0: -(SAS_HALF + d), x1: lat, z1: -SAS_HALF };
  if (slot.inZ === 1) return { x0: -lat, z0: SAS_HALF, x1: lat, z1: SAS_HALF + d };
  if (slot.inX === 1) return { x0: SAS_HALF, z0: -lat, x1: SAS_HALF + d, z1: lat };
  return { x0: -(SAS_HALF + d), z0: -lat, x1: -SAS_HALF, z1: lat };
}

/* --------------------------------- parcours -------------------------------- */

/* ------------------------------ entrée publique ---------------------------- */

/** Marge gardée entre un point d'arrêt et l'axe des murs de la pièce (m). */
const STAND_MARGIN = 0.5;

/**
 * Pose d'arrêt devant une toile : recul par œuvre (`standDistance`) et 3/4
 * (`tiltDeg`), cap et inclinaison **visant le centre de la toile**.
 *
 * C'est la seule fonction qui décide où l'on se tient ; `hang` l'appelle pour bâtir le
 * parcours et `layout.standPose` la rappelle quand le format du viewport change.
 *
 * Le point est ramené dans la pièce (marge `STAND_MARGIN`) : le 3/4 décale latéralement
 * de 0,2 à 0,7 m, et l'on ne veut pas poser l'arrêt dans le mur du voisin si une toile
 * venait à se rapprocher d'un angle.
 */
function standPoseOf(
  cx: number,
  cz: number,
  w: number,
  h: number,
  nx: number,
  nz: number,
  tx: number,
  tz: number,
  tiltDeg: number,
  framing: Framing,
  rect: Rect,
): { x: number; z: number; yaw: number; pitch: number; dist: number; clamped: boolean } {
  const d = standDistance(w, h, framing, tiltDeg);
  const th = (tiltDeg * Math.PI) / 180;
  // direction « de la toile vers l'œil » : la normale du mur (qui pointe dans la pièce),
  // tournée de tiltDeg vers l'avant de la marche
  const dx = nx * Math.cos(th) + tx * Math.sin(th);
  const dz = nz * Math.cos(th) + tz * Math.sin(th);
  let x = cx + dx * d;
  let z = cz + dz * d;
  const xc = clamp(x, rect.x0 + STAND_MARGIN, rect.x1 - STAND_MARGIN);
  const zc = clamp(z, rect.z0 + STAND_MARGIN, rect.z1 - STAND_MARGIN);
  const clamped = xc !== x || zc !== z;
  x = xc;
  z = zc;
  const dist = Math.max(1e-3, Math.hypot(cx - x, cz - z));
  return {
    x,
    z,
    yaw: yawFor(cx - x, cz - z),
    pitch: Math.atan2(WALL_Y - EYE_Y, dist),
    dist,
    clamped,
  };
}

export function computeLayout(data: GalleryData, framing?: Framing): Layout {
  /**
   * Format de référence pour les arrêts : celui du viewport au chargement. Sur un
   * téléphone, il ouvre le champ et fixe des reculs plus grands ; `standPose` permet de
   * recalculer la pose d'un arrêt si le format change après coup.
   */
  const fmt: Framing = framing ?? { fov: 52, aspect: 1.6 };
  const viewDist = VIEW_DIST;
  const roomsData = [...data.rooms].sort((a, b) => a.order - b.order);
  const roomIndexOf = (id: string): number => {
    const i = roomsData.findIndex((r) => r.id === id);
    return i === -1 ? roomsData.length : i;
  };

  const works = [...data.works].sort(
    (a, b) => roomIndexOf(a.room) - roomIndexOf(b.room) || a.order - b.order,
  );

  const nRooms = Math.max(1, Math.min(SLOTS.length, roomsData.length));

  // ---- pièces : le sas d'abord (index 0), puis les salles ----
  const rooms: Room[] = [
    {
      id: '__sas',
      name: 'Entrée',
      lobby: true,
      rect: { x0: -SAS_HALF, z0: -SAS_HALF, x1: SAS_HALF, z1: SAS_HALF },
      height: LOBBY_H,
      shell: LOBBY_SHELL,
      inX: 0,
      inZ: 1,
      doorX: 0,
      doorZ: SAS_HALF,
    },
  ];
  const openings: Opening[] = [];
  for (let i = 0; i < nRooms; i++) {
    const slot = SLOTS[i];
    const rect = rectForSlot(slot);
    const rd = roomsData[i];
    rooms.push({
      id: rd?.id ?? `room-${i}`,
      name: rd?.name ?? `Salle ${i + 1}`,
      rect,
      height: SHELLS[i % SHELLS.length].height,
      shell: SHELLS[i % SHELLS.length],
      inX: slot.inX,
      inZ: slot.inZ,
      doorX: slot.inX * SAS_HALF,
      doorZ: slot.inZ * SAS_HALF,
    });
    openings.push({
      dir: slot.inX === 0 ? 'x' : 'z',
      at: slot.inX === 0 ? slot.inZ * SAS_HALF : slot.inX * SAS_HALF,
      from: slot.inX === 0 ? -DOOR_W / 2 : -DOOR_W / 2,
      to: DOOR_W / 2,
      h: DOOR_H,
    });
  }

  // ---- murs : arêtes de chaque pièce, fusionnées par ligne ----
  interface Edge {
    dir: 'x' | 'z';
    at: number;
    from: number;
    to: number;
  }
  const groups = new Map<string, { line: Edge; spans: { from: number; to: number; h: number }[] }>();
  for (const room of rooms) {
    for (const e of roomEdges(room.rect)) {
      const key = `${e.dir}:${r4(e.at)}`;
      let g = groups.get(key);
      if (!g) {
        g = { line: { dir: e.dir, at: e.at, from: 0, to: 0 }, spans: [] };
        groups.set(key, g);
      }
      g.spans.push({ from: Math.min(e.from, e.to), to: Math.max(e.from, e.to), h: room.height });
    }
  }

  const walls: WallPiece[] = [];
  for (const g of groups.values()) {
    // découpe en intervalles élémentaires : chaque borne voit un nombre fixe de pièces
    const cuts = [...new Set(g.spans.flatMap((s) => [r4(s.from), r4(s.to)]))].sort((a, b) => a - b);
    for (let k = 0; k < cuts.length - 1; k++) {
      const from = cuts[k];
      const to = cuts[k + 1];
      if (to - from < 1e-3) continue;
      const mid = (from + to) / 2;
      const cover = g.spans.filter((s) => mid > s.from && mid < s.to);
      if (cover.length === 0) continue;
      const h = Math.max(...cover.map((s) => s.h));
      walls.push({
        dir: g.line.dir,
        at: r4(g.line.at),
        from,
        to,
        y0: 0,
        y1: h,
        outer: cover.length < 2,
      });
    }
  }

  // ---- murs découpés par les baies (avec linteau) ----
  const solid: WallPiece[] = [];
  for (const w of walls) {
    const here = openings.filter((o) => o.dir === w.dir && Math.abs(o.at - w.at) < 1e-3);
    let runs: [number, number][] = [[w.from, w.to]];
    for (const o of here) {
      const next: [number, number][] = [];
      for (const [a, b] of runs) {
        if (o.to <= a || o.from >= b) {
          next.push([a, b]);
          continue;
        }
        if (o.from > a) next.push([a, o.from]);
        if (o.to < b) next.push([o.to, b]);
      }
      runs = next;
    }
    for (const [a, b] of runs) {
      if (b - a < 1e-3) continue;
      solid.push({ ...w, from: a, to: b });
    }
    // linteaux au-dessus des baies
    for (const o of here) {
      const a = Math.max(o.from, w.from);
      const b = Math.min(o.to, w.to);
      if (b - a < 1e-3 || w.y1 <= o.h) continue;
      solid.push({ dir: w.dir, at: w.at, from: a, to: b, y0: o.h, y1: w.y1, outer: w.outer });
    }
  }
  walls.length = 0;
  walls.push(...solid);

  // ---- œuvres : 3 murs par salle, en U ----
  const placed: PlacedWork[] = [];
  const pathRaw: PathNode[] = [];

  /** Recul du nu du cadre par rapport à l'axe du mur (le cadre rentre de 4,5 cm). */
  const face = 0.075;

  /**
   * Taille de la toile en mètres, **d'après les dimensions réelles** du catalogue.
   *
   * C'est la correction la plus visible de l'accrochage : tant que tout était posé sur
   * `h = 1,50 m`, une aquarelle de 30 cm devenait un panneau de 1,50 m — le visiteur ne
   * pouvait plus croire à l'échelle, et une salle de six aquarelles ressemblait à six
   * affiches. Les garde-fous (2,10 m de large, 1,35 m de haut) laissent une marge sous la
   * cimaise à 2,52 m.
   */
  const sizeOf = (work: GalleryData['works'][number]): { w: number; h: number } => {
    const s = work.size;
    if (s && s.w > 0 && s.h > 0) {
      const k = Math.min(1, 2.1 / (s.w / 100), 1.35 / (s.h / 100));
      return { w: (s.w / 100) * k, h: (s.h / 100) * k };
    }
    // Catalogue sans dimensions : format de 1,50 m de haut, largeur bornée.
    let w = Math.min(1.5 * work.ratio, 2.1);
    let h = 1.5;
    if (w > 2.1) {
      w = 2.1;
      h = w / work.ratio;
    }
    return { w, h };
  };

  /**
   * Centres d'un groupe de toiles le long d'un mur, relatifs au milieu du groupe (m).
   *
   * Le jour entre deux cadres vaut 34 cm + 10 % de la largeur moyenne : deux huiles
   * respirent, deux aquarelles de 30 cm se tiennent à ~40 cm — comme sur un vrai mur.
   * Si la place manque, le jour se resserre jusqu'à 18 cm, jamais moins.
   *
   * **Plancher de jour** : depuis que l'on s'arrête de biais à un recul calculé par
   * œuvre, un voisin trop proche entrait dans le champ par le bord de l'écran (un
   * morceau de moulure tranché net, l'un des pires défauts de la version précédente).
   * Le jour minimal se déduit donc de la géométrie : à l'arrêt devant une toile, le coin
   * le plus proche du cadre voisin doit sortir du demi-champ horizontal.
   *
   *   sortie de champ : `Δ·cos θ / (d − Δ·sin θ) ≥ tan(hfov/2)`
   *   donc            : `Δ ≥ d·k` avec `k = tan(hfov/2) / (cos θ − tan(hfov/2)·sin θ)`
   *   et le jour utile vaut `gap ≥ d·k − (largeur du cadre)/2`
   *
   * `θ` est l'angle 3/4 du mur, `d` le recul d'arrêt de l'œuvre (le sien et celui de son
   * voisin : on prend le plus exigeant des deux). `span` = longueur utilisable pour le
   * groupe, **cadres compris** ; si le mur est trop court, `totalGap` resserre — c'est
   * alors une exception à mesurer, pas une règle silencieuse.
   */
  const spread = (
    wallWorks: GalleryData['works'][number][],
    span: number,
    tiltDeg: number,
  ): number[] => {
    const n = wallWorks.length;
    if (n === 0) return [];
    if (n === 1) return [0];
    // largeur hors tout : toile + moulure et passe-partout (~13 cm par côté au plus)
    const outer = wallWorks.map((w) => sizeOf(w).w + 2 * FRAME_MARGIN);
    const sum = outer.reduce((a, b) => a + b, 0);
    const tanHf = Math.tan((clamp(fmt.fov, 20, 90) * Math.PI) / 360) * Math.max(0.2, fmt.aspect);
    const th = (tiltDeg * Math.PI) / 180;
    const kOut = tanHf / Math.max(0.2, Math.cos(th) - tanHf * Math.sin(th));
    const dist = wallWorks.map((w) => {
      const sz = sizeOf(w);
      return standDistance(sz.w, sz.h, fmt, tiltDeg);
    });
    let gapNeed = 0;
    for (let i = 0; i < n - 1; i++) {
      // le voisin de gauche comme de droite doit sortir du champ : on prend le pire.
      // + GAP_EDGE : un coin posé pile sur le bord se voit encore (arrondis, moulure qui
      // avance de 9 cm vers la salle) — 12 cm de marge le poussent franchement dehors.
      gapNeed = Math.max(
        gapNeed,
        dist[i] * kOut - outer[i] / 2 + GAP_EDGE,
        dist[i + 1] * kOut - outer[i + 1] / 2 + GAP_EDGE,
      );
    }
    const gapTarget = Math.max(Math.min(1.6, gapNeed), Math.min(0.9, Math.max(0.34, 0.34 + 0.1 * (sum / n))));
    const gap = totalGap(sum, gapTarget, span, n);
    const total = sum + gap * (n - 1);
    let cursor = -total / 2;
    const centers: number[] = [];
    for (let i = 0; i < n; i++) {
      centers.push(cursor + outer[i] / 2);
      cursor += outer[i] + gap;
    }
    return centers;
  };

  const startZ = SAS_HALF - 1.6;
  pathRaw.push({ x: 0, z: startZ, yaw: 0, s: 0 });

  for (let ri = 0; ri < nRooms; ri++) {
    const room = rooms[ri + 1];
    const r = room.rect;
    const inX = room.inX;
    const inZ = room.inZ;
    const [lx, lz] = leftOf(inX, inZ); // « gauche » en entrant : premier mur accroché
    // repère local : u = profondeur depuis la baie, v = latéral (gauche > 0)
    const depth = inX === 0 ? r.z1 - r.z0 : r.x1 - r.x0;
    const width = inX === 0 ? r.x1 - r.x0 : r.z1 - r.z0;
    const originX = room.doorX;
    const originZ = room.doorZ;
    const toWorld = (u: number, v: number): { x: number; z: number } => ({
      x: originX + inX * u + lx * v,
      z: originZ + inZ * u + lz * v,
    });

    const roomWorks = works.filter((w) => w.room === room.id);
    const [nA, nF, nB] = allocate(roomWorks.length);

    /**
     * Pose une toile sur un mur, à `viewDist` du nu, et ajoute son palier au parcours.
     * `nx, nz` = normale du mur **vers l'intérieur de la salle**.
     * `tx, tz` = tangente du mur **dans le sens de la marche** : c'est d'elle que vient
     * le 3/4 (on se tient un peu en avant du pied de la toile, on la regarde de biais).
     */
    const hang = (
      wallX: number,
      wallZ: number,
      nx: number,
      nz: number,
      tx: number,
      tz: number,
      wall: 0 | 1 | 2,
      work: GalleryData['works'][number],
    ): void => {
      const { w, h } = sizeOf(work);
      const cx = wallX + nx * face;
      const cz = wallZ + nz * face;
      const stand = standPoseOf(cx, cz, w, h, nx, nz, tx, tz, WALL_TILT_DEG[wall], fmt, room.rect);
      placed.push({
        work,
        x: cx,
        y: WALL_Y,
        z: cz,
        w,
        h,
        rotY: Math.atan2(nx, nz),
        nx,
        nz,
        roomId: room.id,
        roomName: room.name,
        viewX: stand.x,
        viewZ: stand.z,
        viewDist: stand.dist,
        viewAngle: WALL_TILT_DEG[wall],
        viewYaw: stand.yaw,
        viewPitch: stand.pitch,
        tanX: tx,
        tanZ: tz,
        viewClamped: stand.clamped,
        scrollT: 0,
        viewU: 0,
      });
      pathRaw.push({
        x: stand.x,
        z: stand.z,
        yaw: stand.yaw,
        pitch: stand.pitch,
        s: 0,
        work: placed.length - 1,
      });
    };

    // Répartition sur un mur : espacement 2,8 m au plus, centré entre la baie et l'angle
    // du parcours (marge `guard`) pour que la dernière toile ne soit jamais dans le virage.
    const guard = viewDist + 1.25;
    const firstU = 2.4;
    const lastU = depth - guard;
    const uCenter = (firstU + lastU) / 2;
    /** Longueur utilisable pour le groupe, cadres compris (marge de 0,45 m aux extrémités). */
    const spanU = lastU - firstU + 0.9;
    const limV = width / 2 - viewDist - 0.8;
    const spanV = limV * 2 + 0.9;

    // groupe par mur, dans l'ordre de visite
    const wallA = roomWorks.slice(0, nA); // mur de gauche, de la baie vers le fond
    const wallF = roomWorks.slice(nA, nA + nF); // mur du fond, de gauche à droite
    const wallB = roomWorks.slice(nA + nF, nA + nF + nB); // mur de droite, du fond vers la baie
    const centersA = spread(wallA, spanU, WALL_TILT_DEG[0]); // u croissant
    const centersF = spread(wallF, spanV, WALL_TILT_DEG[1]); // v croissant (gauche → droite)
    const centersB = spread(wallB, spanU, WALL_TILT_DEG[2]); // u croissant (baie → fond)

    // ---- entrée (0,35 m à l'intérieur de la baie, cap vers le fond) ----
    const entry = toWorld(0.35, 0);
    pathRaw.push({ x: entry.x, z: entry.z, yaw: yawFor(inX, inZ), s: 0 });

    // ---- mur de gauche ----
    // On marche de la baie vers le fond : la tangente de ce mur est (inX, inZ).
    wallA.forEach((work, i) => {
      const p = toWorld(uCenter + centersA[i], width / 2);
      hang(p.x, p.z, -lx, -lz, inX, inZ, 0, work);
    });

    // ---- congé du fond (côté gauche) ----
    const cornerA = toWorld(depth - viewDist - face, width / 2 - viewDist - face);
    pathRaw.push({ x: cornerA.x, z: cornerA.z, yaw: yawFor(inX, inZ), s: 0 });

    // ---- mur du fond : parcouru de gauche (v > 0) à droite (v < 0) ----
    for (let i = nF - 1; i >= 0; i--) {
      const work = wallF[nF - 1 - i];
      if (!work) continue;
      const p = toWorld(depth, centersF[i]);
      // … et l'on repart de la gauche vers la droite : tangente (-lx, -lz).
      hang(p.x, p.z, -inX, -inZ, -lx, -lz, 1, work);
    }

    // ---- congé du fond (côté droit) ----
    //
    // Le cap regarde le mur **suivant** (le mur de droite), pas la sortie. C'était le
    // défaut le plus visible du parcours : en quittant le mur du fond, la caméra faisait
    // un demi-tour pour regarder la baie, puis se retournait vers la toile suivante. On
    // sort du mur du fond en tournant vers la droite, comme on marche.
    const cornerB = toWorld(depth - viewDist - face, -width / 2 + viewDist + face);
    pathRaw.push({ x: cornerB.x, z: cornerB.z, yaw: yawFor(-lx, -lz), s: 0 });

    // ---- mur de droite : on revient vers la baie (u décroissant) ----
    wallB.forEach((work, j) => {
      const p = toWorld(uCenter + centersB[nB - 1 - j], -width / 2);
      // … et l'on revient vers la baie : tangente (-inX, -inZ).
      hang(p.x, p.z, lx, lz, -inX, -inZ, 2, work);
    });

    // ---- sortie : 1,1 m à l'intérieur, cap vers le sas ----
    const exit = toWorld(1.1, 0);
    pathRaw.push({ x: exit.x, z: exit.z, yaw: yawFor(-inX, -inZ), s: 0 });
  }

  // ---- retour au sas, face au mur du nom ----
  // 3,4 m du mur du nom (et non 2,4) : à 2,4 m, le titre de 3 m débordait de l'écran.
  const endZ = nRooms < 4 ? SAS_HALF - 3.4 : 0;
  pathRaw.push({ x: 0, z: endZ, yaw: Math.PI, s: 0 });

  // ---- recul entre deux toiles d'un même mur ----
  //
  // Les deux arrêts d'un même mur étaient reliés par une droite à 2,9 m du nu : la caméra
  // glissait latéralement devant les toiles en pivotant, ce qui donne le tournis sur dix
  // arrêts d'affilée. On intercale un sommet **reculé** dans la pièce : la caméra recule,
  // tourne sur place en gardant les deux toiles dans le champ, puis revient sur la
  // suivante. Le rayon du congé (voir `smoothPath`) transforme l'aller-retour en arc.
  const walked: PathNode[] = [];
  for (let i = 0; i < pathRaw.length; i++) {
    const a = pathRaw[i];
    walked.push(a);
    const b = pathRaw[i + 1];
    if (!b || a.work === undefined || b.work === undefined) continue;
    const pa = placed[a.work];
    const pb = placed[b.work];
    if (!pa || !pb) continue;
    // même salle, même mur (même normale), et assez d'écart pour valoir un recul
    if (pa.roomId !== pb.roomId) continue;
    if (Math.abs(pa.nx - pb.nx) > 1e-6 || Math.abs(pa.nz - pb.nz) > 1e-6) continue;
    const gap = Math.hypot(b.x - a.x, b.z - a.z);
    if (gap < 1.6) continue;
    const back = Math.min(1.15, gap * 0.42);
    walked.push({
      x: (a.x + b.x) / 2 + pa.nx * back,
      z: (a.z + b.z) / 2 + pa.nz * back,
      // cap à la bissectrice : le panorama passe d'une toile à l'autre sans détour
      yaw: a.yaw + shortest(a.yaw, b.yaw) * 0.5,
      s: 0,
    });
  }

  // ---- parcours : congés + caps ----
  const path = smoothPath(walked);

  // paliers de scroll : position curviligne de chaque arrêt, normalisée
  const total = Math.max(1e-6, path[path.length - 1].s);
  const centers = placed.map((_p, i) => {
    const node = path.find((n) => n.work === i);
    return node ? node.s / total : 0;
  });
  // ---- repondération du scroll ----
  //
  // `centers` est proportionnel à la distance parcourue : un pas de 3 m entre deux toiles
  // coûtait 560 px de molette, la traversée de 20 m du sas 4 830 px — 39 crans dans un
  // hall où il n'y a rien à lire. On plafonne donc chaque intervalle à `SCROLL_CAP` fois
  // la **médiane** des intervalles entre œuvres : les trajets longs se font plus vite,
  // les arrêts gardent leur place. La courbe reste strictement croissante (aucun palier
  // ne se confond avec son voisin), et `at()` n'est pas touché : c'est le paramètre de
  // scroll qui se resserre, pas la géométrie.
  const stops: number[] = [...centers, 1];
  const gaps = stops.map((c, i) => Math.max(1e-6, c - (i === 0 ? 0 : stops[i - 1])));
  const sorted = [...gaps].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)] ?? 0.03;
  const weights = gaps.map((g) => Math.min(g, median * 1.9));
  const wsum = weights.reduce((a, b) => a + b, 0);
  let acc = 0;
  const scrollCenters = centers.map((_c, i) => {
    acc += weights[i];
    return acc / wsum;
  });
  placed.forEach((p, i) => {
    p.scrollT = scrollCenters[i];
    p.viewU = centers[i];
  });

  // ---- bornes ----
  const bounds = rooms.reduce(
    (b, r) => ({
      x0: Math.min(b.x0, r.rect.x0),
      z0: Math.min(b.z0, r.rect.z0),
      x1: Math.max(b.x1, r.rect.x1),
      z1: Math.max(b.z1, r.rect.z1),
    }),
    { x0: Infinity, z0: Infinity, x1: -Infinity, z1: -Infinity },
  );
  const height = Math.max(...rooms.map((r) => r.height));

  const at = (u: number): { x: number; z: number; yaw: number; pitch: number } => {
    const target = clamp(u, 0, 1) * total;
    let lo = 0;
    let hi = path.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (path[mid].s <= target) lo = mid;
      else hi = mid;
    }
    const a = path[lo];
    const b = path[hi];
    const span = Math.max(1e-6, b.s - a.s);
    const t = clamp((target - a.s) / span, 0, 1);
    // le cap est déjà interpolé sur les sommets : on lisse seulement entre échantillons
    let dy = b.yaw - a.yaw;
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;
    const pa = a.pitch ?? 0;
    const pb = b.pitch ?? 0;
    return {
      x: a.x + (b.x - a.x) * t,
      z: a.z + (b.z - a.z) * t,
      yaw: a.yaw + dy * t,
      pitch: pa + (pb - pa) * t,
    };
  };

  /**
   * Palier le plus proche : sert à recaler le cadrage quand le format change.
   *
   * Le poids est nul **au-delà de `STOP_BLEND` mètres de marche** de l'arrêt. C'est
   * volontairement une distance et non une fraction d'intervalle : entre la dernière
   * toile des Figures et la première des Architectures il y a 30 m de sas, et un poids
   * qui décroîtrait sur tout l'intervalle tirerait la caméra de 0,7 m au milieu du hall
   * (mesuré). À 1,8 m, le recalage ne touche que l'immobilité devant la toile.
   */
  const uStops = placed.map((p) => p.viewU);
  const stopAt = (u: number): { index: number; weight: number } => {
    if (placed.length === 0) return { index: -1, weight: 0 };
    let best = 0;
    for (let i = 1; i < uStops.length; i++) {
      if (Math.abs(uStops[i] - u) < Math.abs(uStops[best] - u)) best = i;
    }
    const ds = Math.abs(u - uStops[best]) * total;
    if (ds >= STOP_BLEND) return { index: best, weight: 0 };
    return { index: best, weight: 1 - smooth(ds / STOP_BLEND) };
  };

  /** Pose d'arrêt d'une œuvre pour un format donné (voir `standPoseOf`). */
  const standPose = (
    index: number,
    f: Framing,
  ): { x: number; z: number; yaw: number; pitch: number; dist: number; clamped: boolean } => {
    const p = placed[index];
    if (!p) return { x: 0, z: 0, yaw: 0, pitch: 0, dist: DIST_MIN, clamped: false };
    const room = rooms.find((r) => r.id === p.roomId);
    const rect = room ? room.rect : bounds;
    return standPoseOf(
      p.x,
      p.z,
      p.w,
      p.h,
      p.nx,
      p.nz,
      p.tanX,
      p.tanZ,
      p.viewAngle,
      f,
      rect,
    );
  };

  return {
    rooms,
    walls,
    openings,
    placed,
    path,
    length: total,
    bounds,
    height,
    at,
    stopAt,
    standPose,
  };
}

/* ------------------------- parcours : lissage & caps ----------------------- */

/**
 * Construit la polyligne finale : congés aux angles (jamais aux arrêts), caps interpolés
 * en smoothstep entre deux sommets consécutifs, positions curvilignes accumulées.
 */
function smoothPath(raw: PathNode[]): PathNode[] {
  // 1. doublons (deux sommets au même endroit) retirés : ils créeraient une division par 0
  const nodes: PathNode[] = [];
  for (const n of raw) {
    const p = nodes[nodes.length - 1];
    if (p && Math.hypot(n.x - p.x, n.z - p.z) < 1e-3) {
      p.yaw = n.yaw;
      p.pitch = n.pitch;
      if (n.work !== undefined) p.work = n.work;
      continue;
    }
    nodes.push({ ...n });
  }
  const n = nodes.length;
  if (n === 0) return [];
  if (n === 1) return [{ ...nodes[0], s: 0 }];

  const dist = (a: PathNode, b: PathNode): number => Math.hypot(b.x - a.x, b.z - a.z);
  /**
   * Rayon du congé à un sommet. **Zéro sur un arrêt d'œuvre** : la caméra doit
   * s'immobiliser exactement sur la pose d'observation, sinon le palier de scroll tombe
   * à côté et le cadre se lit de biais. Zéro aussi aux extrémités et sur un alignement.
   */
  const radiusAt = (i: number): number => {
    if (i <= 0 || i >= n - 1) return 0;
    if (nodes[i].work !== undefined) return 0;
    const la = dist(nodes[i - 1], nodes[i]);
    const lb = dist(nodes[i], nodes[i + 1]);
    const ax = (nodes[i].x - nodes[i - 1].x) / la;
    const az = (nodes[i].z - nodes[i - 1].z) / la;
    const bx = (nodes[i + 1].x - nodes[i].x) / lb;
    const bz = (nodes[i + 1].z - nodes[i].z) / lb;
    const turn = Math.acos(clamp(ax * bx + az * bz, -1, 1));
    /**
     * La courbure suit **le plus exigeant du virage au sol et du virage de la tête**.
     *
     * Depuis que l'on s'arrête à 0,6 m d'une aquarelle, on aborde le congé du fond en
     * biais : la direction change peu (virage au sol de 17°) mais le cap, lui, passe de
     * 105° (on regardait le mur de gauche) à 0° (on regarde le mur du fond). Le rayon
     * n'était calculé que sur le sol, donc le pivot se faisait en 21 cm — 500°/m, mesuré.
     * En prenant aussi l'écart de cap, la rotation se déplie sur un mètre de marche.
     */
    const swing = Math.abs(shortest(nodes[i - 1].yaw, nodes[i + 1].yaw));
    const sharp = clamp(Math.max(turn, swing) / (Math.PI / 2), 0, 1);
    return Math.min(1.05, la * 0.42, lb * 0.42) * sharp;
  };

  const pts: { x: number; z: number; yaw: number; pitch: number; work?: number }[] = [
    { x: nodes[0].x, z: nodes[0].z, yaw: nodes[0].yaw, pitch: nodes[0].pitch ?? 0 },
  ];
  for (let i = 0; i < n - 1; i++) {
    const a = nodes[i];
    const b = nodes[i + 1];
    const L = dist(a, b);
    if (L < 1e-6) continue;
    const ux = (b.x - a.x) / L;
    const uz = (b.z - a.z) / L;
    const rA = radiusAt(i);
    const rB = radiusAt(i + 1);
    // tronçon droit entre les deux congés
    const x0 = a.x + ux * rA;
    const z0 = a.z + uz * rA;
    const x1 = b.x - ux * rB;
    const z1 = b.z - uz * rB;
    const runLen = Math.hypot(x1 - x0, z1 - z0);
    const steps = Math.max(1, Math.ceil(runLen / 0.55));
    const dyaw = shortest(a.yaw, b.yaw);
    // l'inclinaison suit la même horloge que le cap : on baisse les yeux vers la toile
    // en s'approchant, jamais d'un coup.
    const ap = a.pitch ?? 0;
    const bp = b.pitch ?? 0;
    /**
     * Le virage se fait **dans le congé**, pas pendant le tronçon qui y mène.
     *
     * Avant, le cap interpolait sur toute la longueur du tronçon : en longeant le mur de
     * gauche, la caméra pivotait déjà vers le mur du fond sur 4 m, donc on marchait de
     * biais pendant tout le trajet. Maintenant on marche face au mur qu'on longe, puis on
     * tourne dans le congé (1 à 1,6 m), quand le corps tourne aussi. Sur un arrêt (rB = 0)
     * le cap s'interpole normalement : on se tourne vers la toile en s'approchant.
     */
    const turnInCorner = rB > 0.06;
    for (let k = 1; k <= steps; k++) {
      const tl = k / steps;
      // position curviligne **sur le tronçon entier** : le cap suit la même horloge que
      // l'avancement, d'où un virage qui part et arrive à vitesse angulaire nulle.
      const ts = (rA + runLen * tl) / L;
      pts.push({
        x: x0 + (x1 - x0) * tl,
        z: z0 + (z1 - z0) * tl,
        yaw: turnInCorner ? a.yaw : a.yaw + dyaw * smooth(ts),
        pitch: ap + (bp - ap) * smooth(ts),
        work: k === steps && rB <= 0.06 ? b.work : undefined,
      });
    }
    // congé : le cap tourne avec le corps, de a.yaw à b.yaw
    if (rB > 0.06) {
      const steps2 = 8;
      for (let k = 1; k <= steps2; k++) {
        const t = k / steps2;
        const mt = 1 - t;
        pts.push({
          x: mt * mt * x1 + 2 * mt * t * b.x + t * t * (b.x + ux * rB),
          z: mt * mt * z1 + 2 * mt * t * b.z + t * t * (b.z + uz * rB),
          yaw: a.yaw + dyaw * smooth(t),
          pitch: ap + (bp - ap) * smooth(t),
          work: b.work,
        });
      }
    }
  }

  let s = 0;
  return pts.map((p, i) => {
    if (i > 0) s += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z);
    return { x: r4(p.x), z: r4(p.z), yaw: p.yaw, pitch: p.pitch, s: r4(s), work: p.work };
  });
}

/** Écart angulaire le plus court de a vers b. */
function shortest(a: number, b: number): number {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** Courbe de « dwell » : monotone [0,1] → [0,1], de dérivée nulle autour de chaque centre. */
export const DWELL_HALF = 0.08;

export function createDwellCurve(centers: number[], values?: number[]): (t: number) => number {
  const cs = [...centers].sort((a, b) => a - b);
  const n = cs.length;
  if (n === 0) return (t) => clamp(t, 0, 1);
  // `values` (défaut : les centres) permet de faire correspondre un paramètre de scroll
  // repondéré à une position curviligne différente (voir `computeLayout`).
  const vs = values ? [...values].sort((a, b) => a - b) : cs;
  const half = cs.map((c, i) => {
    const gap = Math.min(i > 0 ? c - cs[i - 1] : c, i < n - 1 ? cs[i + 1] - c : 1 - c);
    return Math.min(DWELL_HALF, 0.45) * gap;
  });
  return (t) => {
    const x = clamp(t, 0, 1);
    let prevEnd = 0;
    let prevVal = 0;
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, cs[i] - half[i]);
      const b = Math.min(1, cs[i] + half[i]);
      if (x <= b) {
        if (x >= a) return vs[i];
        return prevVal + (vs[i] - prevVal) * smooth((x - prevEnd) / Math.max(1e-9, a - prevEnd));
      }
      prevEnd = b;
      prevVal = vs[i];
    }
    return prevVal + (1 - prevVal) * smooth((x - prevEnd) / Math.max(1e-9, 1 - prevEnd));
  };
}
