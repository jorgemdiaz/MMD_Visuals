import { useCallback, useMemo, useRef, useState } from 'react';
import { ArrowDown, Expand } from 'lucide-react';
import { clamp, useScrollProgress } from '../../lib/scroll';
import { GALLERY_PHOTOS, photoSrc } from './gallery';

const DEPTH = 1100; // distancia en px entre fotografías dentro del túnel
const START = 700; // la primera foto arranca ligeramente por delante de la cámara

// Composición: cada foto ocupa una posición distinta en el plano para que el vuelo
// se sienta como avanzar por la banda, no como un carrusel.
const LAYOUT = [
  { x: -1, y: -0.04, r: -3 },
  { x: 1, y: 0.05, r: 2.5 },
  { x: -0.55, y: 0.08, r: -1.5 },
  { x: 0.75, y: -0.07, r: 3 },
  { x: -0.9, y: 0.03, r: -2.5 },
  { x: 0.45, y: -0.05, r: 1.5 },
];

interface GalleryTunnelProps {
  reduced: boolean;
  onOpen: (index: number) => void;
}

export function GalleryTunnel({ reduced, onOpen }: GalleryTunnelProps) {
  if (reduced) return <GalleryGrid onOpen={onOpen} />;
  return <Tunnel onOpen={onOpen} />;
}

function Tunnel({ onOpen }: { onOpen: (index: number) => void }) {
  const total = GALLERY_PHOTOS.length;
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [current, setCurrent] = useState(0);
  const layout = useMemo(() => GALLERY_PHOTOS.map((_, i) => LAYOUT[i % LAYOUT.length]), []);

  const onProgress = useCallback(
    (p: number) => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const spreadX = vw < 640 ? vw * 0.16 : Math.min(vw * 0.24, 380);
      const camera = p * ((total - 1) * DEPTH + START);

      itemRefs.current.forEach((node, i) => {
        if (!node) return;
        const z = camera - i * DEPTH - START;
        const fadeIn = clamp((z + DEPTH * 4) / (DEPTH * 1.6));
        const fadeOut = clamp((650 - z) / 450);
        const opacity = fadeIn * fadeOut;
        const { x, y, r } = layout[i];
        const settle = clamp(1 - Math.abs(z) / DEPTH); // se endereza al llegar al primer plano
        node.style.transform = `translate3d(calc(-50% + ${x * spreadX}px), calc(-50% + ${y * vh}px), ${z}px) rotateZ(${r * (1 - settle)}deg) rotateY(${x * -10 * (1 - settle)}deg)`;
        node.style.opacity = opacity.toFixed(3);
        node.style.visibility = opacity < 0.01 ? 'hidden' : 'visible';
        node.style.pointerEvents = opacity > 0.6 && z < 350 ? 'auto' : 'none';
        node.style.filter = z < -DEPTH * 1.5 ? `blur(${Math.min(6, (-z - DEPTH * 1.5) / 500).toFixed(1)}px)` : 'none';
      });

      const focus = Math.round(clamp((camera - START) / DEPTH + 0.35, 0, total - 1));
      setCurrent((prev) => (prev === focus ? prev : Math.min(total - 1, focus)));
    },
    [layout, total]
  );

  const ref = useScrollProgress<HTMLElement>('pin', onProgress);

  return (
    <section
      id="galeria"
      ref={ref}
      aria-label="Capítulo 1: El partido. Galería de fotografías"
      className="tunnel-scene relative bg-black"
      style={{ height: `${total * 55 + 100}svh` }}
    >
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        {/* Césped en perspectiva: refuerza la sensación de avanzar */}
        <div aria-hidden="true" className="tunnel-floor absolute inset-x-[-50%] bottom-[-10%] h-[70%]" />
        <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_30%,#000_80%)]" />

        <div className="absolute inset-0 [perspective:1000px] [perspective-origin:50%_45%]">
          <div className="absolute inset-0 [transform-style:preserve-3d]">
            {GALLERY_PHOTOS.map((photo, index) => (
              <button
                key={photo.id}
                ref={(node) => {
                  itemRefs.current[index] = node;
                }}
                type="button"
                onClick={() => onOpen(index)}
                aria-label={`Ampliar fotografía ${index + 1} de ${total}: ${photo.alt}`}
                className="tunnel-item group absolute left-1/2 top-1/2 h-[min(58svh,115vw)] rounded-[22px] overflow-hidden bg-surface-card shadow-[0_40px_120px_-20px_rgba(0,0,0,0.9)] ring-1 ring-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary will-change-transform"
                style={{ opacity: 0 }}
              >
                <img
                  src={photoSrc(photo.id, 'sm')}
                  alt=""
                  decoding="async"
                  loading="eager"
                  className="h-full w-auto max-w-none block"
                />
                <span className="absolute right-3 top-3 inline-flex items-center justify-center w-9 h-9 rounded-full glass opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity">
                  <Expand className="w-4 h-4" aria-hidden="true" />
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Título del capítulo: se desvanece al empezar el vuelo */}
        <div className="tunnel-title absolute inset-x-0 top-[18svh] text-center px-6 pointer-events-none">
          <p className="font-mono text-[11px] sm:text-xs uppercase tracking-[0.3em] text-primary">Capítulo 01</p>
          <h2 className="mt-3 font-sf font-bold text-6xl sm:text-8xl tracking-[-0.045em] text-white">El partido.</h2>
        </div>

        {/* HUD inferior: contexto, contador y salida rápida */}
        <div className="absolute inset-x-0 bottom-0 px-4 sm:px-8 pb-6 sm:pb-8 pt-16 bg-gradient-to-t from-black via-black/70 to-transparent">
          <div className="max-w-6xl mx-auto flex items-end justify-between gap-4">
            <div className="min-w-0">
              <p className="font-mono text-xs text-primary tabular-nums" aria-live="polite">
                {String(current + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
              </p>
              <p className="mt-1 text-sm sm:text-base text-white/80 truncate max-w-[60vw] sm:max-w-md">
                {GALLERY_PHOTOS[current].alt}
              </p>
              <div className="mt-3 h-[2px] w-40 sm:w-56 bg-white/15 rounded-full overflow-hidden">
                <div className="tunnel-progress h-full bg-primary origin-left" />
              </div>
            </div>
            <div className="flex flex-col items-end gap-2 shrink-0">
              <span className="hidden sm:block text-xs text-white/50">Toca una foto para ampliarla</span>
              <a href="#sobre-mi" className="btn-pill btn-pill--glass btn-pill--sm">
                Saltar galería <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Alternativa sin movimiento (prefers-reduced-motion): cuadrícula clásica. */
function GalleryGrid({ onOpen }: { onOpen: (index: number) => void }) {
  return (
    <section id="galeria" aria-label="Capítulo 1: El partido" className="max-w-6xl mx-auto px-4 sm:px-6 py-20">
      <p className="font-mono text-xs uppercase tracking-[0.3em] text-primary">Capítulo 01</p>
      <h2 className="mt-3 mb-10 font-sf font-bold text-5xl sm:text-7xl tracking-[-0.045em]">El partido.</h2>
      <div className="columns-1 sm:columns-2 lg:columns-3 gap-4">
        {GALLERY_PHOTOS.map((photo, index) => (
          <button
            key={photo.id}
            type="button"
            onClick={() => onOpen(index)}
            aria-label={`Ampliar fotografía: ${photo.alt}`}
            className="mb-4 block w-full break-inside-avoid rounded-[22px] overflow-hidden ring-1 ring-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <img src={photoSrc(photo.id, 'sm')} alt={photo.alt} loading="lazy" decoding="async" className="w-full h-auto block" />
          </button>
        ))}
      </div>
    </section>
  );
}
