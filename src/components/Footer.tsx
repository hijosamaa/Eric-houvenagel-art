import { ArrowUpRight } from 'lucide-react';

interface FooterProps {
  artistName: string;
  onOpenGallery: () => void;
}

export function Footer({ artistName, onOpenGallery }: FooterProps) {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-line bg-paper">
      <div className="mx-auto flex max-w-[1440px] flex-col items-start justify-between gap-6 px-6 py-12 sm:flex-row sm:items-center sm:px-10 lg:px-14">
        <div>
          <p className="font-serif text-2xl font-normal text-ink">{artistName}</p>
          <p className="mt-1 font-mono text-[10.5px] tracking-[0.06em] text-muted">
            © {year} {artistName} — Tous droits réservés
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-7 text-[13px] text-muted">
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
            className="inline-flex cursor-pointer items-center gap-1 border-b border-accent pb-0.5 font-medium text-accent transition-colors hover:border-ink hover:text-ink"
          >
            <span>Galerie 3D</span>
            <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.6} />
          </button>
        </div>
      </div>
    </footer>
  );
}
