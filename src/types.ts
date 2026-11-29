export interface RoomDef {
  id: string;
  name: string;
  order: number;
}

/** Une variante responsive d'une œuvre : chemins relatifs (base = BASE_URL) par format. */
export interface WorkImage {
  width: number;
  webp: string;
  avif: string;
  /** JPEG existant à cette largeur ('' si aucun) — sert de fallback `src`. */
  jpeg: string;
}

export interface Work {
  id: string;
  title: string;
  year: number;
  /**
   * Emplacement « TODO: … » quand l'année réelle n'est pas fournie (`year` vaut alors 0).
   * C3 : aucune date n'est devinée — la fiche affiche « à préciser ».
   */
  yearTodo?: string;
  /**
   * Disponibilité fournie par l'artiste (« Œuvre disponible », « Collection particulière »…)
   * ou emplacement « TODO: … ». Absent = information inconnue, jamais supposée.
   */
  availability?: string;
  medium: string;
  dimensions: string;
  /**
   * Dimensions **réelles de la feuille / toile** en centimètres (largeur, hauteur).
   * C'est ce qui donne l'échelle du lieu : une aquarelle de 30 cm ne peut pas être un
   * panneau de 1,50 m. Absent → repli sur un format de 1,50 m de haut.
   */
  size?: { w: number; h: number };
  description: string;
  room: string;
  order: number;
  image: string;
  imageFull: string;
  /** Variantes WebP/AVIF/JPEG triées par largeur croissante (itération D). */
  images: WorkImage[];
  /** Data-URL base64 d'un aperçu 16px flouté (LQIP) pour le fond pendant le chargement. */
  lqip: string;
  ratio: number;
}

export interface GalleryData {
  artist: string;
  tagline: string;
  rooms: RoomDef[];
  works: Work[];
}

/**
 * C3 — le portrait de l'artiste. Tous les champs sont des emplacements : tant que la
 * valeur est vide ou commence par « TODO », l'interface affiche une réserve, jamais une
 * valeur inventée. Voir `docs/plan/c3-a-remplir.md`.
 */
export interface ArtistPortrait {
  src?: string;
  alt?: string;
  caption?: string;
}

/**
 * C3 — contenu éditorial de la page « L'artiste », recopié tel quel de `data/site.json`
 * dans `public/data/artist.json` par `scripts/build-data.mjs`.
 */
export interface ArtistPage {
  /** Ville / atelier. */
  place?: string;
  /** Une phrase de démarche. */
  statement?: string;
  /** 150–250 mots, un ou deux paragraphes. */
  bio?: string[];
  portrait?: ArtistPortrait;
  /** Une ligne par exposition. */
  exhibitions?: string[];
  /** Une ligne par article de presse. */
  press?: string[];
  contact?: {
    /** Adresse e-mail : seule source du lien `mailto:`. */
    email?: string;
    /** Mention facultative (« Œuvres disponibles »). */
    mention?: string;
  };
}

/** Document `public/data/artist.json` : identité + page de l'artiste + sommaire des salles. */
export interface ArtistContent extends ArtistPage {
  artist: string;
  tagline: string;
  rooms?: RoomDef[];
  workCount?: number;
}
