/**
 * Point d'injection des **assets 3D externes** — arbitrage A2 du registre C2.
 *
 * La scène construit aujourd'hui le banc (`furniture.ts`) et les plantes (`plants.ts`) en
 * géométrie procédurale : c'est ce qui permet de tout tenir en 1 draw call par matériau et
 * de n'avoir aucun asset binaire à charger. Mais le peintre fournira un jour **son** banc
 * et **sa** plante (scan photogrammétrique, modèle Blender, GLTF). Ce fichier existe pour
 * que ce remplacement ne demande aucune réécriture de `scene.ts` :
 *
 *   1. poser le fichier dans `public/assets/props/` (ex. `banc.glb`, `ficus.glb`) ;
 *   2. renseigner son URL dans `PROP_SOURCES` ci-dessous ;
 *   3. c'est tout. `buildFurniture()` et `buildPlants()` appellent `resolveProp()` : si une
 *      URL est déclarée, le GLTF est chargé et **remplace** la géométrie procédurale
 *      correspondante, à la même place, à la même échelle ; sinon la procédurale reste.
 *
 * Ce que le GLTF doit respecter pour se poser tout seul :
 *
 *   | prop     | origine locale | échelle attendue | sol |
 *   |----------|----------------|------------------|-----|
 *   | `bench`  | centre du banc, au sol | 1,86 m de long × 0,44 m de large × 0,44 m de haut | y = 0 |
 *   | `plant`  | centre du pot, au sol  | hauteur totale ≈ 1,7 m (pot compris) | y = 0 |
 *
 * Les deux sont ensuite tournés de `spot.alongX ? π/2 : 0` (banc) ou de `placement.rot`
 * (plante), exactement comme la version procédurale : un asset n'a donc pas à connaître
 * l'orientation du mur.
 *
 * Les **colliders** (Rapier) ne changent pas : ils viennent de `benchPlacements` /
 * `plantPlacements`, pas de la géométrie. Un asset plus large que l'emprise déclarée doit
 * être signalé dans `furnitureColliders()` / `plantColliders()`.
 *
 * Rien ici n'est chargé au démarrage si `PROP_SOURCES` est vide : `resolveProp()` renvoie
 * `null` et l'appelant garde sa géométrie. Aucun octet, aucune promesse, aucun suspense.
 */
import * as THREE from 'three';

export type PropKind = 'bench' | 'plant';

/**
 * Assets déclarés. `null` = géométrie procédurale (état livré par C2).
 * Exemple d'activation :
 *
 *     bench: { url: '/assets/props/banc.glb', scale: 1, y: 0 },
 */
export const PROP_SOURCES: Record<PropKind, { url: string | null; scale?: number; y?: number } | null> = {
  bench: null,
  plant: null,
};

/** Résultat d'un asset externe : un groupe prêt à être posé dans la scène. */
export interface ResolvedProp {
  root: THREE.Object3D;
  dispose(): void;
}

/**
 * Charge (si déclaré) l'asset d'un prop. **Asynchrone par nature** : l'appelant pose
 * immédiatement la version procédurale, puis remplace le groupe quand la promesse rend.
 *
 * L'implémentation est volontairement minimale (le GLTFLoader de three n'est importé
 * qu'ici, donc il ne pèse pas sur le bundle tant que `PROP_SOURCES` est vide grâce au
 * `import()` dynamique).
 */
export async function resolveProp(kind: PropKind, shadows: boolean): Promise<ResolvedProp | null> {
  const src = PROP_SOURCES[kind];
  if (!src?.url) return null;
  const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
  const gltf = await new GLTFLoader().loadAsync(src.url);
  const root = gltf.scene;
  root.scale.setScalar(src.scale ?? 1);
  root.position.y = src.y ?? 0;
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.castShadow = shadows;
    m.receiveShadow = shadows;
  });
  return {
    root,
    dispose(): void {
      root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.geometry?.dispose();
        const mat = m.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
        else mat?.dispose();
      });
    },
  };
}

/** Vrai si un asset externe est déclaré pour ce prop (utile aux tests et au rapport). */
export function hasExternalProp(kind: PropKind): boolean {
  return Boolean(PROP_SOURCES[kind]?.url);
}
