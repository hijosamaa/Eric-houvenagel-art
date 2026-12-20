import { useEffect, useState } from 'react';
import { ArrowUpRight, Menu, X } from 'lucide-react';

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
      setScrolled(y > 24);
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
      className={`sticky top-0 z-40 border-b transition-colors duration-300 ${
        scrolled
          ? 'border-line/90 bg-paper/92 backdrop-blur-md'
          : 'border-transparent bg-paper/88 backdrop-blur-sm'
      }`}
    >
      {/* Ultra-fine 1.5px reading progress hairline */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[1.5px] bg-transparent"
      >
        <div
          className="h-full bg-accent transition-[width] duration-100 ease-out"
          style={{ width: `${(progress * 100).toFixed(2)}%` }}
        />
      </div>

      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-6 sm:h-[72px] sm:px-10 lg:px-14">
        <a
          href="#top"
          className="font-serif text-[22px] font-normal tracking-[-0.01em] text-ink transition-opacity hover:opacity-65 sm:text-2xl"
        >
          {artistName}
        </a>

        <nav aria-label="Navigation principale" className="hidden items-center gap-9 md:flex">
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="text-[13px] font-normal tracking-[0.02em] text-muted transition-colors hover:text-ink"
            >
              {item.label}
            </a>
          ))}
          <button
            id="header-open-gallery"
            type="button"
            onClick={onOpenGallery}
            className="group inline-flex cursor-pointer items-center gap-1 border-b border-ink pb-0.5 text-[13px] font-medium tracking-[0.02em] text-ink transition-colors hover:border-accent hover:text-accent"
          >
            <span>Galerie 3D</span>
            <ArrowUpRight
              className="h-3.5 w-3.5 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
              strokeWidth={1.6}
            />
          </button>
        </nav>

        <div className="flex items-center gap-4 md:hidden">
          <button
            id="header-open-gallery-mobile"
            type="button"
            onClick={onOpenGallery}
            className="inline-flex cursor-pointer items-center gap-1 border-b border-ink pb-0.5 text-[12px] font-medium text-ink"
          >
            <span>Galerie 3D</span>
            <ArrowUpRight className="h-3 w-3" strokeWidth={1.6} />
          </button>
          <button
            type="button"
            aria-label={mobileOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((v) => !v)}
            className="inline-flex h-10 w-10 cursor-pointer items-center justify-center text-ink"
          >
            {mobileOpen ? <X className="h-5 w-5" strokeWidth={1.5} /> : <Menu className="h-5 w-5" strokeWidth={1.5} />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="animate-fade-in border-t border-line bg-paper px-6 py-6 md:hidden">
          <nav className="flex flex-col" aria-label="Menu mobile">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="border-b border-line/70 py-3.5 font-serif text-2xl font-normal text-ink transition-colors hover:text-accent"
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
              className="mt-5 inline-flex w-fit cursor-pointer items-center gap-1.5 border-b border-accent pb-1 text-sm font-medium text-accent"
            >
              <span>Visiter la galerie virtuelle 3D</span>
              <ArrowUpRight className="h-4 w-4" strokeWidth={1.6} />
            </button>
          </nav>
        </div>
      )}
    </header>
  );
}
