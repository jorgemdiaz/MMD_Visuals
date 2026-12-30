export type TipoSesion = 'equipo' | 'grupo_reducido' | 'individual';

export type MetodoPago = 'bizum' | 'efectivo' | 'transferencia';

export type EstadoSolicitud =
  | 'pendiente'
  | 'confirmado'
  | 'editando'
  | 'entregado'
  | 'rechazado';

export type Deporte = 'Fútbol' | 'Baloncesto' | 'Fútbol Sala' | 'Otro';

export interface Solicitud {
  id: string;
  created_at: string;
  tipo_sesion: TipoSesion;
  cantidad_jugadores: number;
  precio_estimado: number;
  pagado: boolean;
  metodo_pago: MetodoPago | null;
  fecha_pago: string | null;
  deporte: string;
  fecha_partido: string;
  hora_partido: string;
  campo: string;
  localidad: string;
  equipo: string;
  rival: string | null;
  categoria: string | null;
  dorsales: string | null;
  color_equipacion: string | null;
  nombre_contacto: string;
  instagram: string;
  whatsapp: string;
  notas_cliente: string | null;
  estado: EstadoSolicitud;
  notas_fotografo: string | null;
  google_event_id: string | null;
  fotografo_asignado: string | null;
  fotografo_id: string | null;
}

export interface SolicitudInsert {
  tipo_sesion: TipoSesion;
  cantidad_jugadores: number;
  precio_estimado: number;
  deporte: string;
  fecha_partido: string;
  hora_partido: string;
  campo: string;
  localidad: string;
  equipo: string;
  rival: string | null;
  categoria: string | null;
  dorsales: string | null;
  color_equipacion: string | null;
  nombre_contacto: string;
  instagram: string;
  whatsapp: string;
  notas_cliente?: string | null;
  estado: 'pendiente';
}

export interface ConfiguracionPrecio {
  id: number;
  clave: TipoSesion;
  nombre_visible: string;
  precio: number;
}

export interface PreciosMapa {
  equipo: number;
  grupo_reducido: number;
  individual: number;
}

export type TipoSolicitudVinculada = 'individual_rival';

export type EquipoObjetivo = 'rival' | 'local';

export type EstadoRevisionIndividual = 'pendiente' | 'confirmado' | 'rechazado';

/** Proyección pública no sensible de partidos confirmados del próximo fin de semana. */
export interface PartidoPublicoFinde {
  partido_id: string;
  deporte: string;
  fecha_partido: string;
  hora_partido: string;
  categoria: string | null;
  campo: string;
  localidad: string;
  equipo: string;
  rival: string | null;
}

/** Reserva anticipada individual / jugador rival vinculada a un partido confirmado. */
export interface SolicitudIndividualPartido {
  id: string;
  created_at: string;
  partido_id: string;
  tipo_solicitud: TipoSolicitudVinculada;
  equipo_objetivo: EquipoObjetivo;
  dorsal: string;
  nombre_o_apodo: string;
  posicion_o_banda: string | null;
  contacto_tutor_o_jugador: string;
  estado_revision: EstadoRevisionIndividual;
  precio_interno: number | null;
  pagado: boolean;
  metodo_pago: MetodoPago | null;
  fecha_pago: string | null;
  notas_internas: string | null;
}

/** Payload público de inserción (sin precio_interno ni estado manipulable desde el cliente). */
export interface SolicitudIndividualPartidoInsert {
  partido_id: string;
  tipo_solicitud: TipoSolicitudVinculada;
  equipo_objetivo: EquipoObjetivo;
  dorsal: string;
  nombre_o_apodo: string;
  posicion_o_banda: string | null;
  contacto_tutor_o_jugador: string;
  estado_revision: 'pendiente';
  pagado: false;
}
