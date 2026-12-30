import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';
import { useScrollProgress } from '../../lib/scroll';
import { photoSrc, photoSrcSet } from './gallery';

/**
 * Prólogo: la foto arranca enmarcada como un fotograma y se abre a pantalla completa
 * mientras el título se aleja hacia la cámara. Después aparece la frase que abre la historia.
 */
export function HeroScene({ reduced }: { reduced: boolean }) {
  const onProgress = useCallback((p: number) => {
    const node = ref.current;
    if (node) node.dataset.phase = p > 0.3 ? 'story' : 'intro';
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const ref = useScrollProgress<HTMLElement>('pin', onProgress, reduced);

  return (
    <section
      id="inicio"
      ref={ref}
      aria-label="Inicio"
      className="hero-scene relative"
      style={{ height: reduced ? '100svh' : '240svh' }}
    >
      <div className="sticky top-0 h-[100svh] overflow-hidden [perspective:1200px]">
        <div className="hero-frame absolute inset-0 overflow-hidden">
          <img
            src={photoSrc('hero-camara')}
            srcSet={photoSrcSet('hero-camara')}
            sizes="100vw"
            alt=""
            loading="eager"
            decoding="async"
            className="hero-photo absolute inset-0 h-full w-full object-cover object-[50%_55%] md:object-[50%_58%]"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-black/25 to-black/90" />
        </div>

        {/* Bandas de cine que entran al abrir el plano */}
        <div aria-hidden="true" className="hero-bar absolute inset-x-0 top-0 bg-black" />
        <div aria-hidden="true" className="hero-bar hero-bar--bottom absolute inset-x-0 bottom-0 bg-black" />

        <div className="hero-title absolute inset-0 flex flex-col items-center justify-center text-center px-6 pt-16">
          <p className="font-mono text-[11px] sm:text-xs uppercase tracking-[0.3em] text-primary">
            Valencia · Viernes a domingo
          </p>
          <h1 className="mt-5 font-sf font-bold text-[13vw] sm:text-[10vw] lg:text-[9rem] leading-[0.9] tracking-[-0.045em] text-white">
            Fotografía
            <br />
            <span className="text-gradient">deportiva.</span>
          </h1>
          <p className="mt-6 max-w-md text-balance text-base sm:text-xl text-white/75 leading-relaxed">
            Cobertura de partidos de fútbol. Entrega rápida en alta calidad.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link to="/reservar" className="btn-pill btn-pill--primary">
              Reservar partido
            </Link>
            <a href="#galeria" className="btn-pill btn-pill--glass">
              Ver la historia
            </a>
          </div>
        </div>

        <div className="hero-second absolute inset-0 flex items-center justify-center px-6 text-center pointer-events-none">
          <p className="font-sf font-bold text-[11vw] sm:text-[8vw] lg:text-[7.5rem] leading-[0.95] tracking-[-0.04em] text-white">
            Cada partido
            <br />
            <span className="text-white/55">cuenta una historia.</span>
          </p>
        </div>

        {!reduced && (
          <div className="hero-cue absolute bottom-8 inset-x-0 flex flex-col items-center gap-2 text-white/60 pointer-events-none">
            <span className="font-mono text-[10px] uppercase tracking-[0.3em]">Desliza</span>
            <ChevronDown className="w-4 h-4 animate-cue" aria-hidden="true" />
          </div>
        )}
      </div>
    </section>
  );
}
