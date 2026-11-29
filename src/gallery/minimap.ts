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
 *  - chaque toile est un trait à sa **largeur réelle** sur le mur qui la porte (aucune
 *    longueur minimale : à 3,6 px/m, les 7 px imposés faisaient fusionner cinq paires de
 *    toiles, dont les centres sont à 3,2–5,0 px) ; la toile regardée passe à l'accent ;
 *  - la caméra est une **flèche avec son cône de vision** (28°, 3,2 m), orientée au degré ;
 *  - les numéros de salle font **10 px réels** à toutes les échelles (`relayout`), et non
 *    2,6 unités de viewBox qui valaient 8,6 px ici et 5,2 px en tablette ;
 *  - le dessin est `aria-hidden` : **quatre boutons HTML transparents** (un par salle,
 *    superposés aux surfaces) portent le clavier, le survol et les lecteurs d'écran — le
 *    SVG n'était qu'un `<path>` cliquable au pointeur, 0 élément focalisable ;
 *  - les toiles **ne sont pas cliquables** : à cette échelle deux arrêts voisins sont à
 *    3,5 px l'un de l'autre, aucune cible ne peut y tenir. On clique une œuvre dans la
 *    scène, dans l'index ou avec les flèches ; le plan, lui, *agit* par salle.
 *
 * Le rendu est un SVG dans un `viewBox` **en mètres** : aucune mesure du DOM n'entre dans
 * les coordonnées, donc rien ne se désaligne au redimensionnement. Le seul calcul en
 * pixels sert à garantir une longueur minimale visible pour les petites toiles.
 */

/* Marge autour du bâti, en mètres. La gouttière du document est le `padding` CSS
   (12 px) ; ce qui reste ici ne sert qu'à ne pas couper les traits posés sur le nu des
   murs extérieurs. À 0,8 m il restait un liseré de 3 px entre le mur sud et la ligne de
   pied commune aux deux documents. */
const PAD = 0.15;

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
  /** Trait de chaque œuvre, recalculé au redimensionnement. */
  private readonly stopGeom: { line: SVGLineElement; p: PlacedWork }[] = [];
  /** Numéros de salle : leur `font-size` doit être posé en px réels. */
  private readonly nums: SVGTextElement[] = [];
  /** Boutons HTML des salles : la seule surface focalisable du plan. */
  private readonly zones: { btn: HTMLButtonElement; zi: number }[] = [];

  constructor(root: HTMLElement, layout: Layout) {
    this.layout = layout;
    root.classList.add('plan');
    root.textContent = '';

    const B = layout.bounds;
    const w = B.x1 - B.x0 + PAD * 2;
    const h = B.z1 - B.z0 + PAD * 2;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', `${B.x0 - PAD} ${B.z0 - PAD} ${w} ${h}`);
    /* `xMidYMax` : le bâti se pose **sur le bas** de la boîte du document, soit à 144 px
       du haut du document — exactement sur la dernière rangée de la plaque de légende.
       Les deux documents ferment ainsi sur la même ligne. */
    svg.setAttribute('preserveAspectRatio', 'xMidYMax meet');
    svg.setAttribute('class', 'mm-svg');
    // Le dessin n'est pas la cible : les boutons ci-dessous portent le nom et l'action.
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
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
      // Plus de halo de papier : le plan a désormais le papier de la plaque en fond
      // (0,94). Un halo de la même couleur derrière chaque mur ne dessinait rien.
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
        this.nums.push(n);
      }
    });

    // ---- toiles : un trait sur le mur qui les porte ----
    for (const p of layout.placed) {
      const t = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      t.setAttribute('class', 'mm-stop');
      svg.appendChild(t);
      this.stops.set(p.work.id, t);
      this.stopGeom.push({ line: t, p });
    }

    // ---- caméra : flèche + cône de vision ----
    const cam = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    cam.setAttribute('class', 'mm-cam');
    const cone = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    // cône de 28° sur **2,2 m** (3,2 m débordaient de la salle), pointe sur la caméra,
    // ouvert vers -y (le cap est appliqué par la rotation du groupe)
    const half = Math.tan((14 * Math.PI) / 180) * 2.2;
    cone.setAttribute('d', `M0 0L${(-half).toFixed(2)} ${(-2.2).toFixed(2)}A2.25 2.25 0 0 1 ${half.toFixed(2)} ${(-2.2).toFixed(2)}Z`);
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

    // ---- zones clavier : un vrai bouton par salle, par-dessus le dessin ----
    const zones = document.createElement('div');
    zones.className = 'mm-zones';
    layout.rooms.forEach((room, zi) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mm-zone';
      btn.dataset.zi = String(zi);
      btn.setAttribute('aria-label', room.lobby ? 'Revenir à l’entrée' : `Aller à « ${room.name} »`);
      btn.addEventListener('click', () => this.onZonePick?.(zi));
      zones.appendChild(btn);
      this.zones.push({ btn, zi });
    });
    root.appendChild(zones);
  }

  /**
   * Redimensionnement : taille des numéros en **px réels**, largeur des toiles à l'échelle.
   *
   * Le `font-size` d'un `<text>` SVG est en unités du `viewBox` (ici des mètres) : une
   * valeur fixe change de taille à chaque palier. Et aucune longueur minimale pour les
   * toiles — c'est elle qui faisait mentir le plan.
   */
  relayout(): void {
    const rect = this.svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const B = this.layout.bounds;
    const worldW = B.x1 - B.x0 + PAD * 2;
    const worldH = B.z1 - B.z0 + PAD * 2;
    const scale = Math.min(rect.width / worldW, rect.height / worldH);
    if (scale <= 0) return;
    // La taille du numéro est le jeton `--t1` (10 px), pas une constante locale : le plan
    // dessine dans un viewBox en mètres, on convertit donc **en px réels**.
    const t1 = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--t1')) || 10;
    const numSize = (t1 / scale).toFixed(3);
    // Boutons de salle : mêmes rectangles que les surfaces du SVG, jamais sous 36 px.
    const offX = (rect.width - worldW * scale) / 2;
    const offY = (rect.height - worldH * scale) / 2;
    for (const { btn, zi } of this.zones) {
      const room = this.layout.rooms[zi];
      if (!room) continue;
      const w = (room.rect.x1 - room.rect.x0) * scale;
      const h = (room.rect.z1 - room.rect.z0) * scale;
      const growW = Math.max(0, 36 - w) / 2;
      const growH = Math.max(0, 36 - h) / 2;
      const x = offX + (room.rect.x0 - (B.x0 - PAD)) * scale - growW;
      const y = offY + (room.rect.z0 - (B.z0 - PAD)) * scale - growH;
      btn.style.left = `${x.toFixed(1)}px`;
      btn.style.top = `${y.toFixed(1)}px`;
      btn.style.width = `${(w + growW * 2).toFixed(1)}px`;
      btn.style.height = `${(h + growH * 2).toFixed(1)}px`;
    }
    for (const n of this.nums) n.setAttribute('font-size', numSize);
    // Plancher d'un pixel : une aquarelle de 25 cm fait 0,9 px, un trait de 1 px suffit.
    const minLen = 1 / scale;
    for (const g of this.stopGeom) {
      const w = Math.max(g.p.w, minLen);
      const tx = -g.p.nz;
      const tz = g.p.nx;
      const x1 = g.p.x - (tx * w) / 2;
      const z1 = g.p.z - (tz * w) / 2;
      const x2 = g.p.x + (tx * w) / 2;
      const z2 = g.p.z + (tz * w) / 2;
      g.line.setAttribute('x1', String(x1));
      g.line.setAttribute('y1', String(z1));
      g.line.setAttribute('x2', String(x2));
      g.line.setAttribute('y2', String(z2));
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
    for (const { btn, zi: i } of this.zones) btn.classList.toggle('active', i === zi);
    this.roomGroups.forEach((g, i) => g.classList.toggle('active', i === zi));
    this.svg.dataset.room = String(zi);
  }
}
