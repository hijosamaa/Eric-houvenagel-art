import { Box } from 'lucide-react';

interface FooterProps {
  artistName: string;
  onOpenGallery: () => void;
}

export function Footer({ artistName, onOpenGallery }: FooterProps) {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-line bg-paper">
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-5 py-12 sm:flex-row sm:items-center sm:px-8 lg:px-12">
        <div>
          <p className="font-serif text-2xl font-medium text-ink">{artistName}</p>
          <p className="mt-1 font-mono text-[11px] text-muted">
            © {year} {artistName} — Tous droits réservés
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-[13px] font-medium text-muted">
          <a href="#oeuvres" className="transition-colors hover:text-ink">
            Œuvres
          </a>
          <a href="#series" className="transition-colors hover:text-ink">
            Séries
          </a>
          <a href="#artiste" className="transition-colors hover:text-ink">
            L’artiste
          </a>
          <a href="#contact" className="transition-colors hover:text-ink">
            Contact
          </a>
          <button
            type="button"
            onClick={onOpenGallery}
            className="inline-flex cursor-pointer items-center gap-1.5 text-accent transition-colors hover:text-accent-dark"
          >
            <Box className="h-3.5 w-3.5" strokeWidth={1.7} />
            <span>Galerie 3D</span>
          </button>
        </div>
      </div>
    </footer>
  );
}
