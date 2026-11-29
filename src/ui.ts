import type { PlacedWork } from './gallery/layout';
import type { ArtistContent, Work } from './types';

// ---------- Itération D : images responsives (WebP/AVIF + srcset + LQIP) ----------

export type ImgFormat = 'avif' | 'webp' | 'jpeg';

/** Détection canvas : le navigateur sait-il encoder/décoder ce mime ? */
export function detectFormat(mime: string): boolean {
  try {
    const c = document.createElement('canvas');
    c.width = c.height = 1;
    return c.toDataURL(mime).startsWith(`data:${mime}`);
  } catch {
    return false;
  }
}

export function webpSupported(): boolean {
  return detectFormat('image/webp');
}

let preferredCache: ImgFormat | null = null;
/** Format servi dans le srcset du DOM : AVIF > WebP > JPEG. */
export function preferredFormat(): ImgFormat {
  if (preferredCache) return preferredCache;
  preferredCache = detectFormat('image/avif') ? 'avif' : detectFormat('image/webp') ? 'webp' : 'jpeg';
  return preferredCache;
}

/** srcset "N w" pour un format donné, toutes largeurs disponibles. */
export function srcsetFor(work: Work, format: ImgFormat): string {
  return (work.images ?? [])
    .filter((i) => i[format])
    .map((i) => `${i[format]} ${i.width}w`)
    .join(', ');
}

/** URL du meilleur candidat ≤ maxWidth pour un format (le plus grand sinon). */
export function pickUrl(work: Work, format: ImgFormat, maxWidth = Infinity): string {
  const all = (work.images ?? []).filter((i) => i[format]);
  const cands = all.filter((i) => i.width <= maxWidth);
  const pool = cands.length > 0 ? cands : all;
  return pool.length > 0 ? pool[pool.length - 1][format] : '';
}

/** JPEG de secours pour l'attribut `src` (800w de préférence). */
export function fallbackSrc(work: Work): string {
  const imgs = work.images ?? [];
  return imgs.find((i) => i.jpeg && i.width === 800)?.jpeg ?? imgs.find((i) => i.jpeg)?.jpeg ?? work.image ?? work.imageFull;
}

/** Pose srcset/sizes (format préféré) + LQIP en fond pendant le chargement. */
export function setResponsiveImg(img: HTMLImageElement, work: Work, base: string, sizes: string): void {
  img.sizes = sizes;
  // réserve la place avant le chargement (CLS=0) : ratio connu via works.json
  if (work.ratio > 0) img.style.aspectRatio = String(work.ratio);
  const ss = srcsetFor(work, preferredFormat());
  if (ss) img.srcset = ss;
  img.src = base + fallbackSrc(work);
  if (work.lqip) {
    img.style.backgroundImage = `url("${work.lqip}")`;
    img.style.backgroundSize = 'cover';
    img.style.backgroundPosition = 'center';
    img.style.backgroundRepeat = 'no-repeat';
    img.addEventListener(
      'load',
      () => {
        img.style.backgroundImage = '';
        img.style.backgroundSize = '';
        img.style.backgroundPosition = '';
        img.style.backgroundRepeat = '';
      },
      { once: true },
    );
  }
}
// -------------------------------------------------------------------------------

export interface IndexGroup {
  name: string;
  works: PlacedWork[];
}

export interface UICallbacks {
  onPrev: () => void;
  onNext: () => void;
  onFreeToggle: () => void;
  onEnter: () => void;
  onClosePanel: () => void;
  onZoom: () => void;
  onEndRestart: () => void;
  onEndIndex: () => void;
}

export interface UI {
  /** Légende du cartel : titre de l'œuvre courante + méta en une ligne. */
  setCaption(title: string, meta: string): void;
  /** Ligne « Salle 2/5 · Marines & Bretagne » au-dessus du titre du cartel. */
  setRoomLabel(text: string): void;
  /** Barre des salles (haut droit) : construit un chip par salle. */
  buildRooms(rooms: { name: string; lobby?: boolean }[], onPick: (zoneIndex: number) => void): void;
  /** Salle active dans la barre (index −1 = aucune). */
  setActiveRoom(zoneIndex: number): void;
  setProgressBar(t: number): void;
  toast(msg: string, ms?: number): void;
  hideToast(): void;
  setWorks(works: PlacedWork[]): void;
  buildIndex(groups: IndexGroup[], baseUrl: string, onPick: (p: PlacedWork) => void): void;
  openIndex(): void;
  closeIndex(): void;
  indexIsOpen(): boolean;
  openPanel(p: PlacedWork): void;
  closePanel(): void;
  panelIsOpen(): boolean;
  openLightbox(p: PlacedWork): void;
  lbNav(dir: 1 | -1): PlacedWork | null;
  lbZoom(dir: 1 | -1): void;
  closeLightbox(): void;
  lightboxIsOpen(): boolean;
  showEnd(v: boolean): void;
  endIsOpen(): boolean;
  setLoader(ratio: number, done: boolean): void;
  /** Base sans œuvre : message explicite, commandes retirées. */
  setEmpty(message: string): void;
  /** Fondu au papier, exécution de `during` sous le voile, retour. */
  veil(during: () => void): void;
  hideIntro(): void;
  setFreeLabel(active: boolean): void;
}

/** Une ligne de méta factuelle : « <année>, Acrylique sur bois, 80 × 80 cm ». */
export function metaLine(w: Work): string {
  return [w.year > 0 ? String(w.year) : null, w.medium || null, w.dimensions || null]
    .filter(Boolean)
    .join(', ');
}

// ---------- C3 : les emplacements de contenu (« TODO: … ») ----------
// Le peintre n'a pas encore fourni sa biographie, ses dates ni son adresse. Rien n'est
// inventé : un champ vide ou qui commence par « TODO » est un **emplacement**, rendu comme
// une réserve explicite (« à fournir »), jamais comme une valeur plausible.

/** Vrai si le champ est vide ou reste un emplacement « TODO: … » à remplir. */
export function needsFill(value: string | null | undefined): boolean {
  const v = (value ?? '').trim();
  return v === '' || /^TODO\b/i.test(v);
}

/** Texte complet d'un emplacement, sans le préfixe : « TODO: portrait — chemin » → « portrait — chemin ». */
export function todoText(value: string | null | undefined): string {
  return (value ?? '').trim().replace(/^TODO\s*:?\s*/i, '');
}

const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`#${id} introuvable`);
  return el as T;
};

export function initUI(cb: UICallbacks, baseUrl: string): UI {
  const panel = $('panel');
  const lightbox = $('lightbox');
  const lbImg = $('lightbox-img') as HTMLImageElement;
  const intro = $('intro');
  const indexOverlay = $('index-overlay');
  const endOverlay = $('end');
  const appEl = document.getElementById('app');
  let toastTimer: number | undefined;
  let works: PlacedWork[] = [];
  let lbId: string | null = null;
  let zoom = 1;
  /**
   * Focus rendu à la fermeture, par dialogue. La fiche, l'index et la visionneuse
   * s'ouvrent depuis des points différents : un seul `lastFocus` partagé rendait le
   * focus au mauvais endroit quand deux dialogues s'enchaînaient.
   */
  const focusOrigin = new Map<HTMLElement, HTMLElement | null>();
  /** Durée du fondu des overlays (--d-ui) : le masquage attend la fin de la transition. */
  const FADE_MS = 240;
  /** Jeton de fermeture : une réouverture pendant le fondu annule le masquage. */
  const fadeSeq = new WeakMap<HTMLElement, number>();

  function restoreFocus(dialog: HTMLElement): void {
    const origin = focusOrigin.get(dialog) ?? null;
    focusOrigin.delete(dialog);
    if (origin && document.contains(origin) && !origin.closest('[inert]')) {
      origin.focus({ preventScroll: true });
    }
  }

  /**
   * Dialogue au premier plan : lui seul est modal, lui seul reçoit le focus. Un overlay en
   * cours de fermeture (`is-closing`) ne l'est plus : sinon le fond restait inerte 240 ms
   * de trop et `aria-modal` mentait pendant tout le fondu.
   */
  function isForeground(el: HTMLElement): boolean {
    return !el.classList.contains('hidden') && !el.classList.contains('is-closing');
  }

  function topDialog(): HTMLElement | null {
    if (isForeground(lightbox)) return lightbox;
    if (isForeground(indexOverlay)) return indexOverlay;
    if (panel.classList.contains('open')) return panel;
    return null;
  }

  /**
   * Un dialogue ouvert rend le reste inerte : les six contrôles de la fiche restaient
   * atteignables au clavier derrière `aria-hidden`, et `#index-overlay` annonçait un
   * piège de focus qui n'existait pas. `inert` retire le fond de l'ordre de tabulation
   * **et** de l'arbre d'accessibilité ; `aria-modal` suit l'état réel (jamais retiré,
   * sinon l'attribut ment au balisage).
   */
  function syncModality(): void {
    const top = topDialog();
    if (appEl) {
      for (const child of Array.from(appEl.children)) {
        if (child === top) child.removeAttribute('inert');
        else if (top) child.setAttribute('inert', '');
        else child.removeAttribute('inert');
      }
    }
    document.getElementById('scroll-spacer')?.toggleAttribute('inert', top !== null);
    for (const dialog of [panel, indexOverlay, lightbox]) {
      const isTop = dialog === top;
      dialog.setAttribute('aria-modal', isTop ? 'true' : 'false');
      if (isTop) dialog.removeAttribute('aria-hidden');
      else dialog.setAttribute('aria-hidden', 'true');
      if (dialog === panel) {
        // fiche fermée : ses contrôles ne doivent plus être tabulables du tout
        if (isTop) dialog.removeAttribute('inert');
        else dialog.setAttribute('inert', '');
      }
    }
  }

  /** Ferme le piège : Tab ne sort pas du dialogue ouvert. */
  function trapTab(e: KeyboardEvent): void {
    if (e.key !== 'Tab') return;
    const dialog = topDialog();
    if (!dialog) return;
    const focusables = [
      ...dialog.querySelectorAll<HTMLElement>(
        'a[href],button:not([disabled]),input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])',
      ),
    ].filter((el) => el.getBoundingClientRect().width > 0 && getComputedStyle(el).visibility !== 'hidden');
    if (focusables.length === 0) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = document.activeElement;
    if (e.shiftKey && (active === first || !dialog.contains(active))) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && (active === last || !dialog.contains(active))) {
      e.preventDefault();
      first.focus();
    }
  }
  window.addEventListener('keydown', trapTab);

  /** Apparition d'un overlay : fondu de 240 ms, contenu de 8 px vers le haut. */
  function showOverlay(el: HTMLElement): void {
    // `showEnd` est appelé à chaque image : sans ce garde, chaque frame relançait le fondu.
    if (el.classList.contains('is-open') && !el.classList.contains('is-closing')) return;
    fadeSeq.set(el, (fadeSeq.get(el) ?? 0) + 1);
    el.classList.remove('hidden', 'is-closing');
    void el.offsetWidth; // force le reflow, sinon la transition ne part pas
    el.classList.add('is-open');
  }

  /** Disparition : la classe de fermeture joue le fondu, le masquage attend la fin. */
  function hideOverlay(el: HTMLElement): void {
    if (el.classList.contains('hidden') || el.classList.contains('is-closing')) return;
    const seq = (fadeSeq.get(el) ?? 0) + 1;
    fadeSeq.set(el, seq);
    el.classList.remove('is-open');
    el.classList.add('is-closing');
    window.setTimeout(() => {
      if (fadeSeq.get(el) !== seq) return;
      el.classList.add('hidden');
      el.classList.remove('is-closing');
    }, FADE_MS);
  }

  /** Ouvre l'index : focus sur la fermeture, fond inerte, `aria-modal` à jour. */
  function openIndexOverlay(): void {
    const origin = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    // La fiche passe au second plan : son origine de focus n'est plus joignable.
    closePanelOverlay();
    showOverlay(indexOverlay);
    syncModality();
    const target = $('index-close');
    const usable = origin && document.contains(origin) && !origin.closest('[inert]') ? origin : null;
    focusOrigin.set(indexOverlay, usable ?? $('btn-index'));
    target.focus({ preventScroll: true });
  }

  function closeIndexOverlay(): void {
    if (indexOverlay.classList.contains('hidden')) return;
    hideOverlay(indexOverlay);
    syncModality();
    restoreFocus(indexOverlay);
  }

  function closePanelOverlay(): void {
    if (!panel.classList.contains('open')) return;
    panel.classList.remove('open');
    document.getElementById('app')?.classList.remove('panel-open');
    syncModality();
    restoreFocus(panel);
    // main.ts doit le savoir : c'est lui qui retire `?w=` de l'URL (et `closePanel()`
    // est idempotent, donc l'appel en retour ne boucle pas).
    cb.onClosePanel();
  }

  // Le bandeau d'entrée montre la première œuvre en grand, mais `sizes` a été posé par
  // main.ts pour l'ancien trio de vignettes (96 px) : une image responsive sans largeur
  // explicite prend la taille annoncée par `sizes`, donc le navigateur ne téléchargeait
  // que le candidat 480 px. On rétablit la vérité du bandeau ici, sans toucher main.ts.
  const poster = document.querySelector<HTMLImageElement>('#intro-strip img');
  if (poster) poster.sizes = '(max-width: 720px) 100vw, 70vw';

  // ---- C3 : page de l'artiste, méta d'œuvre, fin de visite ----
  const artistOverlay = $('artist-overlay');
  const artistTitle = $('artist-title');
  /** Document `data/artist.json` (structure + emplacements à remplir). */
  let artistContent: ArtistContent | null = null;
  /** Adresse réelle fournie dans les données : seule source du lien `mailto:`. */
  let artistEmail = '';
  /** Sommaire des salles (index), réutilisé par le plan de l'écran de fin. */
  let endRooms: { name: string; count: number }[] = [];
  let artistReturnFocus: HTMLElement | null = null;

  $('btn-prev').addEventListener('click', cb.onPrev);
  $('btn-next').addEventListener('click', cb.onNext);
  $('btn-free').addEventListener('click', cb.onFreeToggle);
  $('btn-enter').addEventListener('click', cb.onEnter);
  $('btn-index').addEventListener('click', () => {
    if (indexOverlay.classList.contains('hidden')) openIndexOverlay();
    else closeIndexOverlay();
  });
  $('index-close').addEventListener('click', closeIndexOverlay);
  $('panel-close').addEventListener('click', closePanelOverlay);
  $('panel-prev').addEventListener('click', cb.onPrev);
  $('panel-next').addEventListener('click', cb.onNext);
  $('panel-zoom').addEventListener('click', cb.onZoom);
  $('panel-index').addEventListener('click', () => {
    // La fiche se ferme : main.ts retire `?w=` de l'URL avant que l'index s'ouvre.
    cb.onClosePanel();
    openIndexOverlay();
  });
  $('panel-back').addEventListener('click', closePanelOverlay);
  ($('panel-img') as HTMLImageElement).addEventListener('click', cb.onZoom);
  $('lb-close').addEventListener('click', (e) => {
    e.stopPropagation();
    closeLightboxOverlay();
  });
  $('lb-prev').addEventListener('click', (e) => {
    e.stopPropagation();
    cb.onPrev();
  });
  $('lb-next').addEventListener('click', (e) => {
    e.stopPropagation();
    cb.onNext();
  });
  lightbox.addEventListener('click', () => closeLightboxOverlay());
  $('end-restart').addEventListener('click', cb.onEndRestart);
  $('end-index').addEventListener('click', cb.onEndIndex);

  // C3 : la page de l'artiste s'ouvre depuis la scène, la fiche, l'index et la fin de visite.
  $('btn-artist').addEventListener('click', () => openArtist($('btn-artist')));
  $('index-artist').addEventListener('click', () => openArtist($('index-artist')));
  $('panel-artist').addEventListener('click', () => openArtist($('panel-artist')));
  $('artist-close').addEventListener('click', () => closeArtist());
  // Capture : la page de l'artiste recouvre l'index et la fiche ; Échap ne doit fermer
  // qu'elle (controls.ts écoute aussi Échap, pour les surfaces du dessous).
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.key !== 'Escape' || artistOverlay.classList.contains('hidden')) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      closeArtist();
    },
    { capture: true },
  );

  lightbox.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      zoom = Math.min(3, Math.max(1, zoom - e.deltaY * 0.0012));
      lbImg.style.transform = `scale(${zoom})`;
      lbImg.style.cursor = zoom > 1 ? 'zoom-out' : 'zoom-in';
    },
    { passive: false },
  );
  lbImg.addEventListener('click', (e) => {
    e.stopPropagation();
    if (zoom > 1) {
      zoom = 1;
      lbImg.style.transform = 'scale(1)';
      lbImg.style.cursor = 'zoom-in';
    }
  });

  let touchX = 0;
  let touchY = 0;
  lightbox.addEventListener(
    'touchstart',
    (e) => {
      touchX = e.touches[0].clientX;
      touchY = e.touches[0].clientY;
    },
    { passive: true },
  );
  lightbox.addEventListener(
    'touchend',
    (e) => {
      const dx = e.changedTouches[0].clientX - touchX;
      const dy = e.changedTouches[0].clientY - touchY;
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        if (dx < 0) cb.onNext();
        else cb.onPrev();
      }
    },
    { passive: true },
  );

  function applyZoom(): void {
    lbImg.style.transform = `scale(${zoom})`;
    lbImg.style.cursor = zoom > 1 ? 'zoom-out' : 'zoom-in';
  }

  function showLightbox(p: PlacedWork): void {
    lbId = p.work.id;
    zoom = 1;
    applyZoom();
    setResponsiveImg(lbImg, p.work, baseUrl, '92vw');
    lbImg.alt = p.work.title;
    $('lb-title').textContent = p.work.title;
    $('lb-meta').textContent = metaLine(p.work);
    if (!isForeground(lightbox)) {
      // origine du focus : c'est « Voir en grand » de la fiche (focus rendu à la fermeture)
      focusOrigin.set(
        lightbox,
        document.activeElement instanceof HTMLElement ? document.activeElement : null,
      );
    }
    showOverlay(lightbox);
    syncModality();
    ($('lb-close') as HTMLButtonElement).focus({ preventScroll: true });
  }

  // ---------- C3 : rendu des blocs de contenu ----------

  /**
   * Écrit une valeur dans un élément. Un emplacement « TODO: … » devient une réserve
   * explicite (`todoLabel`), et l'instruction complète reste accessible en infobulle —
   * c'est la fiche de travail du peintre, pas une valeur. Aucun texte n'est inventé.
   */
  function fillText(el: HTMLElement, value: string | null | undefined, todoLabel = 'à fournir'): void {
    const v = (value ?? '').trim();
    if (needsFill(v)) {
      el.textContent = todoLabel;
      el.classList.add('c3-todo');
      el.dataset.todo = '1';
      if (v !== '') el.title = todoText(v);
      else el.removeAttribute('title');
      return;
    }
    el.textContent = v;
    el.classList.remove('c3-todo');
    delete el.dataset.todo;
    el.removeAttribute('title');
  }

  /** Une liste de repères : une ligne par entrée, ou une réserve si le peintre n'a rien fourni. */
  function fillList(section: HTMLElement, items: string[] | undefined, todoLabel: string): void {
    const ul = section.querySelector('ul');
    if (!ul) return;
    ul.textContent = '';
    const entries = (items ?? []).map((s) => s.trim()).filter((s) => s !== '');
    const list = entries.length > 0 ? entries : [''];
    for (const entry of list) {
      const li = document.createElement('li');
      fillText(li, entry, todoLabel);
      ul.appendChild(li);
    }
  }

  function renderPortrait(page: ArtistContent): void {
    const fig = $('artist-portrait');
    fig.textContent = '';
    const portrait = page.portrait ?? {};
    if (needsFill(portrait.src)) {
      // Réserve : un cadre vide, à la même place que le portrait à venir.
      const slot = document.createElement('div');
      slot.className = 'c3-todo c3-portrait-slot';
      slot.dataset.todo = '1';
      slot.textContent = 'portrait à fournir';
      if (portrait.src) slot.title = todoText(portrait.src);
      fig.appendChild(slot);
      return;
    }
    const img = document.createElement('img');
    img.src = (portrait.src ?? '').trim();
    img.alt = needsFill(portrait.alt) ? page.artist : (portrait.alt ?? '').trim();
    img.loading = 'lazy';
    img.decoding = 'async';
    fig.appendChild(img);
    if (!needsFill(portrait.caption)) {
      const cap = document.createElement('figcaption');
      cap.textContent = (portrait.caption ?? '').trim();
      fig.appendChild(cap);
    }
  }

  /** Ligne de contact : le lien mailto n'existe que si une adresse réelle est fournie. */
  function renderContact(): void {
    const el = $('artist-contact');
    el.textContent = '';
    const label = document.createElement('span');
    label.className = 'c3-contact-label';
    label.textContent = "Écrire à l'artiste";
    el.appendChild(label);

    const email = artistContent?.contact?.email;
    artistEmail = needsFill(email) ? '' : (email ?? '').trim();
    if (artistEmail !== '') {
      const a = document.createElement('a');
      a.className = 'c3-contact-mail';
      a.href = `mailto:${artistEmail}`;
      a.textContent = artistEmail;
      el.appendChild(a);
    } else {
      const slot = document.createElement('span');
      slot.className = 'c3-todo';
      slot.dataset.todo = '1';
      slot.textContent = 'adresse e-mail à fournir';
      if (email) slot.title = todoText(email);
      el.appendChild(slot);
    }

    // « Œuvres disponibles » n'apparaît que si l'artiste l'a demandé (champ rempli).
    const mention = artistContent?.contact?.mention;
    if (!needsFill(mention)) {
      const m = document.createElement('span');
      m.className = 'c3-mention';
      m.textContent = (mention ?? '').trim();
      el.appendChild(m);
    }
  }

  function renderArtist(page: ArtistContent): void {
    artistContent = page;
    artistTitle.textContent = page.artist || "L'artiste";
    fillText($('artist-place'), page.place, 'lieu à fournir');
    fillText($('artist-statement'), page.statement, 'démarche à fournir');

    const bio = $('artist-bio');
    bio.textContent = '';
    // Les emplacements à remplir ne comptent pas comme des paragraphes : le document n'en
    // est pas moins rédigé parce qu'il a trois réserves. Tant que rien n'est écrit, on
    // affiche **une** réserve, pas une par ligne de `data/site.json`.
    const raw = (page.bio ?? []).map((s) => s.trim()).filter((s) => s !== '');
    const written = raw.filter((s) => !needsFill(s));
    const paras = written.length > 0 ? written : [raw[0] ?? ''];
    for (const text of paras) {
      const p = document.createElement('p');
      fillText(p, text, 'biographie à fournir');
      bio.appendChild(p);
    }

    renderPortrait(page);
    renderContact();
    fillList($('artist-exhibitions'), page.exhibitions, 'expositions à fournir');
    fillList($('artist-press'), page.press, 'presse à fournir');
    const note = $('artist-note');
    note.hidden = true;
    note.textContent = '';
    renderEndContact();
  }

  async function loadArtist(): Promise<void> {
    try {
      const res = await fetch(`${baseUrl}data/artist.json`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      renderArtist((await res.json()) as ArtistContent);
    } catch {
      // Aucune valeur de repli inventée : on dit que le document manque, un point c'est tout.
      const note = $('artist-note');
      note.hidden = false;
      note.textContent = "Le contenu de l'artiste n'a pas pu être chargé.";
      if (!artistTitle.textContent) artistTitle.textContent = "L'artiste";
      renderContact();
      renderEndContact();
    }
  }

  /** Le fond (scène, fiche, index) devient inerte tant que la page de l'artiste est ouverte. */
  function lockBackground(on: boolean): void {
    const app = document.getElementById('app');
    if (!app) return;
    for (const child of Array.from(app.children)) {
      if (child === artistOverlay) continue;
      if (on) child.setAttribute('inert', '');
      else child.removeAttribute('inert');
    }
  }

  function openArtist(from: HTMLElement | null): void {
    artistReturnFocus = from ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    artistOverlay.classList.remove('hidden');
    artistOverlay.scrollTop = 0;
    lockBackground(true);
    if (!artistTitle.textContent) artistTitle.textContent = "L'artiste";
    ($('artist-close') as HTMLButtonElement).focus({ preventScroll: true });
  }

  function closeArtist(): void {
    artistOverlay.classList.add('hidden');
    lockBackground(false);
    // Le point de retour peut avoir disparu entre-temps (l'index refermé, la fiche
    // refermée par le parcours) : on ne rend jamais le focus à un contrôle invisible.
    const target = artistReturnFocus;
    const usable =
      target?.isConnected === true &&
      target.getClientRects().length > 0 &&
      target.closest('[aria-hidden="true"]') === null;
    const fallback = document.getElementById('btn-artist');
    (usable ? target : fallback)?.focus({ preventScroll: true });
    artistReturnFocus = null;
  }

  /**
   * Troisième issue de la fin de visite. Avec une adresse, c'est un vrai lien `mailto:`
   * (on quitte le site) ; sans adresse, c'est un bouton qui ouvre le contact de l'artiste —
   * jamais un lien `mailto:` fabriqué à partir d'un emplacement vide.
   */
  function renderEndContact(): void {
    const old = document.getElementById('end-contact');
    if (!old) return;
    let el: HTMLElement;
    if (artistEmail !== '') {
      const a = document.createElement('a');
      a.href = `mailto:${artistEmail}`;
      a.textContent = "Écrire à l'artiste";
      el = a;
    } else {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = "Écrire à l'artiste";
      b.title = 'Adresse e-mail à fournir';
      b.addEventListener('click', () => openArtist(b));
      el = b;
    }
    el.id = 'end-contact';
    el.className = 'btn btn-primary';
    old.replaceWith(el);
  }

  /** Le plan de l'écran de fin : les salles et leur compte, dits depuis les données. */
  function renderEndPlan(): void {
    const el = $('end-plan');
    el.textContent = '';
    const count = document.createElement('span');
    count.className = 'c3-end-count';
    count.textContent = `${endRooms.length} salles · ${works.length} œuvres`;
    const names = document.createElement('span');
    names.className = 'c3-end-rooms';
    names.textContent = endRooms.map((r) => `${r.name} (${r.count})`).join(' · ');
    el.appendChild(count);
    if (names.textContent) el.appendChild(names);
  }

  // C3 : le document de l'artiste arrive après le premier rendu (il ne bloque pas la 3D).
  void loadArtist();

  function closeLightboxOverlay(): void {
    if (lightbox.classList.contains('hidden')) return;
    hideOverlay(lightbox);
    lbId = null;
    syncModality();
    restoreFocus(lightbox);
  }

  syncModality();

  return {
    setCaption(title, meta) {
      const t = $('cap-title');
      const m = $('cap-meta');
      if (t.textContent !== title) t.textContent = title;
      if (m.textContent !== meta) m.textContent = meta;
    },
    setRoomLabel(text) {
      const el = $('cap-room');
      if (el.textContent !== text) el.textContent = text;
      el.classList.toggle('empty', text === '');
    },
    buildRooms(rooms, onPick) {
      const bar = $('rooms-bar');
      bar.innerHTML = '';
      // Numérotation : 1…3 pour les salles d'accrochage, le sas n'est pas numéroté (il
      // affichait « 2 » quand le cartel annonçait « Salle 1/3 »).
      let n = 0;
      rooms.forEach((r, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'room-chip';
        if (r.lobby) b.classList.add('lobby');
        b.setAttribute('aria-label', r.lobby ? "Revenir à l'entrée" : `Aller à la salle ${r.name}`);
        const num = document.createElement('span');
        num.className = 'room-num';
        if (r.lobby) {
          // une maison, pas un chiffre : sur mobile les noms sont masqués et le sas
          // restait une pastille muette
          num.innerHTML =
            '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M1.4 5.6 6 1.6l4.6 4M2.6 5v5.4h6.8V5"/></svg>';
        } else {
          num.textContent = String(++n);
        }
        const name = document.createElement('span');
        name.className = 'room-name';
        name.textContent = r.name;
        b.appendChild(num);
        b.appendChild(name);
        b.addEventListener('click', () => onPick(i));
        bar.appendChild(b);
      });
    },
    setActiveRoom(zoneIndex) {
      const chips = $('rooms-bar').children;
      for (let i = 0; i < chips.length; i++) {
        chips[i].classList.toggle('active', i === zoneIndex);
      }
    },
    setProgressBar(t) {
      $('progress-fill').style.width = `${Math.round(t * 100)}%`;
    },
    toast(msg, ms = 4000) {
      const t = $('toast');
      t.textContent = msg;
      t.classList.add('show');
      window.clearTimeout(toastTimer);
      // 4 s au maximum : un message qui reste 8 ou 9 s encombre le haut de l'écran au
      // moment précis où l'on découvre la navigation.
      toastTimer = window.setTimeout(() => t.classList.remove('show'), Math.min(ms, 4000));
    },
    hideToast() {
      window.clearTimeout(toastTimer);
      $('toast').classList.remove('show');
    },
    setWorks(w) {
      works = w;
    },
    buildIndex(groups, base, onPick) {
      endRooms = groups.map((g) => ({ name: g.name, count: g.works.length }));
      const body = $('index-body');
      body.innerHTML = '';
      // **Échelle réelle.** Une plaque est large de `--plate` % de sa colonne ; sa hauteur
      // suit le format du tableau (`aspect-ratio` posé par `setResponsiveImg`). Pour que
      // la **surface** rendue soit proportionnelle à la surface réelle (cm²) quel que soit
      // le format, la largeur se déduit de la surface et du format :
      //     largeur² / format = k² × surface      =>      largeur = k × √(surface × format)
      // Une huile de 100 × 100 cm pèse donc dix fois une aquarelle de 25 × 36 cm, et
      // l'écart mesuré des rapports de surface reste sous le pour cent.
      // C'est ici et non en CSS : les dimensions sont dans la donnée (C3 en est
      // propriétaire), et une plaque qui mentirait sur l'échelle serait un mensonge de
      // catalogue.
      const surface = (p: PlacedWork): number => {
        const ratio = p.work.ratio > 0 ? p.work.ratio : p.w / Math.max(0.01, p.h);
        return Math.sqrt(Math.max(0.0001, p.w * p.h) * ratio);
      };
      const all = groups.flatMap((g) => g.works);
      const maxPlate = Math.max(0.0001, ...all.map(surface));
      let total = 0;
      for (const group of groups) {
        const section = document.createElement('section');
        section.className = 'index-room';
        const h = document.createElement('h3');
        h.textContent = group.name;
        section.appendChild(h);
        const grid = document.createElement('div');
        grid.className = 'index-grid';
        for (const p of group.works) {
          total++;
          const card = document.createElement('button');
          card.className = 'index-card';
          card.type = 'button';
          card.style.setProperty('--plate', ((surface(p) / maxPlate) * 100).toFixed(2));
          const frame = document.createElement('span');
          frame.className = 'index-card-frame';
          const img = document.createElement('img');
          setResponsiveImg(img, p.work, base, '(max-width: 720px) 92vw, 30vw');
          img.alt = p.work.title;
          img.loading = 'lazy';
          img.decoding = 'async';
          frame.appendChild(img);
          const t = document.createElement('span');
          t.className = 'index-card-title';
          t.textContent = p.work.title;
          const m = document.createElement('span');
          m.className = 'index-card-meta';
          m.textContent = metaLine(p.work);
          card.appendChild(frame);
          card.appendChild(t);
          card.appendChild(m);
          card.addEventListener('click', () => {
            // Fermeture par le même chemin que les autres : sinon le fond restait inerte
            // et le focus ne revenait nulle part.
            closeIndexOverlay();
            onPick(p);
          });
          grid.appendChild(card);
        }
        section.appendChild(grid);
        body.appendChild(section);
      }
      // Le compte d'œuvres est un fait de catalogue : il vit sur la ligne de base du
      // titre, en mono `--t2`, et non dans une quatrième échelle display.
      const countEl = document.getElementById('index-count');
      if (countEl) {
        const rooms = groups.filter((g) => g.works.length > 0).length;
        countEl.textContent = `${total} œuvres · ${rooms} salles`;
      }
    },
    openIndex() {
      openIndexOverlay();
    },
    closeIndex() {
      closeIndexOverlay();
    },
    indexIsOpen: () => !indexOverlay.classList.contains('hidden'),
    openPanel(p) {
      const img = $('panel-img') as HTMLImageElement;
      setResponsiveImg(img, p.work, baseUrl, '(max-width: 720px) 88vw, 380px');
      img.alt = p.work.title;
      $('panel-title').textContent = p.work.title;
      // C3 — la fiche permet de décider : date réelle ou emplacement « à fournir »,
      // disponibilité fournie par l'artiste (jamais supposée).
      fillText($('m-year'), p.work.year > 0 ? String(p.work.year) : p.work.yearTodo, 'à fournir');
      $('m-medium').textContent = p.work.medium || '—';
      $('m-dims').textContent = p.work.dimensions || '—';
      $('m-room').textContent = p.roomName;
      fillText($('m-availability'), p.work.availability, 'à fournir');
      $('panel-desc').textContent = p.work.description;
      $('cap-title').textContent = p.work.title;
      $('cap-meta').textContent = metaLine(p.work);
      panel.scrollTop = 0;
      // focus rendu : seulement si le panneau n'était pas déjà ouvert (prev/next le garde)
      const alreadyOpen = panel.classList.contains('open');
      if (!alreadyOpen) {
        focusOrigin.set(
          panel,
          document.activeElement instanceof HTMLElement ? document.activeElement : null,
        );
      }
      panel.classList.add('open');
      document.getElementById('app')?.classList.add('panel-open');
      syncModality();
      // Le focus entre dans la fiche : au clavier, elle restait un panneau fantôme qu'on
      // tabulait sans jamais y être (les 6 contrôles étaient atteignables fiche fermée).
      ($('panel-close') as HTMLButtonElement).focus({ preventScroll: true });
    },
    closePanel() {
      if (panel.classList.contains('open')) closePanelOverlay();
      else syncModality();
    },
    panelIsOpen: () => panel.classList.contains('open'),
    openLightbox(p) {
      showLightbox(p);
    },
    lbNav(dir) {
      if (lbId === null || works.length === 0) return null;
      const idx = works.findIndex((w) => w.work.id === lbId);
      if (idx === -1) return null;
      const next = works[(idx + dir + works.length) % works.length];
      showLightbox(next);
      return next;
    },
    lbZoom(dir) {
      zoom = Math.min(3, Math.max(1, zoom + dir * 0.5));
      applyZoom();
    },
    closeLightbox() {
      closeLightboxOverlay();
    },
    lightboxIsOpen: () => !lightbox.classList.contains('hidden'),
    showEnd(v) {
      // C0 : la fin passe par le même mécanisme de dialogue que la fiche et l'index
      // (fondu, fond inerte, focus rendu). C3 en a retiré la vignette arbitraire : elle
      // est remplacée par le plan des salles, et les trois issues sont dans le document.
      if (v) showOverlay(endOverlay);
      else hideOverlay(endOverlay);
      if (v) renderEndPlan();
    },
    endIsOpen: () => !endOverlay.classList.contains('hidden'),
    setLoader(ratio, done) {
      $('loader-fill').style.width = `${Math.round(ratio * 100)}%`;
      $('loader-text').textContent = done ? 'Prêt. Bonne visite.' : 'Chargement de la galerie…';
      ($('btn-enter') as HTMLButtonElement).disabled = !done;
    },
    veil(during) {
      // 240 ms à l'aller comme au retour (--d-ui) : le voile monte à 0,8, on bascule
      // dessous, puis il redescend — plus de flash de papier plein écran.
      const v = $('veil');
      v.classList.add('on');
      window.setTimeout(() => {
        during();
        window.setTimeout(() => v.classList.remove('on'), FADE_MS);
      }, FADE_MS);
    },
    setEmpty(message) {
      // Base sans œuvre publiée : sans ce garde-fou, la barre restait à « Chargement de la
      // galerie… » et le bouton « Entrer » demeurait `disabled` — un domaine mort sans un
      // mot d'explication. On retire aussi les commandes qui ne mènent nulle part.
      $('loader-fill').style.width = '100%';
      $('loader-text').textContent = message;
      const enter = $('btn-enter') as HTMLButtonElement;
      enter.disabled = true;
      enter.textContent = 'Galerie vide';
      $('rooms-bar').classList.add('hidden');
      $('cartel').classList.add('hidden');
      $('intro').classList.add('empty');
    },
    hideIntro() {
      intro.style.opacity = '0';
      window.setTimeout(() => intro.classList.add('hidden'), 460);
    },
    setFreeLabel(active) {
      $('btn-free').textContent = active ? 'Visite guidée' : 'Explorer librement';
      document.body.classList.toggle('free', active);
    },
  };
}
