import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import { Reveal } from '../Reveal';
import { useScrollProgress } from '../../lib/scroll';

const PLANS = [
  {
    tipo: 'equipo',
    badge: 'Prioridad máxima',
    title: 'Equipo completo',
    scope: 'Toda la plantilla',
    features: [
      'Cobertura completa del partido sin límite de jugadores',
      'Preferencia absoluta en la agenda del fin de semana',
      'Galería editada en alta calidad',
    ],
    cta: 'Reservar equipo',
    featured: true,
  },
  {
    tipo: 'grupo_reducido',
    badge: 'Mismo equipo',
    title: 'Grupo reducido',
    scope: 'Mín. 10 jugadores',
    features: [
      'Mínimo 10 jugadores del mismo equipo',
      'Seguimiento centrado en vuestros dorsales',
      'Galería editada en alta calidad',
    ],
    cta: 'Reservar grupo',
    featured: false,
  },
  {
    tipo: 'individual',
    badge: 'Según ruta',
    title: 'Individual',
    scope: 'De 1 a 9 jugadores',
    features: [
      'De 1 a 9 jugadores',
      'Sujeto a disponibilidad y ruta del finde',
      'Galería editada en alta calidad',
    ],
    cta: 'Reservar individual',
    featured: false,
  },
] as const;

/** Capítulo 03: las modalidades se levantan en 3D, una tras otra, como cartas sobre la mesa. */
export function PricingScene({ reduced }: { reduced: boolean }) {
  const gridRef = useScrollProgress<HTMLDivElement>('enter', undefined, reduced);

  return (
    <section id="modalidades" aria-labelledby="modalidades-title" className="relative py-28 sm:py-40">
      <div className="max-w-6xl mx-auto px-5 sm:px-6">
        <div className="text-center max-w-2xl mx-auto">
          <Reveal>
            <p className="font-mono text-[11px] sm:text-xs uppercase tracking-[0.3em] text-primary">
              Capítulo 03
            </p>
          </Reveal>
          <Reveal delayMs={80}>
            <h2
              id="modalidades-title"
              className="mt-4 font-sf font-bold text-5xl sm:text-7xl leading-[0.95] tracking-[-0.045em]"
            >
              Elige tu <span className="text-gradient">plano.</span>
            </h2>
          </Reveal>
          <Reveal delayMs={160}>
            <p className="mt-6 text-lg sm:text-xl text-white/60">
              Cobertura adaptada a tu equipo o a tus dorsales.
            </p>
          </Reveal>
        </div>

        <div ref={gridRef} className="mt-16 grid grid-cols-1 md:grid-cols-3 gap-5 [perspective:1600px]">
          {PLANS.map((plan, index) => (
            <div key={plan.tipo} className="price-card h-full" style={{ '--i': index } as CSSProperties}>
              <article
                className={`h-full rounded-[28px] p-7 sm:p-8 flex flex-col justify-between gap-8 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1 ${
                  plan.featured
                    ? 'bg-gradient-to-b from-[#1a2200] to-[#0b0b0b] ring-1 ring-primary/40 shadow-[0_40px_100px_-40px_rgba(204,255,0,0.35)]'
                    : 'glass'
                }`}
              >
                <div>
                  <p className={`text-xs font-semibold ${plan.featured ? 'text-primary' : 'text-white/50'}`}>
                    {plan.badge}
                  </p>
                  <h3 className="mt-2 font-sf text-2xl sm:text-3xl font-bold tracking-[-0.02em]">
                    {plan.title}
                  </h3>
                  <p className="mt-3 text-sm text-white/50">
                    {plan.scope}
                  </p>
                  <ul className="mt-6 space-y-3">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex gap-3 text-sm sm:text-base text-white/75">
                        <Check
                          className={`w-4 h-4 mt-1 shrink-0 ${plan.featured ? 'text-primary' : 'text-white/40'}`}
                          aria-hidden="true"
                        />
                        {feature}
                      </li>
                    ))}
                  </ul>
                </div>
                <Link
                  to={`/reservar?tipo=${plan.tipo}`}
                  className={`btn-pill w-full ${plan.featured ? 'btn-pill--primary' : 'btn-pill--glass'}`}
                >
                  {plan.cta}
                </Link>
              </article>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
