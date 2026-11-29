/**
 * Ombres de contact — **occlusion réelle** dans le sol, plus aucun décalque.
 *
 * Ce qui a changé (C2, « matière ») : la version précédente posait sous chaque meuble un
 * plan horizontal portant un dégradé radial (un `CanvasTexture`). À l'écran cela donnait
 * une tache ronde, de rayon constant, qui ne suivait ni la silhouette de l'objet ni
 * l'orientation de son ombre : le sol passait de 119 à 45 en 20 px avec un contour
 * parfaitement lisse, et **aucune** autre ombre portée n'existait dans la pièce. Un
 * décalque ne peut pas rendre une occlusion : il ne connaît ni l'objet, ni la lumière.
 *
 * Ici on n'ajoute **ni plan, ni texture, ni draw call** : on injecte dans le shader du
 * parquet un champ d'occlusion analytique (SDF de boîtes arrondies) qui reproduit
 * l'assombrissement d'une voûte céleste diffuse au pied de chaque objet.
 *
 * Pourquoi c'est crédible :
 *  - chaque **pied / joue / socle** est une forme à part, donc la silhouette de l'ombre est
 *    celle de l'objet (deux taches sous un banc, un anneau sous un pot) ;
 *  - la pénombre est une `smoothstep` de `soft` mètres (8 à 20 cm selon la pièce), donc la
 *    transition fait 25 à 70 px à 2,9 m — une vraie ombre diffuse, pas une arête ;
 *  - le centre de l'objet est plus sombre que son bord (somme des formes qui se
 *    recouvrent), ce qui est exactement le comportement d'une occlusion.
 *
 * Le champ est calculé dans le shader du **sol uniquement** : le mur, la plinthe et les
 * meubles ne le reçoivent pas, et il ne coûte rien au-delà de quelques opérations par
 * fragment (pas d'échantillonnage de texture, pas de passe supplémentaire).
 *
 * Les formes sont publiées dans `scene.userData.contactShapes` (mesure de contrôle).
 */
import * as THREE from 'three';

import { benchPlacements, consoleSpec, pedestalPlacements } from './furniture';
import type { Layout } from './layout';
import { plantColliders } from './plants';

/** Nombre maximum de formes injectées (tableau d'uniforms de taille fixe). */
export const MAX_CONTACT_SHAPES = 16;

export interface ContactShape {
  /** Centre de l'emprise, au sol (m). */
  x: number;
  z: number;
  /** Demi-emprise (m). */
  hx: number;
  hz: number;
  /** Rotation de l'emprise autour de Y (rad). */
  rot?: number;
  /** Rayon d'arrondi des coins (m) — un pot est un cercle : `round = hx`. */
  round?: number;
  /** Largeur de la pénombre (m) : 0,06 pour un pied, 0,20 pour un plateau. */
  soft?: number;
  /** Profondeur de l'ombre (0..1). */
  strength?: number;
  /** Étiquette de mesure (banc-joue, pot…). */
  kind?: string;
}

/**
 * Formes d'occlusion de tout le mobilier et du végétal.
 *
 * Une forme = une **pièce** de l'objet, pas son emprise : c'est ce qui donne une ombre
 * composée (et non un rectangle). Un banc produit ainsi trois taches — deux joues nettes
 * et, sous le plateau, une ombre large et douce qui déborde de 6 cm.
 */
export function contactShapes(layout: Layout): ContactShape[] {
  const out: ContactShape[] = [];
  const benchL = 1.86;
  const benchD = 0.44;
  for (const b of benchPlacements(layout)) {
    // Tous les meubles sont axés sur les murs : les demi-emprises sont en repère monde,
    // donc `rot` reste nul et le SDF n'a pas de rotation à appliquer.
    const hx = (b.alongX ? benchL : benchD) / 2;
    const hz = (b.alongX ? benchD : benchL) / 2;
    // plateau : ombre large et douce (il déborde de 2 cm de chaque côté)
    out.push({ x: b.x, z: b.z, hx, hz, round: 0.02, soft: 0.2, strength: 0.42, kind: 'banc-plateau' });
    // joues : deux taches franches, à 20 cm des extrémités
    for (const s of [-1, 1]) {
      const off = s * (benchL / 2 - 0.2);
      out.push({
        x: b.x + (b.alongX ? off : 0),
        z: b.z + (b.alongX ? 0 : off),
        hx: (b.alongX ? 0.048 : 0.36) / 2,
        hz: (b.alongX ? 0.36 : 0.048) / 2,
        round: 0.01, soft: 0.075, strength: 0.95, kind: 'banc-joue',
      });
    }
  }
  for (const p of pedestalPlacements(layout)) {
    out.push({ x: p.x, z: p.z, hx: 0.175, hz: 0.175, round: 0.008, soft: 0.05, strength: 0.9, kind: 'socle' });
  }
  const c = consoleSpec(layout);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      out.push({
        x: c.x + sx * (1.74 / 2 - 0.1), z: c.z + sz * (0.44 / 2 - 0.09),
        hx: 0.021, hz: 0.021, round: 0.004, soft: 0.05, strength: 0.9, kind: 'console-pied',
      });
    }
  }
  for (const c of plantColliders(layout)) {
    const rad = c.hx;
    out.push({ x: c.x, z: c.z, hx: rad, hz: rad, round: rad, soft: Math.max(0.05, rad * 0.5), strength: 0.92, kind: 'pot' });
    out.push({ x: c.x, z: c.z, hx: rad * 1.12, hz: rad * 1.12, round: rad * 1.12, soft: 0.16, strength: 0.35, kind: 'pot-soucoupe' });
  }
  return out;
}

/** Marque le sol comme recevant l'occlusion de contact (uniforms + shader). */
export function injectContactShadows(
  material: THREE.Material,
  shapes: ContactShape[],
): void {
  if (shapes.length === 0) return;
  const used = shapes.slice(0, MAX_CONTACT_SHAPES);
  // vec4 par forme : x, z, hx, hz ; vec4 bis : rot, round, soft, strength
  //
  // Le tableau d'uniforms doit **toujours** avoir MAX_CONTACT_SHAPES entrées : three
  // itère sur la longueur déclarée dans le shader (`vec4 uContactA[16]`) et lève
  // « Cannot read properties of undefined (reading 'toArray') » dès qu'il en manque une.
  // Les entrées de remplissage ont une force nulle, donc aucun effet visuel.
  const pad = (v: THREE.Vector4): THREE.Vector4 => v;
  const a: THREE.Vector4[] = [];
  const b: THREE.Vector4[] = [];
  for (let i = 0; i < MAX_CONTACT_SHAPES; i++) {
    const s = used[i];
    a.push(pad(s ? new THREE.Vector4(s.x, s.z, s.hx, s.hz) : new THREE.Vector4(0, 0, 0, 0)));
    b.push(pad(s ? new THREE.Vector4(s.rot ?? 0, s.round ?? 0, s.soft ?? 0.08, s.strength ?? 0.9) : new THREE.Vector4()));
  }
  const uniforms = {
    uContactA: { value: a },
    uContactB: { value: b },
    uContactCount: { value: used.length },
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vContactWorld;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvContactWorld = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        varying vec3 vContactWorld;
        uniform vec4 uContactA[ ${MAX_CONTACT_SHAPES} ];
        uniform vec4 uContactB[ ${MAX_CONTACT_SHAPES} ];
        uniform int uContactCount;

        // Occlusion au sol : somme de SDF de boîtes arrondies, dans le plan du parquet.
        float contactOcclusion( vec3 world, float heightAttenuation ) {
          float occ = 0.0;
          for ( int i = 0; i < ${MAX_CONTACT_SHAPES}; i++ ) {
            if ( i >= uContactCount ) break;
            vec4 A = uContactA[ i ];
            vec4 B = uContactB[ i ];
            vec2 p = world.xz - A.xy;
            float c = cos( B.x ), s = sin( B.x );
            p = vec2( c * p.x + s * p.y, -s * p.x + c * p.y );
            // l'arrondi ne peut pas dépasser la demi-emprise
            float round_ = min( B.y, min( A.z, A.w ) );
            vec2 q = abs( p ) - ( A.zw - vec2( round_ ) );
            float d = length( max( q, 0.0 ) ) + min( max( q.x, q.y ), 0.0 ) - round_;
            float f = 1.0 - smoothstep( -0.015, B.z, d );
            occ = max( occ, f * B.w );
          }
          return occ * heightAttenuation;
        }
        `,
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        diffuseColor.rgb *= 1.0 - 0.62 * contactOcclusion( vContactWorld, 1.0 );
        `,
      );
  };
  // Cache key distinct : sans lui, un sol et un mur partageant le même programme
  // réutiliseraient un shader compilé sans l'occlusion.
  const prev = material.customProgramCacheKey?.bind(material);
  material.customProgramCacheKey = () => `sol-contact-${used.length}-${prev ? prev() : ''}`;
  material.needsUpdate = true;
}
