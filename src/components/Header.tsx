import { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';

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
  const [progress, setProgress] = useState(0);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 16);
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      setProgress(Math.min(1, Math.max(0, y / max)));
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  return (
    <header
      className={`sticky top-0 z-40 border-b transition-colors duration-200 ${
        scrolled ? 'border-line bg-white/95 backdrop-blur-md' : 'border-line/70 bg-white'
      }`}
    >
      {/* Subtle 1.5px reading progress hairline */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[1.5px] bg-transparent"
      >
        <div
          className="h-full bg-ink transition-[width] duration-100 ease-out"
          style={{ width: `${(progress * 100).toFixed(2)}%` }}
        />
      </div>

      <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between px-6 sm:px-10 lg:px-12">
        <a
          href="#top"
          className="font-serif text-[23px] font-normal tracking-[-0.01em] text-ink transition-opacity hover:opacity-70"
        >
          {artistName}
        </a>

        <nav aria-label="Navigation principale" className="hidden items-center gap-8 md:flex">
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="text-[15px] font-normal text-muted transition-colors hover:text-ink"
            >
              {item.label}
            </a>
          ))}
          <button
            id="header-open-gallery"
            type="button"
            onClick={onOpenGallery}
            className="cursor-pointer rounded-[3px] bg-ink px-4 py-2 text-[14px] font-medium text-white transition-colors hover:bg-[#2C2C2C]"
          >
            Galerie 3D
          </button>
        </nav>

        <div className="flex items-center gap-3 md:hidden">
          <button
            id="header-open-gallery-mobile"
            type="button"
            onClick={onOpenGallery}
            className="cursor-pointer rounded-[3px] bg-ink px-3.5 py-2 text-[13px] font-medium text-white"
          >
            Galerie 3D
          </button>
          <button
            type="button"
            aria-label={mobileOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((v) => !v)}
            className="inline-flex h-10 w-10 cursor-pointer items-center justify-center text-ink"
          >
            {mobileOpen ? (
              <X className="h-5 w-5" strokeWidth={1.6} />
            ) : (
              <Menu className="h-5 w-5" strokeWidth={1.6} />
            )}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="animate-fade-in border-t border-line bg-white px-6 py-5 md:hidden">
          <nav className="flex flex-col" aria-label="Menu mobile">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="border-b border-line py-3.5 text-[16px] font-medium text-ink transition-colors hover:text-muted"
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
              className="mt-5 w-full cursor-pointer rounded-[3px] bg-ink px-4 py-3 text-[15px] font-medium text-white"
            >
              Visiter la galerie 3D
            </button>
          </nav>
        </div>
      )}
    </header>
  );
}
