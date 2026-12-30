export interface Chapter {
  id: string;
  label: string;
}

export const CHAPTERS: Chapter[] = [
  { id: 'inicio', label: 'Inicio' },
  { id: 'galeria', label: 'El partido' },
  { id: 'sobre-mi', label: 'Detrás de la cámara' },
  { id: 'modalidades', label: 'Modalidades' },
  { id: 'como-funciona', label: 'Cómo funciona' },
];

/** Índice lateral de capítulos (escritorio): dónde estoy y a dónde puedo saltar. */
export function ChapterNav({ active }: { active: string }) {
  return (
    <nav aria-label="Capítulos" className="hidden lg:block fixed right-6 top-1/2 -translate-y-1/2 z-40">
      <ol className="flex flex-col items-end gap-3">
        {CHAPTERS.map((chapter, index) => {
          const isActive = chapter.id === active;
          return (
            <li key={chapter.id}>
              <a
                href={`#${chapter.id}`}
                aria-current={isActive ? 'step' : undefined}
                className="group flex items-center gap-3 py-1 focus:outline-none"
              >
                <span
                  className={`text-xs transition-all duration-300 ${
                    isActive
                      ? 'opacity-100 text-white translate-x-0'
                      : 'opacity-0 translate-x-2 text-white/60 group-hover:opacity-100 group-hover:translate-x-0 group-focus-visible:opacity-100'
                  }`}
                >
                  <span className="font-mono text-primary mr-2">{String(index).padStart(2, '0')}</span>
                  {chapter.label}
                </span>
                <span
                  className={`block rounded-full transition-all duration-300 ${
                    isActive ? 'w-2 h-6 bg-primary' : 'w-2 h-2 bg-white/30 group-hover:bg-white/70'
                  }`}
                />
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
