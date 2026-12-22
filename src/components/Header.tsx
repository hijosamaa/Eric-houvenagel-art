import { useState } from 'react';
import { Menu, X } from 'lucide-react';

interface HeaderProps {
  artistName: string;
  onOpenGallery: () => void;
}

export function Header({ artistName, onOpenGallery }: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  const navigateTo = (id: string) => {
    setMenuOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/92 backdrop-blur-md">
      <div className="mx-auto flex h-[72px] max-w-[1360px] items-center justify-between px-6 sm:px-10 lg:px-14">
        <a
          href="#accueil"
          onClick={(e) => {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: 'smooth' });
            setMenuOpen(false);
          }}
          className="flex min-h-[44px] items-center text-[13px] font-medium uppercase tracking-[0.22em] text-ink transition-colors hover:text-accent sm:text-[14px]"
        >
          {artistName}
        </a>

        <nav aria-label="Navigation principale" className="hidden items-center gap-8 md:flex">
          <button
            type="button"
            onClick={() => navigateTo('oeuvres')}
            className="editorial-link cursor-pointer text-[14px] text-ink transition-colors hover:text-accent"
          >
            Œuvres
          </button>
          <button
            type="button"
            onClick={onOpenGallery}
            className="editorial-link cursor-pointer text-[14px] text-ink transition-colors hover:text-accent"
          >
            Galerie 3D
          </button>
          <button
            type="button"
            onClick={() => navigateTo('artiste')}
            className="editorial-link cursor-pointer text-[14px] text-ink transition-colors hover:text-accent"
          >
            L’Artiste
          </button>
        </nav>

        <button
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          aria-expanded={menuOpen}
          aria-controls="mobile-nav"
          aria-label={menuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
          className="flex h-[44px] w-[44px] cursor-pointer items-center justify-center border border-line text-ink transition-colors hover:border-ink md:hidden"
        >
          {menuOpen ? <X className="h-5 w-5" strokeWidth={1.5} /> : <Menu className="h-5 w-5" strokeWidth={1.5} />}
        </button>
      </div>

      {menuOpen && (
        <nav
          id="mobile-nav"
          aria-label="Navigation mobile"
          className="border-t border-line bg-bg px-6 py-4 md:hidden"
        >
          <div className="flex flex-col divide-y divide-line">
            <button
              type="button"
              onClick={() => navigateTo('oeuvres')}
              className="flex min-h-[48px] w-full cursor-pointer items-center justify-between text-left text-[15px] text-ink"
            >
              <span>Œuvres</span>
              <span aria-hidden="true" className="text-muted">→</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onOpenGallery();
              }}
              className="flex min-h-[48px] w-full cursor-pointer items-center justify-between text-left text-[15px] font-medium text-accent"
            >
              <span>Entrer dans la galerie 3D</span>
              <span aria-hidden="true">→</span>
            </button>
            <button
              type="button"
              onClick={() => navigateTo('artiste')}
              className="flex min-h-[48px] w-full cursor-pointer items-center justify-between text-left text-[15px] text-ink"
            >
              <span>L’Artiste</span>
              <span aria-hidden="true" className="text-muted">→</span>
            </button>
          </div>
        </nav>
      )}
    </header>
  );
}
