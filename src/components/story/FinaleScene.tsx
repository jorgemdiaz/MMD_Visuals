import { Link } from 'react-router-dom';
import { Instagram } from 'lucide-react';
import { useScrollProgress } from '../../lib/scroll';
import { photoSrc } from './gallery';

/** Epílogo: la llamada a la acción crece hacia el espectador sobre una última foto. */
export function FinaleScene({ reduced }: { reduced: boolean }) {
  const ref = useScrollProgress<HTMLElement>('view', undefined, reduced);

  return (
    <section ref={ref} aria-labelledby="final-title" className="finale-scene relative min-h-[100svh] flex items-center justify-center overflow-hidden">
      <img
        src={photoSrc('foto8')}
        alt=""
        loading="lazy"
        decoding="async"
        className="finale-photo absolute inset-0 w-full h-full object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-black via-black/60 to-black" />

      <div className="finale-copy relative text-center px-6 py-24">
        <p className="font-mono text-[11px] sm:text-xs uppercase tracking-[0.3em] text-primary">Epílogo</p>
        <h2 id="final-title" className="mt-5 font-sf font-bold text-[14vw] sm:text-[9vw] lg:text-[8.5rem] leading-[0.9] tracking-[-0.05em]">
          ¿Juegas
          <br />
          <span className="text-gradient">este finde?</span>
        </h2>
        <p className="mt-6 text-lg sm:text-xl text-white/70 max-w-md mx-auto">
          Asegura tu fotógrafo antes de que se cierre la agenda.
        </p>
        <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
          <Link to="/reservar" className="btn-pill btn-pill--primary btn-pill--lg">
            Reservar partido
          </Link>
          <a
            href="https://www.instagram.com/mmdvisuals_/"
            target="_blank"
            rel="noopener noreferrer"
            className="btn-pill btn-pill--glass btn-pill--lg"
          >
            <Instagram className="w-4 h-4" aria-hidden="true" /> @mmdvisuals_
          </a>
        </div>
      </div>
    </section>
  );
}
