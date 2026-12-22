interface FooterProps {
  artistName: string;
  tagline: string;
  onOpenGallery: () => void;
}

export function Footer({ artistName, tagline, onOpenGallery }: FooterProps) {
  return (
    <footer className="border-t border-line bg-surface">
      <div className="mx-auto flex max-w-[1360px] flex-col gap-8 px-6 py-12 sm:flex-row sm:items-center sm:justify-between sm:px-10 lg:px-14">
        <div>
          <p className="font-serif text-[16px] font-medium tracking-[-0.02em] text-ink">
            {artistName}
          </p>
          <p className="mt-0.5 text-[13.5px] text-muted">{tagline}</p>
        </div>

        <nav aria-label="Pied de page" className="flex flex-wrap items-center gap-x-8 gap-y-2">
          <button
            type="button"
            onClick={() => document.getElementById('oeuvres')?.scrollIntoView({ behavior: 'smooth' })}
            className="flex min-h-[44px] cursor-pointer items-center text-[14px] text-muted transition-colors hover:text-ink"
          >
            Œuvres
          </button>
          <button
            type="button"
            onClick={onOpenGallery}
            className="flex min-h-[44px] cursor-pointer items-center text-[14px] text-muted transition-colors hover:text-ink"
          >
            Galerie 3D
          </button>
          <button
            type="button"
            onClick={() => document.getElementById('artiste')?.scrollIntoView({ behavior: 'smooth' })}
            className="flex min-h-[44px] cursor-pointer items-center text-[14px] text-muted transition-colors hover:text-ink"
          >
            L’artiste
          </button>
          <a
            href="/admin"
            className="flex min-h-[44px] items-center text-[13.5px] text-muted/75 transition-colors hover:text-ink"
          >
            Gestion
          </a>
        </nav>
      </div>
    </footer>
  );
}
