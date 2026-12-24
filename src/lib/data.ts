import type { ArtistContent, GalleryData, MediumCategory, Work } from '../types';

const BASE = import.meta.env.BASE_URL ?? '/';

export function withBase(path: string): string {
  if (!path) return '';
  if (/^(https?:|data:|blob:)/i.test(path)) return path;
  const cleanBase = BASE.endsWith('/') ? BASE : `${BASE}/`;
  const cleanPath = path.startsWith('/') ? path.slice(1) : path;
  return `${cleanBase}${cleanPath}`;
}

export async function fetchGalleryData(): Promise<GalleryData> {
  const res = await fetch(withBase('data/works.json'));
  if (!res.ok) {
    throw new Error(`Impossible de charger le catalogue (${res.status}).`);
  }
  const data = (await res.json()) as GalleryData;
  if (!data || !Array.isArray(data.works) || !Array.isArray(data.rooms)) {
    throw new Error('Format de catalogue invalide.');
  }
  if (data.tagline && /huiles?\s*(?:&|et)\s*aquarelles?/i.test(data.tagline)) {
    data.tagline = 'Huiles, acryliques et aquarelles';
  }
  return data;
}

export async function fetchArtistData(): Promise<ArtistContent | null> {
  try {
    const res = await fetch(withBase('data/artist.json'));
    if (!res.ok) return null;
    return (await res.json()) as ArtistContent;
  } catch {
    return null;
  }
}

export function isTodo(val?: string | null): boolean {
  const trimmed = (val ?? '').trim();
  return trimmed === '' || /^TODO\b/i.test(trimmed);
}

export function cleanText(val?: string | null): string | null {
  if (isTodo(val)) return null;
  return (val ?? '').trim();
}

export function getSrcSet(work: Work, format: 'avif' | 'webp'): string {
  return (work.images ?? [])
    .filter((v) => Boolean(v[format]))
    .map((v) => `${withBase(v[format])} ${v.width}w`)
    .join(', ');
}

export function getFallbackSrc(work: Work): string {
  const imgs = work.images ?? [];
  const candidate =
    imgs.find((i) => i.jpeg && i.width === 800)?.jpeg ??
    imgs.find((i) => i.jpeg)?.jpeg ??
    work.image ??
    work.imageFull;
  return withBase(candidate);
}

export function getBestTextureUrl(work: Work, maxWidth = 1080): string {
  const variants = (work.images ?? []).filter((v) => Boolean(v.webp));
  if (variants.length > 0) {
    const fits = variants.filter((v) => v.width <= maxWidth);
    const chosen = fits.length > 0 ? fits[fits.length - 1] : variants[variants.length - 1];
    return withBase(chosen.webp);
  }
  return withBase(work.imageFull || work.image);
}

export function getMediumCategory(medium: string): Exclude<MediumCategory, 'all'> {
  const m = medium.toLowerCase();
  if (m.includes('huile') || m.includes('acrylique')) return 'huile';
  if (m.includes('aquarelle')) return 'aquarelle';
  return 'autre';
}

export function getMediumLabel(category: MediumCategory): string {
  switch (category) {
    case 'huile':
      return 'Huiles et acryliques';
    case 'aquarelle':
      return 'Aquarelles';
    case 'autre':
      return 'Autres';
    default:
      return 'Toutes techniques';
  }
}

export function getRoomName(rooms: GalleryData['rooms'], roomId: string): string {
  return rooms.find((r) => r.id === roomId)?.name ?? roomId;
}

export function formatWorkIndex(index: number, total: number): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(index + 1)} / ${pad(total)}`;
}

export function formatYear(work: Work): string | null {
  return work.year > 0 ? String(work.year) : null;
}

export function formatAvailability(work: Work): string | null {
  return cleanText(work.availability);
}
