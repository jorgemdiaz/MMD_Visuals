import { Reveal } from '../Reveal';
import { useScrollProgress } from '../../lib/scroll';

/** Capítulo 02: la foto del fotógrafo gira en 3D hasta quedar de frente mientras se cuenta quién hay detrás. */
export function BehindScene({ reduced }: { reduced: boolean }) {
  const ref = useScrollProgress<HTMLElement>('view', undefined, reduced);

  return (
    <section
      id="sobre-mi"
      ref={ref}
      aria-labelledby="sobre-mi-title"
      className="behind-scene relative overflow-hidden py-28 sm:py-40"
    >
      <span aria-hidden="true" className="behind-ghost absolute top-10 left-0 whitespace-nowrap font-sf font-bold text-[34vw] leading-none tracking-[-0.06em] text-white/[0.035] select-none">
        Detrás · Detrás
      </span>

      <div className="relative max-w-6xl mx-auto px-5 sm:px-6 grid grid-cols-1 md:grid-cols-2 gap-12 lg:gap-20 items-center">
        <div className="[perspective:1400px]">
          <div className="behind-photo relative rounded-[28px] overflow-hidden ring-1 ring-white/10 shadow-[0_50px_120px_-30px_rgba(204,255,0,0.18)]">
            <img
              src="/galeria/web/sobre-mi-sm.webp"
              srcSet="/galeria/web/sobre-mi-sm.webp 900w, /galeria/web/sobre-mi.webp 1800w"
              sizes="(min-width: 768px) 50vw, 100vw"
              alt="Fotógrafo deportivo de MMD Visuals con equipo fotográfico a pie de campo"
              loading="lazy"
              decoding="async"
              className="behind-img w-full h-auto block"
            />
          </div>
        </div>

        <div>
          <Reveal>
            <p className="font-mono text-[11px] sm:text-xs uppercase tracking-[0.3em] text-primary">Capítulo 02</p>
          </Reveal>
          <Reveal delayMs={80}>
            <h2 id="sobre-mi-title" className="mt-4 font-sf font-bold text-5xl sm:text-7xl leading-[0.95] tracking-[-0.045em]">
              Detrás de
              <br />
              <span className="text-gradient">la cámara.</span>
            </h2>
          </Reveal>
          <Reveal delayMs={160}>
            <p className="mt-8 text-lg sm:text-xl text-white/70 leading-relaxed">
              Cada fin de semana cubro partidos desde la línea de banda para capturar el ritmo real del juego:
              <span className="text-white"> entradas, goles, celebraciones</span> y gestos que no se ven desde fuera.
            </p>
          </Reveal>
          <Reveal delayMs={240}>
            <p className="mt-5 text-lg sm:text-xl text-white/70 leading-relaxed">
              Trabajo con equipo profesional y entrego cada galería editada con rapidez para que jugadores y equipos
              tengan sus fotos listas cuanto antes.
            </p>
          </Reveal>
          <Reveal delayMs={320}>
            <dl className="mt-10 grid grid-cols-2 gap-4">
              <div className="glass rounded-2xl p-5">
                <dt className="text-xs text-white/50">Disciplina</dt>
                <dd className="mt-1 text-base font-semibold">Fútbol base y amateur</dd>
              </div>
              <div className="glass rounded-2xl p-5">
                <dt className="text-xs text-white/50">Zona</dt>
                <dd className="mt-1 text-base font-semibold">Valencia y alrededores</dd>
              </div>
            </dl>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
