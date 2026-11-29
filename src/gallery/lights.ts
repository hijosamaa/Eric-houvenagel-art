/**
 * Lumière de la galerie — C2 « lumière, matière ».
 *
 * Ce qui a changé, et pourquoi (état mesuré avant : dynamique de la vue **2,31:1**,
 * p5 103 / p95 238, écart-type du mur **2,5** sur 255).
 *
 *  1. **Le remplissage plat est divisé par deux.** L'hémisphérique était à 0,6 et le ciel
 *     diffus `RectAreaLight` à 1,02 : à eux deux ils éclairaient toutes les faces d'un
 *     mur vertical à la même valeur, si bien qu'aucune pénombre n'existait. Sans zone
 *     sombre, une image n'a pas de dynamique — et `L(œuvre) > L(interface)` devient
 *     impossible puisqu'on ne peut pas monter le blanc au-delà de 255.
 *  2. **Le haut des murs monte, le bas descend.** Le dégradé vertical (voir `scene.ts`,
 *     `wallGeo`) passe de 0,80 → 1,04 à 0,52 → 1,10 : c'est la lumière du lanterneau qui
 *     décroît au fur et à mesure qu'on descend le long du parement, et c'est ce qui donne
 *     les ≥ 25 niveaux exigés entre haut et bas.
 *  3. **Chaque œuvre reçoit sa propre lumière** (`createPictureSpots` / `updatePictureSpots`) :
 *     deux projecteurs qui suivent les toiles les plus proches, sans ombre, à la place de la
 *     lentille décorative qui ne faisait que briller. C'est ce qui rend le passe-partout
 *     blanc plus lumineux que la plaque de l'interface.
 *  4. Les faisceaux visibles (verrière → sol) vivent dans `daylight.ts`.
 *
 * Contrainte mobile : `coarse` reçoit **un** projecteur (au lieu de deux) et pas de
 * `RectAreaLight` ; le budget de la chaîne de post-traitement et les variantes -1024 des
 * textures ne changent pas.
 */
import * as THREE from 'three';

/**
 * Couche réservée au toit (dalle à trémie, meneaux, traverses, verrière).
 *
 * Intérêt double :
 *  1. la caméra et la shadow map du soleil voient la couche 0 **et** la couche 1, donc la
 *     trémie projette bien sa trame au sol ;
 *  2. les shadow maps des spots sont réglées sur un masque « couche 0 + couche 2 »
 *     et n'ont donc pas à rastériser les ~20 objets du toit.
 *
 * three 0.187 : une light shadow camera dont le masque vaut exactement la couche 0
 * retombe sur les layers de la caméra principale (`three.module.js:9138`) ; il faut donc
 * lui donner un masque non trivial, d'où la couche 2 (inutilisée par des objets).
 */
export const ROOF_LAYER = 1;
/** Couche technique servant uniquement à « déverrouiller » le masque des shadow maps de spots. */
export const SPOT_SHADOW_LAYER = 2;

/**
 * Hémisphérique « jour » : ciel bleuté doux, sol chaud — lumière naturelle ambiante.
 *
 * `intensity` 0,30 (et 0,38 sur mobile, privé de RectAreaLight) : à 0,60 le mur recevait
 * de la lumière d'aplomb et sa luminance ne variait que de 2,5 niveaux d'un bout à
 * l'autre de la salle. L'éclairage indirect d'une salle sous lanterneau reste très
 * directif : le ciel est au-dessus, le parquet est sombre, les murs bas sont dans l'ombre
 * portée de leur propre cimaise.
 */
export const HEMI = {
  sky: 0xf0ece2,
  ground: 0xe4d9c6,
  intensity: 0.26,
  /** Repli mobile (pas de RectAreaLight) : un peu plus haut pour compenser. */
  coarseIntensity: 0.4,
} as const;

/** Soleil « plein jour » : blanc chaud, assez puissant pour la trame de la verrière. */
export const SUN = {
  color: 0xfff0da,
  /** 3,6 : la trame de la verrière doit se dessiner au sol, pas seulement l'éclairer. */
  intensity: 3.6,
  position: { x: 3.1, y: 12, z: -8.6 },
  shadow: {
    mapSize: 4096,
    mapSizeCoarse: 2048,
    halfX: 15,
    halfZ: 16,
    quantum: 0.5,
    bias: -0.0002,
    normalBias: 0.008,
    /**
     * Rayon de pénombre en texels. 4096 texels sur ±15 m → 0,73 cm/texel ; radius 10
     * donne ~7 cm de pénombre, l'ordre de grandeur d'une source de 5 m de large vue à
     * travers une trémie. C'est aussi ce qui adoucit la trame projetée au sol.
     */
    radius: 10,
  },
} as const;

/** Ciel diffus de la trémie (substitut de ciel, sans ombre ni CSM). Desktop uniquement. */
export const SKY_FILL = {
  color: 0xf4f1e6,
  /**
   * 0,55 au lieu de 1,02.
   *
   * Une `RectAreaLight` à plat sous la trémie n'a **aucune occlusion** : elle traversait la
   * dalle et éclairait le mur du fond comme le sol. À 1,02 elle écrasait la hiérarchie des
   * valeurs ; à 0,55 elle pose seulement le remplissage bleuté du haut du volume, et le
   * dégradé de mur fait le reste.
   */
  intensity: 0.8,
  fade: 0.45,
  enabled: true,
} as const;

/**
 * Projecteurs de tableau — le pool qui suit les œuvres proches.
 *
 * Pourquoi de vrais projecteurs et pas des plans émissifs : un plan additif se voit
 * (« sticker »), n'éclaire rien, et le chrome reste la surface la plus lumineuse de
 * l'écran. Un `SpotLight` sans ombre coûte **zéro draw call** et un passage de boucle par
 * fragment de plus ; il éclaire le passe-partout, la dorure et le mur au-dessus du cadre,
 * ce qui donne exactement la tache de lumière qu'on voit dans une salle du Louvre.
 */
export const PICTURE_SPOT = {
  color: 0xfff3e2,
  /** Intensité (candela, décroissance 2) : à 1,1 m de la toile, ~1,9 de facteur. */
  intensity: 0.9,
  /** Distance maximale d'influence (m) : au-delà, l'œuvre est éclairée par l'ambiance. */
  distance: 5.5,
  /** Demi-angle du cône : 0,62 rad ≈ 36° — un peu plus large que la toile. */
  angle: 0.46,
  /** Bords du cône : 0,85 = pénombre très douce (une lentille de projecteur). */
  penumbra: 0.85,
  /** Décroissance physique. */
  decay: 2,
  /** Nombre de projecteurs : desktop / mobile. */
  count: 2,
  countCoarse: 1,
  /** Fondu à l'affectation d'une nouvelle toile (s) : pas de saut d'éclairage. */
  fade: 0.35,
  /** Distance maximale caméra ↔ œuvre pour qu'elle entre dans le pool (m). */
  range: 14,
} as const;

export interface PictureSpotPool {
  spots: THREE.SpotLight[];
  /** Œuvre visée par chaque projecteur (identifiant), pour les tests. */
  assigned: (string | null)[];
}

/**
 * Crée le pool de projecteurs. Ils sont **sans ombre** (une ombre de spots multiplierait
 * les render targets : 2 × 2048² suppl.) : la pénombre du cône suffit à poser la lumière,
 * et les ombres portées réelles restent celles du soleil.
 */
export function createPictureSpots(scene: THREE.Scene, count: number): PictureSpotPool {
  const spots: THREE.SpotLight[] = [];
  for (let i = 0; i < count; i++) {
    const s = new THREE.SpotLight(
      PICTURE_SPOT.color,
      0,
      PICTURE_SPOT.distance,
      PICTURE_SPOT.angle,
      PICTURE_SPOT.penumbra,
      PICTURE_SPOT.decay,
    );
    s.name = `projecteur-tableau-${i}`;
    s.castShadow = false;
    s.intensity = 0;
    s.layers.set(0);
    scene.add(s);
    scene.add(s.target);
    spots.push(s);
  }
  return { spots, assigned: new Array(count).fill(null) };
}

/** Œuvre telle que `layout.placed` la publie (sous-ensemble utilisé ici). */
interface PlacedLike {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  rotY: number;
  work: { id: string };
}

const _v = new THREE.Vector3();

/**
 * Affecte chaque projecteur à une œuvre visible et met la lumière à jour.
 *
 * Choix d'affectation : parmi les œuvres **devant** la caméra (`dot` de la direction de
 * vue > 0,25), on prend les plus proches ; l'affectation ne change que si une œuvre plus
 * proche apparaît, ce qui évite le clignotement quand la caméra coulisse. Le fondu évite
 * le « clac » d'un spot qui s'allume d'un coup sur une toile qui entre dans le cadre.
 */
export function updatePictureSpots(
  pool: PictureSpotPool,
  placed: PlacedLike[],
  cam: { x: number; y: number; z: number; dirX?: number; dirZ?: number },
  dt: number,
): void {
  const k = Math.min(1, dt / Math.max(0.001, PICTURE_SPOT.fade));
  const scored: { p: PlacedLike; d: number }[] = [];
  for (const p of placed) {
    const dx = p.x - cam.x;
    const dz = p.z - cam.z;
    const d = Math.hypot(dx, dz);
    if (d > PICTURE_SPOT.range) continue;
    if (cam.dirX !== undefined && cam.dirZ !== undefined) {
      const dot = (dx * cam.dirX + dz * cam.dirZ) / (d || 1);
      if (dot < 0.1) continue;
    }
    scored.push({ p, d });
  }
  scored.sort((a, b) => a.d - b.d);

  pool.spots.forEach((s, i) => {
    const pick = scored[i];
    if (!pick) {
      s.intensity += (0 - s.intensity) * k;
      pool.assigned[i] = null;
      return;
    }
    const p = pick.p;
    // position : au-dessus du cadre, à 0,16 m du mur — là où est le tube du luminaire.
    const nx = Math.sin(p.rotY);
    const nz = Math.cos(p.rotY);
    const above = p.y + p.h / 2 + 0.24;
    s.position.set(p.x + nx * 0.3, above, p.z + nz * 0.3);
    s.target.position.set(p.x + nx * 0.02, p.y + p.h * 0.1, p.z + nz * 0.02);
    s.target.updateMatrixWorld();
    // intensité ∝ proximité (mais bornée) : une toile à 8 m ne reçoit pas la même chose
    const near = THREE.MathUtils.clamp(1.25 - pick.d / (PICTURE_SPOT.range * 0.9), 0.25, 1.15);
    const target = PICTURE_SPOT.intensity * near;
    s.intensity += (target - s.intensity) * k;
    pool.assigned[i] = p.work.id;
    _v.set(p.x, p.y, p.z);
  });
}

/**
 * Place le ciel diffus sous la verrière de la pièce où se trouve la caméra.
 *
 * `RectAreaLight` n'émet que dans son demi-espace : on la couche donc à plat sous la
 * dalle, orientée vers le bas, à la taille exacte de la trémie. Elle éclaire ainsi comme
 * le ciel qu'elle remplace — un rectangle de lumière qui tombe du plafond, et non un
 * projecteur de studio posé au milieu du volume.
 *
 * Renvoie la pièce retenue (utile aux tests) ; `null` si la caméra est hors du bâti.
 */
export function updateSkyFill(
  light: THREE.RectAreaLight,
  rooms: { id: string; rect: { x0: number; z0: number; x1: number; z1: number }; height: number; shell: { skyW: number; skyL: number }; inZ: number }[],
  cam: { x: number; z: number },
  dt: number,
): string | null {
  // 1. pièce qui contient la caméra, sinon la plus proche (on traverse une baie : la
  //    caméra est brièvement « dans le mur », il ne faut pas que le ciel s'éteigne).
  let room: (typeof rooms)[number] | null = null;
  let best = Infinity;
  for (const r of rooms) {
    const inside = cam.x > r.rect.x0 && cam.x < r.rect.x1 && cam.z > r.rect.z0 && cam.z < r.rect.z1;
    const dx = Math.max(r.rect.x0 - cam.x, 0, cam.x - r.rect.x1);
    const dz = Math.max(r.rect.z0 - cam.z, 0, cam.z - r.rect.z1);
    const d = inside ? -1 : Math.hypot(dx, dz);
    if (d < best) {
      best = d;
      room = r;
    }
  }
  if (!room) return null;

  // 2. taille de la trémie dans le repère du monde (la verrière court dans l'axe de la
  //    pièce : largeur = skyW dans l'axe transversal).
  const alongZ = room.inZ !== 0;
  const w = alongZ ? room.shell.skyW : room.shell.skyL;
  const h = alongZ ? room.shell.skyL : room.shell.skyW;
  if (light.userData.roomId !== room.id) {
    light.userData.roomId = room.id;
    light.intensity = 0;
    light.width = w;
    light.height = h;
    light.position.set(
      (room.rect.x0 + room.rect.x1) / 2,
      room.height - 0.14,
      (room.rect.z0 + room.rect.z1) / 2,
    );
  }
  // 3. fondu : un saut d'intensité se lit comme un claquement d'interrupteur.
  const target = SKY_FILL.intensity;
  const k = Math.min(1, dt / Math.max(0.001, SKY_FILL.fade));
  light.intensity += (target - light.intensity) * k;
  return room.id;
}

/**
 * Fenêtre d'ombre du soleil : ±15 × ±16 m autour de la caméra, quantifiée à 0,5 m.
 * À appeler une fois par frame : la quantification supprime le shadow swimming (P1-2).
 * Renvoie `true` quand la fenêtre a effectivement bougé.
 */
export function updateSunShadow(sun: THREE.DirectionalLight, cam: { x: number; z: number }): boolean {
  const q = SUN.shadow.quantum;
  const qx = Math.round(cam.x / q) * q;
  const qz = Math.round(cam.z / q) * q;
  const sc = sun.shadow.camera;
  if (Math.abs(sun.target.position.x - qx) < 1e-4 && Math.abs(sun.target.position.z - qz) < 1e-4) {
    return false;
  }
  sun.target.position.set(qx, 0, qz);
  sun.position.set(qx + SUN.position.x, SUN.position.y, qz + SUN.position.z);
  sc.top = SUN.shadow.halfZ;
  sc.bottom = -SUN.shadow.halfZ;
  sc.left = -SUN.shadow.halfX;
  sc.right = SUN.shadow.halfX;
  sc.updateProjectionMatrix();
  return true;
}

/**
 * Dégradé vertical du parement : facteur d'albédo à une hauteur donnée.
 *
 * Exporté pour que `scene.ts` (murs, plinthes, linteaux) et `daylight.ts` partagent la
 * **même** courbe : un linteau et le mur qu'il surmonte ne doivent pas montrer deux
 * lumières différentes.
 *
 * `0,52` au sol → `1,10` sous la sablière, en `pow(t, 0,72)` : la chute est franche dans
 * les 80 cm au-dessus du parquet (c'est là que l'ombre portée de la cimaise et de la
 * plinthe s'accumule) et s'aplatit vers le haut, comme une voûte céleste.
 */
export const WALL_GRADIENT = { base: 0.44, top: 1.2, refHeight: 4.2, exponent: 0.82 } as const;

export function wallGradientAt(yAbs: number): number {
  const t = Math.min(1, Math.max(0, yAbs / WALL_GRADIENT.refHeight));
  return WALL_GRADIENT.base + (WALL_GRADIENT.top - WALL_GRADIENT.base) * Math.pow(t, WALL_GRADIENT.exponent);
}
