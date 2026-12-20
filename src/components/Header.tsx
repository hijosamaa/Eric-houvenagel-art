import { useEffect, useState } from 'react';
import { Box, Menu, X } from 'lucide-react';

interface HeaderProps {
  artistName: string;
  onOpenGallery: () => void;
}

const NAV_LINKS = [
  { href: '#oeuvres', label: 'Œuvres' },
  { href: '#series', label: 'Séries' },
  { href: '#artiste', label: 'L’artiste' },
  { href: '#contact', label: 'Contact' },
];

export function Header({ artistName, onOpenGallery }: HeaderProps) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header
      className={`sticky top-0 z-40 border-b transition-colors duration-300 ${
        scrolled
          ? 'border-line bg-paper/92 backdrop-blur-md'
          : 'border-transparent bg-paper/80 backdrop-blur-sm'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5 sm:h-20 sm:px-8 lg:px-12">
        <a
          href="#top"
          className="font-serif text-xl font-medium tracking-tight text-ink transition-opacity hover:opacity-75 sm:text-2xl"
        >
          {artistName}
        </a>

        <nav aria-label="Navigation principale" className="hidden items-center gap-8 md:flex">
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="text-[13px] font-medium tracking-wide text-muted transition-colors hover:text-ink"
            >
              {item.label}
            </a>
          ))}
          <button
            id="header-open-gallery"
            type="button"
            onClick={onOpenGallery}
            className="inline-flex cursor-pointer items-center gap-2 border border-accent bg-accent px-4 py-2 text-[12px] font-medium tracking-wide text-surface transition-colors hover:border-accent-dark hover:bg-accent-dark"
          >
            <Box className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Galerie 3D</span>
          </button>
        </nav>

        <div className="flex items-center gap-2 md:hidden">
          <button
            id="header-open-gallery-mobile"
            type="button"
            onClick={onOpenGallery}
            className="inline-flex cursor-pointer items-center gap-1.5 border border-accent bg-accent px-3 py-1.5 text-[11px] font-medium tracking-wide text-surface"
          >
            <Box className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>3D</span>
          </button>
          <button
            type="button"
            aria-label={mobileOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((v) => !v)}
            className="inline-flex h-10 w-10 cursor-pointer items-center justify-center text-ink"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="animate-fade-in border-t border-line bg-paper px-5 py-5 md:hidden">
          <nav className="flex flex-col gap-1" aria-label="Menu mobile">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="border-b border-line/60 py-3 text-base font-medium text-ink transition-colors hover:text-accent"
              >
                {item.label}
              </a>
            ))}
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenGallery();
              }}
              className="mt-4 inline-flex w-full cursor-pointer items-center justify-center gap-2 bg-accent px-4 py-3 text-sm font-medium text-surface"
            >
              <Box className="h-4 w-4" strokeWidth={1.75} />
              <span>Visiter la galerie virtuelle 3D</span>
            </button>
          </nav>
        </div>
      )}
    </header>
  );
}
