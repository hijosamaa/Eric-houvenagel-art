export interface RoomMeta {
  id: string;
  name: string;
  order: number;
}

export interface ImageVariant {
  width: number;
  webp: string;
  avif: string;
  jpeg: string;
}

export interface Work {
  id: string;
  title: string;
  year: number;
  yearTodo?: string;
  availability?: string;
  medium: string;
  dimensions: string;
  size?: { w: number; h: number };
  description: string;
  room: string;
  order: number;
  image: string;
  imageFull: string;
  images: ImageVariant[];
  lqip: string;
  ratio: number;
}

export interface GalleryData {
  artist: string;
  tagline: string;
  rooms: RoomMeta[];
  works: Work[];
}

export interface ArtistPortrait {
  src?: string;
  alt?: string;
  caption?: string;
}

export interface ArtistContent {
  artist: string;
  tagline: string;
  rooms?: RoomMeta[];
  workCount?: number;
  place?: string;
  statement?: string;
  bio?: string[];
  portrait?: ArtistPortrait;
  exhibitions?: string[];
  press?: string[];
  contact?: {
    email?: string;
    mention?: string;
  };
}

export type MediumCategory = 'all' | 'huile' | 'aquarelle' | 'autre';
