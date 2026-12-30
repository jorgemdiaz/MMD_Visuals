import { useEffect, useRef, useState } from 'react';

export const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (!window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  return reduced;
}

/**
 * Modos de progreso de scroll (0 → 1):
 * - pin:   0 cuando la sección toca el borde superior, 1 cuando su final toca el inferior (secciones "sticky").
 * - view:  0 cuando el elemento asoma por abajo, 1 cuando sale por arriba.
 * - enter: 0 cuando asoma por abajo, 1 cuando su borde superior llega al 35% de la pantalla.
 */
export type ScrollMode = 'pin' | 'view' | 'enter';

/**
 * Escribe el progreso en la variable CSS `--p` del elemento (sin re-render de React)
 * y, opcionalmente, avisa a un callback para lógica más compleja.
 */
export function useScrollProgress<T extends HTMLElement>(
  mode: ScrollMode,
  onProgress?: (progress: number) => void,
  disabled = false
) {
  const ref = useRef<T>(null);
  const callbackRef = useRef(onProgress);
  callbackRef.current = onProgress;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (disabled) {
      const fixed = mode === 'pin' ? 0 : 1;
      el.style.setProperty('--p', String(fixed));
      callbackRef.current?.(fixed);
      return;
    }

    let raf = 0;
    let current = -1;
    let target = 0;

    const measure = () => {
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight;
      let progress: number;

      if (mode === 'pin') {
        const scrollable = rect.height - vh;
        progress = scrollable > 0 ? -rect.top / scrollable : 0;
      } else if (mode === 'view') {
        progress = (vh - rect.top) / (vh + rect.height);
      } else {
        progress = (vh - rect.top) / (vh * 0.65);
      }
      return clamp(progress);
    };

    const write = (value: number) => {
      el.style.setProperty('--p', value.toFixed(4));
      callbackRef.current?.(value);
    };

    // Suavizado tipo "scrub" de Apple: el valor sigue al scroll desde su posición
    // actual (interrumpible en cualquier momento), sin saltos ni latencia perceptible.
    const tick = () => {
      raf = 0;
      target = measure();
      if (current < 0) current = target;
      const delta = target - current;
      current = Math.abs(delta) < 0.0008 ? target : current + delta * 0.2;
      write(current);
      if (current !== target) raf = window.requestAnimationFrame(tick);
    };

    const schedule = () => {
      if (!raf) raf = window.requestAnimationFrame(tick);
    };

    tick();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });

    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [mode, disabled]);

  return ref;
}

/** Devuelve el id del capítulo que ocupa la zona de lectura (40% superior de la pantalla). */
export function useActiveChapter(ids: string[]): string {
  const [active, setActive] = useState<string>(ids[0] ?? '');
  const key = ids.join('|');

  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const line = window.innerHeight * 0.4;
      let current = ids[0] ?? '';
      for (const id of ids) {
        const node = document.getElementById(id);
        if (node && node.getBoundingClientRect().top <= line) current = id;
      }
      setActive((prev) => (prev === current ? prev : current));
    };
    const schedule = () => {
      if (!raf) raf = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return active;
}
