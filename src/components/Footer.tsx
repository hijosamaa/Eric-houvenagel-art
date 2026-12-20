interface FooterProps {
  artistName: string;
  onOpenGallery: () => void;
}

export function Footer({ artistName, onOpenGallery }: FooterProps) {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-line bg-white">
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-6 py-10 sm:flex-row sm:items-center sm:px-10 lg:px-12">
        <div>
          <p className="font-serif text-[22px] font-normal text-ink">{artistName}</p>
          <p className="mt-1 text-[13.5px] text-muted">
            © {year} {artistName}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-7 text-[14.5px] text-muted">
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
            className="cursor-pointer font-medium text-ink transition-colors hover:text-muted"
          >
            Galerie 3D
          </button>
        </div>
      </div>
    </footer>
  );
}
