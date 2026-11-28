import { edgeRuns, roomEdges, zoneAt, type Layout, type PlacedWork } from './layout';

/**
 * Mini-plan de la galerie — **un plan d'architecte, pas un schéma**.
 *
 * Ce qui a changé : la version précédente dessinait quatre rectangles fermés, sans les
 * baies, avec des toiles en traits de 2,5 px et un simple point pour la caméra. À
 * 210 × 128 px, on lisait un « + » de pièces et un point : impossible de savoir par où
 * l'on entre, où sont les toiles, ni même où l'on regarde.
 *
 * Ici :
 *  - les murs sont tracés **avec leurs baies** (les segments s'arrêtent dans les passages) :
 *    on lit la circulation d'un coup d'œil ;
 *  - la salle courante est remplie à l'accent, les autres restent en papier ;
 *  - chaque toile est un trait à sa largeur réelle sur le mur qui la porte, la toile
 *    regardée passe à l'accent ;
 *  - la caméra est une **flèche avec son cône de vision** (28°, 3,2 m), orientée au degré ;
 *  - les numéros de salle restent lisibles (13 px CSS sur desktop).
 *
 * Le rendu est un SVG dans un `viewBox` **en mètres** : aucune mesure du DOM n'entre dans
 * les coordonnées, donc rien ne se désaligne au redimensionnement. Le seul calcul en
 * pixels sert à garantir une longueur minimale visible pour les petites toiles.
 */

const PAD = 0.8; // marge autour du bâti (m)

export class Minimap {
  onPick: ((p: PlacedWork) => void) | null = null;
  /** Clic sur une salle → saut à sa première œuvre. */
  onZonePick: ((zoneIndex: number) => void) | null = null;

  private readonly layout: Layout;
  private readonly svg: SVGSVGElement;
  private readonly camMark: SVGGElement;
  private readonly roomRects: SVGRectElement[] = [];
  private readonly roomGroups: SVGGElement[] = [];
  private readonly stops = new Map<string, SVGElement>();
  /** Trait + zone de clic par œuvre, pour recalculer leur longueur minimale. */
  private readonly stopGeom: { halo: SVGLineElement; line: SVGLineElement; hit: SVGLineElement; p: PlacedWork }[] = [];

  constructor(root: HTMLElement, layout: Layout) {
    this.layout = layout;
    root.classList.add('plan');
    root.textContent = '';

    const B = layout.bounds;
    const w = B.x1 - B.x0 + PAD * 2;
    const h = B.z1 - B.z0 + PAD * 2;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', `${B.x0 - PAD} ${B.z0 - PAD} ${w} ${h}`);
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    svg.setAttribute('class', 'mm-svg');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Plan de la galerie');
    this.svg = svg;

    // ---- remplissages : une salle = une surface, cliquable ----
    layout.rooms.forEach((room, zi) => {
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      g.setAttribute('class', 'mm-room');

      const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      rect.setAttribute('x', String(room.rect.x0));
      rect.setAttribute('y', String(room.rect.z0));
      rect.setAttribute('width', String(room.rect.x1 - room.rect.x0));
      rect.setAttribute('height', String(room.rect.z1 - room.rect.z0));
      rect.setAttribute('class', room.lobby ? 'mm-room-fill lobby' : 'mm-room-fill');
      rect.addEventListener('click', (e) => {
        e.stopPropagation();
        this.onZonePick?.(zi);
      });
      g.appendChild(rect);

      const title = document.createElementNS('http://www.w3.org/2000/svg', 'title');
      title.textContent = room.lobby ? 'Revenir à l’entrée' : `Aller à « ${room.name} »`;
      g.appendChild(title);

      svg.appendChild(g);
      this.roomGroups.push(g);
      this.roomRects.push(rect);

      // ---- murs, coupés aux baies ----
      // Un plan sans passage ne dit rien : ici la ligne s'interrompt sur la largeur exacte
      // de chaque baie (2,6 m), ce qui dessine les quatre portes du sas.
      let d = '';
      for (const e of roomEdges(room.rect)) {
        for (const [a, b] of edgeRuns(e, layout.openings)) {
          const x1 = e.dir === 'x' ? a : e.at;
          const z1 = e.dir === 'x' ? e.at : a;
          const x2 = e.dir === 'x' ? b : e.at;
          const z2 = e.dir === 'x' ? e.at : b;
          d += `M${x1.toFixed(2)} ${z1.toFixed(2)}L${x2.toFixed(2)} ${z2.toFixed(2)}`;
        }
      }
      // halo de papier : un plan se lit même posé sur un parquet. Deux traits
      // superposés (4 px de papier, puis 1,4 px d'encre) font exactement ce qu'un
      // liseré blanc fait sur une carte imprimée — sans ajouter de plaque opaque.
      const halo = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      halo.setAttribute('d', d);
      halo.setAttribute('class', 'mm-halo');
      g.appendChild(halo);
      const walls = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      walls.setAttribute('d', d);
      walls.setAttribute('class', 'mm-walls');
      g.appendChild(walls);

      // ---- numéro de salle ----
      if (!room.lobby) {
        const n = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        const idx = layout.rooms.slice(0, zi).filter((r) => !r.lobby).length;
        n.textContent = String(idx + 1);
        const cx = (room.rect.x0 + room.rect.x1) / 2;
        const cz = (room.rect.z0 + room.rect.z1) / 2;
        // décalé vers le fond de la pièce : la caméra arrive par la baie, le numéro ne
        // doit jamais être sous elle.
        n.setAttribute('x', cx.toFixed(2));
        n.setAttribute('y', (cz - room.inX * 2.1 - room.inZ * 2.1 + 1.1).toFixed(2));
        n.setAttribute('class', 'mm-num');
        g.appendChild(n);
      }
    });

    // ---- toiles : un trait sur le mur qui les porte ----
    for (const p of layout.placed) {
      const halo = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      halo.setAttribute('class', 'mm-stop-halo');
      svg.appendChild(halo);

      const t = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      t.setAttribute('class', 'mm-stop');
      t.addEventListener('click', (e) => {
        e.stopPropagation();
        this.onPick?.(p);
      });
      const ti = document.createElementNS('http://www.w3.org/2000/svg', 'title');
      ti.textContent = `${p.work.title} — ${p.roomName}`;
      t.appendChild(ti);
      svg.appendChild(t);
      this.stops.set(p.work.id, t);

      // Cible tactile : une réplique transparente plus large que le trait.
      const hit = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      hit.setAttribute('class', 'mm-hit');
      hit.addEventListener('click', (e) => {
        e.stopPropagation();
        this.onPick?.(p);
      });
      svg.appendChild(hit);
      this.stopGeom.push({ halo, line: t, hit, p });
    }

    // ---- caméra : flèche + cône de vision ----
    const cam = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    cam.setAttribute('class', 'mm-cam');
    const cone = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    // cône de 28° sur 3,2 m, pointe sur la caméra, ouvert vers -y (le cap est appliqué
    // par la rotation du groupe)
    const half = Math.tan((14 * Math.PI) / 180) * 3.2;
    cone.setAttribute('d', `M0 0L${(-half).toFixed(2)} ${(-3.2).toFixed(2)}A3.25 3.25 0 0 1 ${half.toFixed(2)} ${(-3.2).toFixed(2)}Z`);
    cone.setAttribute('class', 'mm-cone');
    cam.appendChild(cone);
    const arrow = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    // flèche volontairement surdimensionnée (1,1 × 1,8 m) : à 4,9 px/m, une flèche
    // à l'échelle ferait 5 px et ne se lirait pas ; la position reste exacte.
    arrow.setAttribute('d', 'M0 0L-0.55 -1.05L0 -0.72L0.55 -1.05Z');
    arrow.setAttribute('class', 'mm-cam-arrow');
    cam.appendChild(arrow);
    svg.appendChild(cam);
    this.camMark = cam;

    root.appendChild(svg);
  }

  /**
   * Longueur minimale d'un trait de toile, en unités du monde.
   *
   * À 210 px pour 41 m, une aquarelle de 25 cm ne fait que 1,3 px : à l'écran, une
   * poussière. On impose 7 px et on prolonge le trait symétriquement autour du centre de
   * la toile — la position reste juste, c'est la longueur qui ment un peu.
   */
  relayout(): void {
    const rect = this.svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const B = this.layout.bounds;
    const worldW = B.x1 - B.x0 + PAD * 2;
    const worldH = B.z1 - B.z0 + PAD * 2;
    const scale = Math.min(rect.width / worldW, rect.height / worldH);
    if (scale <= 0) return;
    const minLen = 7 / scale;
    for (const g of this.stopGeom) {
      const w = Math.max(g.p.w, minLen);
      const tx = -g.p.nz;
      const tz = g.p.nx;
      const x1 = g.p.x - (tx * w) / 2;
      const z1 = g.p.z - (tz * w) / 2;
      const x2 = g.p.x + (tx * w) / 2;
      const z2 = g.p.z + (tz * w) / 2;
      for (const el of [g.halo, g.line, g.hit]) {
        el.setAttribute('x1', String(x1));
        el.setAttribute('y1', String(z1));
        el.setAttribute('x2', String(x2));
        el.setAttribute('y2', String(z2));
      }
    }
  }

  update(pos: { x: number; z: number }, yaw: number, currentId: string | null): void {
    this.camMark.setAttribute(
      'transform',
      `translate(${pos.x.toFixed(2)} ${pos.z.toFixed(2)}) rotate(${((-yaw * 180) / Math.PI).toFixed(1)})`,
    );
    for (const [id, el] of this.stops) el.classList.toggle('active', id === currentId);
    const zi = zoneAt(this.layout, pos.x, pos.z);
    this.roomRects.forEach((r, i) => r.classList.toggle('active', i === zi));
    this.roomGroups.forEach((g, i) => g.classList.toggle('active', i === zi));
    this.svg.dataset.room = String(zi);
  }
}
