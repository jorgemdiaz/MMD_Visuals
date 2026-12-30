import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { ScrollProgressBar } from '../components/Reveal';
import { usePrefersReducedMotion, useActiveChapter } from '../lib/scroll';
import { GALLERY_PHOTOS, photoSrc } from '../components/story/gallery';
import { HeroScene } from '../components/story/HeroScene';
import { GalleryTunnel } from '../components/story/GalleryTunnel';
import { BehindScene } from '../components/story/BehindScene';
import { PricingScene } from '../components/story/PricingScene';
import { StepsScene } from '../components/story/StepsScene';
import { FinaleScene } from '../components/story/FinaleScene';
import { CHAPTERS, ChapterNav } from '../components/story/ChapterNav';

const CHAPTER_IDS = CHAPTERS.map((chapter) => chapter.id);

export function LandingPage() {
  const reduced = usePrefersReducedMotion();
  const activeChapter = useActiveChapter(CHAPTER_IDS);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [lightboxVisible, setLightboxVisible] = useState<boolean>(false);

  const openLightbox = useCallback((index: number) => {
    setActiveIndex(index);
    window.requestAnimationFrame(() => setLightboxVisible(true));
  }, []);

  const closeLightbox = useCallback(() => {
    setLightboxVisible(false);
    window.setTimeout(() => setActiveIndex(null), 220);
  }, []);

  const step = useCallback((direction: 1 | -1) => {
    setActiveIndex((prev) =>
      prev === null ? null : (prev + direction + GALLERY_PHOTOS.length) % GALLERY_PHOTOS.length
    );
  }, []);

  useEffect(() => {
    if (activeIndex === null) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeLightbox();
      else if (event.key === 'ArrowRight') step(1);
      else if (event.key === 'ArrowLeft') step(-1);
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [activeIndex, closeLightbox, step]);

  // Gesto de deslizar en el visor (móvil)
  const [touchStartX, setTouchStartX] = useState<number | null>(null);

  const activePhoto = activeIndex !== null ? GALLERY_PHOTOS[activeIndex] : null;
  const activeLabel = CHAPTERS.find((chapter) => chapter.id === activeChapter)?.label ?? '';
  const activeNumber = Math.max(0, CHAPTER_IDS.indexOf(activeChapter));

  return (
    <div className="story min-h-screen bg-black text-on-surface flex flex-col font-sf">
      {/* Cabecera flotante de cristal (estilo Apple): el contenido pasa por debajo */}
      <header className="fixed top-3 inset-x-3 sm:inset-x-6 z-50">
        <div className="glass-nav max-w-6xl mx-auto h-14 pl-2 pr-2 sm:pl-3 rounded-full flex items-center justify-between gap-3">
          <Link
            to="/"
            className="inline-flex items-center gap-3 shrink-0 rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            aria-label="MMD Visuals inicio"
          >
            <span className="h-10 w-10 overflow-hidden flex items-center justify-center shrink-0">
              <img src="/logo.png" alt="MMD Visuals" className="h-full w-full object-contain scale-[1.45] block select-none" />
            </span>
            <span className="hidden sm:inline-block text-sm font-semibold tracking-[-0.01em] text-white whitespace-nowrap">
              MMD Visuals
            </span>
          </Link>

          {/* Móvil: dónde estoy en la historia */}
          <span className="md:hidden min-w-0 truncate text-xs text-white/60" aria-hidden="true">
            <span className="font-mono text-primary mr-1.5">{String(activeNumber).padStart(2, '0')}</span>
            {activeLabel}
          </span>

          <nav aria-label="Navegación principal" className="flex items-center gap-1">
            <div className="hidden md:flex items-center">
              {CHAPTERS.slice(1).map((chapter) => (
                <a
                  key={chapter.id}
                  href={`#${chapter.id}`}
                  aria-current={activeChapter === chapter.id ? 'location' : undefined}
                  className={`px-3 py-2 rounded-full text-sm transition-colors whitespace-nowrap ${
                    activeChapter === chapter.id ? 'text-white bg-white/10' : 'text-white/65 hover:text-white'
                  }`}
                >
                  {chapter.label}
                </a>
              ))}
            </div>
            <Link to="/reservar" className="btn-pill btn-pill--primary btn-pill--sm shrink-0">
              Reservar
            </Link>
          </nav>
        </div>
      </header>

      <ScrollProgressBar />
      <ChapterNav active={activeChapter} />

      <main className="flex-1 overflow-x-clip">
        <HeroScene reduced={reduced} />
        <GalleryTunnel reduced={reduced} onOpen={openLightbox} />
        <BehindScene reduced={reduced} />
        <PricingScene reduced={reduced} />
        <StepsScene reduced={reduced} />
        <FinaleScene reduced={reduced} />
      </main>

      <footer className="border-t border-white/10 bg-black">
        <div className="max-w-6xl mx-auto px-5 sm:px-6 py-6 flex items-center justify-between gap-4 text-xs sm:text-sm">
          <a
            href="https://www.instagram.com/mmdvisuals_/"
            target="_blank"
            rel="noopener noreferrer"
            className="text-white/60 hover:text-primary transition-colors"
          >
            @mmdvisuals_
          </a>
          <Link to="/login" className="text-white/40 hover:text-white transition-colors">
            Acceso fotógrafos
          </Link>
        </div>
      </footer>

      {/* Visor a pantalla completa: se materializa (desenfoque + escala) */}
      {activePhoto && activeIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Vista ampliada de fotografía"
          className={`lightbox fixed inset-0 z-[70] flex items-center justify-center p-4 ${lightboxVisible ? 'is-open' : ''}`}
          onClick={(event) => {
            if (event.target === event.currentTarget) closeLightbox();
          }}
          onTouchStart={(event) => setTouchStartX(event.touches[0].clientX)}
          onTouchEnd={(event) => {
            if (touchStartX === null) return;
            const dx = event.changedTouches[0].clientX - touchStartX;
            if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1);
            setTouchStartX(null);
          }}
        >
          <div className="fixed top-4 right-4 z-10 flex items-center gap-2">
            <span className="glass rounded-full font-mono text-xs text-white/70 px-3 py-2 tabular-nums">
              {String(activeIndex + 1).padStart(2, '0')} / {String(GALLERY_PHOTOS.length).padStart(2, '0')}
            </span>
            <button
              type="button"
              onClick={closeLightbox}
              aria-label="Cerrar vista ampliada"
              autoFocus
              className="glass rounded-full w-10 h-10 inline-flex items-center justify-center text-white hover:text-primary active:scale-95 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => step(-1)}
            aria-label="Fotografía anterior"
            className="fixed left-3 sm:left-6 top-1/2 -translate-y-1/2 z-10 glass rounded-full w-11 h-11 inline-flex items-center justify-center text-white hover:text-primary active:scale-95 transition"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <img
            key={activePhoto.id}
            src={photoSrc(activePhoto.id)}
            alt={activePhoto.alt}
            className="lightbox-photo max-h-[88vh] max-w-[90vw] w-auto h-auto object-contain rounded-[18px]"
          />

          <button
            type="button"
            onClick={() => step(1)}
            aria-label="Fotografía siguiente"
            className="fixed right-3 sm:right-6 top-1/2 -translate-y-1/2 z-10 glass rounded-full w-11 h-11 inline-flex items-center justify-center text-white hover:text-primary active:scale-95 transition"
          >
            <ChevronRight className="w-5 h-5" />
          </button>

          <p className="fixed bottom-5 inset-x-0 text-center text-sm text-white/60 px-6">{activePhoto.alt}</p>
        </div>
      )}
    </div>
  );
}
