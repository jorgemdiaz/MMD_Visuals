import type { CSSProperties } from 'react';
import { CalendarCheck, Images, Send } from 'lucide-react';
import { useScrollProgress } from '../../lib/scroll';

const STEPS = [
  { n: '01', title: 'Pides fecha.', text: 'Indicas día, hora, campo y modalidad del partido en menos de un minuto.', Icon: Send },
  { n: '02', title: 'Confirmamos.', text: 'Revisamos la ruta del fin de semana y te confirmamos la cobertura por mensaje.', Icon: CalendarCheck },
  { n: '03', title: 'Recibes las fotos.', text: 'Descargas tu galería editada en alta calidad, lista para publicar.', Icon: Images },
];

/** Capítulo 04: el scroll vertical se convierte en un travelling lateral por los tres pasos. */
export function StepsScene({ reduced }: { reduced: boolean }) {
  const ref = useScrollProgress<HTMLElement>('pin', undefined, reduced);

  if (reduced) {
    return (
      <section id="como-funciona" aria-labelledby="como-title" className="max-w-6xl mx-auto px-5 sm:px-6 py-24">
        <p className="font-mono text-xs uppercase tracking-[0.3em] text-primary">Capítulo 04</p>
        <h2 id="como-title" className="mt-4 mb-10 font-sf font-bold text-5xl sm:text-7xl tracking-[-0.045em]">Así de fácil.</h2>
        <ol className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {STEPS.map(({ n, title, text }) => (
            <li key={n} className="glass rounded-[28px] p-7">
              <p className="font-mono text-sm text-primary">{n}</p>
              <h3 className="mt-3 font-sf text-2xl font-bold">{title}</h3>
              <p className="mt-2 text-white/65">{text}</p>
            </li>
          ))}
        </ol>
      </section>
    );
  }

  return (
    <section
      id="como-funciona"
      ref={ref}
      aria-labelledby="como-title"
      className="steps-scene relative"
      style={{ height: `${STEPS.length * 100 + 40}svh`, '--steps': STEPS.length } as CSSProperties}
    >
      <div className="sticky top-0 h-[100svh] overflow-hidden flex flex-col">
        <div className="pt-24 sm:pt-28 px-5 sm:px-8 max-w-6xl mx-auto w-full flex items-end justify-between gap-6">
          <div>
            <p className="font-mono text-[11px] sm:text-xs uppercase tracking-[0.3em] text-primary">Capítulo 04</p>
            <h2 id="como-title" className="mt-3 font-sf font-bold text-4xl sm:text-6xl tracking-[-0.045em]">Así de fácil.</h2>
          </div>
          <div className="hidden sm:block w-48 h-[2px] bg-white/15 rounded-full overflow-hidden mb-3">
            <div className="steps-progress h-full bg-primary origin-left" />
          </div>
        </div>

        <div className="relative flex-1 [perspective:1400px]">
          <ol className="steps-track absolute inset-y-0 left-0 flex" style={{ width: `${STEPS.length * 100}vw` }}>
            {STEPS.map(({ n, title, text, Icon }, j) => (
              <li
                key={n}
                className="steps-panel w-screen h-full flex items-center justify-center px-6"
                style={{ '--j': j } as CSSProperties}
              >
                <div className="relative w-full max-w-3xl glass rounded-[32px] p-8 sm:p-14 overflow-hidden">
                  <span aria-hidden="true" className="absolute -right-4 -bottom-10 font-sf font-bold text-[10rem] sm:text-[16rem] leading-none tracking-[-0.06em] text-white/[0.05]">
                    {n}
                  </span>
                  <span className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-primary text-on-primary">
                    <Icon className="w-6 h-6" aria-hidden="true" />
                  </span>
                  <p className="mt-8 font-mono text-sm text-primary">Paso {n}</p>
                  <h3 className="mt-2 font-sf text-4xl sm:text-6xl font-bold tracking-[-0.04em]">{title}</h3>
                  <p className="mt-4 max-w-lg text-lg sm:text-xl text-white/65 leading-relaxed">{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
