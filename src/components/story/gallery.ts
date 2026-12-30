export interface GalleryPhoto {
  /** Nombre base del archivo optimizado en /galeria/web (sin extensión). */
  id: string;
  alt: string;
}

export const GALLERY_PHOTOS: GalleryPhoto[] = [
  { id: 'foto1', alt: 'Disputa de balón durante un partido de fútbol amateur' },
  { id: 'foto2', alt: 'Jugador conduciendo el balón en campo de césped' },
  { id: 'foto3', alt: 'Acción defensiva en un partido de fútbol de fin de semana' },
  { id: 'foto4', alt: 'Golpeo de balón en partido de fútbol regional' },
  { id: 'foto5', alt: 'Duelo aéreo entre dos jugadores durante el encuentro' },
  { id: 'foto6', alt: 'Carrera por la banda en partido de fútbol base' },
  { id: 'foto7', alt: 'Intervención del portero bajo los palos durante el partido' },
  { id: 'foto8', alt: 'Celebración sobre el terreno de juego tras una jugada' },
  { id: 'foto9', alt: 'Control de balón en el centro del campo' },
  { id: 'foto10', alt: 'Remate a portería en encuentro de fútbol en Valencia' },
  { id: 'foto11', alt: 'Momento previo al saque durante el partido' },
  { id: 'foto12', alt: 'Jugada ofensiva en el área rival' },
];

export const photoSrc = (id: string, size: 'sm' | 'lg' = 'lg') =>
  `/galeria/web/${id}${size === 'sm' ? '-sm' : ''}.webp`;

export const photoSrcSet = (id: string) =>
  `${photoSrc(id, 'sm')} 900w, ${photoSrc(id, 'lg')} 1800w`;
