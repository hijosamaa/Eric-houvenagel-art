/**
 * Lumière de la galerie — paramètres cibles de l'audit 3D §3.1 (P1-1 → P1-5) et
 * contrôleur du pool de spots de tableau (hystérésis + fondu 350 ms, P1-4).
 *
 * `main.ts` ne doit plus positionner les spots « à la main » : il appelle
 * `spots.update(cam, layout.placed, dt)` une fois par frame (voir
 * docs/design/3d-integration.md). Tant que ce branchement n'est pas fait, l'ancienne
 * boucle continue de fonctionner : les spots créés ici portent déjà les bons cône /
 * décroissance / couleur, et leurs ombres sont isolées du toit (layer ROOF_LAYER).
 */
import * as THREE from 'three';

/**
 * Couche réservée au toit (dalle à trémie, meneaux, traverses, verrière).
 *
 * Intérêt double :
 *  1. la caméra et la shadow map du soleil voient la couche 0 **et** la couche 1, donc la
 *     trémie projette bien sa trame au sol ;
 *  2. les shadow maps des spots sont réglées sur un masque « couche 0 + couche 2 »
 *     et n'ont donc pas à rastériser les ~20 objets du toit — qui, dans l'ancienne
 *     position des spots (au-dessus de la dalle), les auraient de toute façon occultés.
 *
 * three 0.187 : une light shadow camera dont le masque vaut exactement la couche 0
 * retombe sur les layers de la caméra principale (`three.module.js:9138`) ; il faut donc
 * lui donner un masque non trivial, d'où la couche 2 (inutilisée par des objets).
 */
export const ROOF_LAYER = 1;
/** Couche technique servant uniquement à « déverrouiller » le masque des shadow maps de spots. */
export const SPOT_SHADOW_LAYER = 2;

/** Hémisphérique « jour » : ciel bleuté doux, sol chaud — lumière naturelle ambiante. */
export const HEMI = {
  sky: 0xe4e6e2,
  // Rebond du parquet vers les sous-faces : c'est la seule lumière qui atteint une dalle
  // (elle regarde le sol). Sans ce terme, le plafond tombait à 80 % de la valeur des murs
  // ET franchement chaud — il lisait comme du contreplaqué sur un tiers de l'image.
  ground: 0xf1eee6,
  /**
   * 0,46 (et 0,52 sur mobile, privé de RectAreaLight).
   *
   * À 0,30 l'enduit tombait à **L 0,30** (mesuré au pixel : rgb(173,165,151) sur le mur
   * du fond) alors que la chaux est un blanc à 0,79 d'albédo : la pièce lisait grise, et
   * comme le cartel est en papier (L 0,93), c'est le chrome qui devenait la surface la
   * plus lumineuse de l'écran — l'inverse du principe « l'œuvre seule lumineuse ». À
   * 0,46 le mur remonte autour de L 0,45 sans que la tache de soleil se noie : le soleil
   * de la verrière reste à 1,0 (il est déjà au-delà du blanc après tone mapping).
   */
  intensity: 0.6,
  /** Repli mobile (pas de RectAreaLight) : un peu plus haut pour compenser. */
  coarseIntensity: 0.68,
} as const;

/** Soleil « plein jour » : blanc chaud, assez puissant pour la trame de la verrière. */
export const SUN = {
  color: 0xfff0da,
  /** 3,2 : la trame de la verrière doit se dessiner au sol, pas seulement l'éclairer. */
  intensity: 3.2,
  /**
   * Élévation ≈ 50° : la tache de soleil s'allonge et vient mourir au pied du mur des
   * toiles sans l'atteindre (mise en lumière rasante, et conservation : une aquarelle
   * ne reçoit pas de soleil direct). À 77° la tache tombait à la verticale sous la
   * verrière (aucune trame lisible) ; à 37° elle frappait les œuvres.
   */
  position: { x: 3.1, y: 12, z: -8.6 },
  shadow: {
    /**
     * 4096 sur une fenêtre ±15 × ±16 m (espace lumière) → 0,73 cm/texel.
     *
     * La fenêtre précédente (±9 × ±21 m) datait du couloir : elle ne couvrait que 18 m en
     * travers, donc les salles Est et Ouest (bâti de 26 × 28 m) sortaient du champ et
     * perdaient leurs ombres — la dalle cessait de projeter la trame de la verrière au sol.
     */
    mapSize: 4096,
    mapSizeCoarse: 2048,
    /**
     * Demi-fenêtre en **espace lumière** : avec un soleil oblique, l'axe « up » de la
     * caméra d'ombre n'est plus l'axe Z monde, donc une fenêtre de 11 m ne couvrait que
     * ~14 m de sol — les ombres s'arrêtaient net au milieu du hall.
     */
    halfX: 15,
    halfZ: 16,
    /** Quantification de la fenêtre : supprime le shadow swimming (P1-2). */
    quantum: 0.5,
    bias: -0.0002,
    normalBias: 0.008,
    /**
     * Rayon de pénombre en texels (PCFShadowMap). 3072 texels sur ±8 m → 5,2 mm/texel :
     * radius 14 ≈ 7 cm de pénombre, ce qui est l'ordre de grandeur réel sous une verrière
     * de 5 m de large (la source a un diamètre angulaire énorme).
     */
    radius: 8,
  },
} as const;

/** Ciel diffus de la trémie (substitut de ciel, sans ombre ni CSM). Desktop uniquement. */
export const SKY_FILL = {
  color: 0xf4f1e6,
  /**
   * Une seule `RectAreaLight` suit la pièce où se trouve la caméra. L'ancienne version en
   * posait une, fixe, de 5,4 × 26 m au centre du hall : depuis que le plan est un sas de
   * 12 × 12 entouré de trois salles, elle éclairait le sas **entier** sans aucune occlusion
   * (RectAreaLight ne projette pas d'ombre) — le sas devenait un studio blanc à 154 de
   * luminance moyenne et le soleil n'y dessinait plus rien.
   */
  intensity: 1.02,
  /** Fondu lors du passage d'une pièce à l'autre (s). */
  fade: 0.45,
  /** `false` = pas de RectAreaLight du tout (mobile, ou si la mesure impose de couper). */
  enabled: true,
} as const;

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
 * Fenêtre d'ombre du soleil : ±8 × ±11 m autour de la caméra, quantifiée à 0,5 m.
 * À appeler une fois par frame à la place du calcul brut de `main.ts` (`camZ ± 16`) :
 * la quantification supprime le shadow swimming (P1-2) et la fenêtre plus serrée divise
 * le texel par ~2. La **position** du soleil suit la même quantification pour que sa
 * direction reste constante (l'ancien code ne bougeait que la cible : le soleil basculait
 * de ~40° entre les deux extrémités de la salle).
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
