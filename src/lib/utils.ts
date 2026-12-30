import type {
  Solicitud,
  SolicitudIndividualPartido,
  TipoSesion,
} from '../types/database';

const DIAS_CORTO = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const MESES_CORTO = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
];

/**
 * Limpia y garantiza que el usuario de Instagram comience siempre por '@'.
 */
export function normalizeInstagram(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/^https?:\/\/(www\.)?instagram\.com\//i, '')
    .replace(/\/+$/, '')
    .replace(/^@+/, '')
    .replace(/\s+/g, '');

  return cleaned ? `@${cleaned}` : '';
}

/**
 * Limpia un número de teléfono para enlaces wa.me (añade prefijo 34 si tiene 9 dígitos).
 */
export function cleanPhoneForWhatsApp(rawPhone: string): string {
  let digits = rawPhone.replace(/\D/g, '');
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }
  if (digits.length === 9) {
    digits = `34${digits}`;
  }
  return digits;
}

/**
 * Recorta segundos en horas TIME de Postgres (ej. "17:30:00" -> "17:30").
 */
export function formatHora(hora: string): string {
  if (!hora) return '';
  return hora.slice(0, 5);
}

/**
 * Formatea fecha y hora estilo Stitch: "Sáb 19 Dic · 17:30".
 */
export function formatFechaHoraPartido(fechaStr: string, horaStr?: string): string {
  if (!fechaStr) return '';
  const [y, m, d] = fechaStr.split('-').map(Number);
  if (!y || !m || !d) return fechaStr;

  const date = new Date(y, m - 1, d);
  const diaSemana = DIAS_CORTO[date.getDay()];
  const diaNum = String(d).padStart(2, '0');
  const mes = MESES_CORTO[m - 1];
  const base = `${diaSemana} ${diaNum} ${mes}`;

  return horaStr ? `${base} · ${formatHora(horaStr)}` : base;
}

/**
 * Formatea fecha resumida estilo confirmación: "19 dic 2026".
 */
export function formatFechaResumen(fechaStr: string): string {
  if (!fechaStr) return '';
  const [y, m, d] = fechaStr.split('-').map(Number);
  if (!y || !m || !d) return fechaStr;
  return `${d} ${MESES_CORTO[m - 1].toLowerCase()} ${y}`;
}

/**
 * Formatea importe en euros sin decimales innecesarios (ej. 70.00 -> "70").
 */
export function formatEuros(amount: number | string): string {
  const num = Number(amount) || 0;
  return Number.isInteger(num) ? `${num}` : num.toFixed(2);
}

/**
 * Construye URL de búsqueda en Google Maps para campo + localidad.
 */
export function buildMapsUrl(campo: string, localidad: string): string {
  const query = `${campo} ${localidad}`.trim();
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

/**
 * Describe la modalidad y su precio para incluirla en el mensaje de WhatsApp de confirmación.
 */
export function formatModalityPriceDetail(
  tipo: TipoSesion,
  cantidadJugadores: number,
  precio: number
): string {
  const importe = formatEuros(precio);

  if (tipo === 'equipo') {
    return `Equipo Completo (${importe}€)`;
  }

  if (tipo === 'grupo_reducido') {
    const unit = cantidadJugadores > 0 ? precio / cantidadJugadores : 6;
    const unitText =
      Math.abs(unit - Math.round(unit)) < 0.01 ? `, ${Math.round(unit)}€/jugador` : '';
    return `Grupo Reducido (${cantidadJugadores} jug.${unitText} · mín. 10 jug. — total ${importe}€)`;
  }

  if (cantidadJugadores <= 1) {
    return `Individual (1 jugador — ${importe}€)`;
  }

  const unit = precio / cantidadJugadores;
  const unitText =
    Math.abs(unit - Math.round(unit)) < 0.01 ? `, ${Math.round(unit)}€/jugador` : '';
  return `Individual (${cantidadJugadores} jugadores${unitText} — total ${importe}€)`;
}

/**
 * Genera el texto editable del mensaje de WhatsApp de confirmación incluyendo el precio de la modalidad.
 */
export function buildWhatsAppConfirmMessage(
  solicitud: Pick<
    Solicitud,
    | 'nombre_contacto'
    | 'equipo'
    | 'fecha_partido'
    | 'hora_partido'
    | 'campo'
    | 'tipo_sesion'
    | 'cantidad_jugadores'
    | 'precio_estimado'
  >,
  customPrice?: number
): string {
  const fechaLegible = formatFechaResumen(solicitud.fecha_partido);
  const horaLegible = formatHora(solicitud.hora_partido);
  const importe = customPrice !== undefined ? customPrice : Number(solicitud.precio_estimado || 0);
  const detalleModalidad = formatModalityPriceDetail(
    solicitud.tipo_sesion,
    solicitud.cantidad_jugadores,
    importe
  );

  return `¡Hola ${solicitud.nombre_contacto}! Soy de MMD Visuals 📸. Te confirmo que cubriremos tu partido ${solicitud.equipo} el ${fechaLegible} a las ${horaLegible} en ${solicitud.campo}. Modalidad: ${detalleModalidad}. ¡Nos vemos allí!`;
}

/**
 * Genera el mensaje editable de WhatsApp para confirmar una reserva anticipada individual / jugador rival.
 */
export function buildWhatsAppIndividualRivalMessage(
  request: Pick<
    SolicitudIndividualPartido,
    'equipo_objetivo' | 'dorsal' | 'nombre_o_apodo' | 'posicion_o_banda' | 'precio_interno'
  >,
  partido: Pick<
    Solicitud,
    'equipo' | 'rival' | 'fecha_partido' | 'hora_partido' | 'campo'
  >,
  customPrice?: number
): string {
  const fechaLegible = formatFechaResumen(partido.fecha_partido);
  const horaLegible = formatHora(partido.hora_partido);
  const importe = formatEuros(
    customPrice !== undefined ? customPrice : Number(request.precio_interno ?? 6)
  );
  const partidoLabel = partido.rival
    ? `${partido.equipo} vs ${partido.rival}`
    : partido.equipo;
  const equipoLabel =
    request.equipo_objetivo === 'rival'
      ? partido.rival
        ? `equipo rival (${partido.rival})`
        : 'equipo rival'
      : `equipo local (${partido.equipo})`;
  const posicionText = request.posicion_o_banda ? ` (${request.posicion_o_banda})` : '';

  return `¡Hola! Soy de MMD Visuals 📸. Validamos la cobertura individual para ${request.nombre_o_apodo} (dorsal #${request.dorsal}${posicionText}, ${equipoLabel}) en el partido ${partidoLabel} del ${fechaLegible} a las ${horaLegible} en ${partido.campo}. Importe de la cobertura individual: ${importe}€ (sujeto a visibilidad y dorsal legible durante el partido). ¡Nos vemos en el campo!`;
}

/**
 * Construye URL de WhatsApp para recordar el pago pendiente de una cobertura individual vinculada.
 */
export function buildWhatsAppIndividualPaymentReminderUrl(
  request: Pick<
    SolicitudIndividualPartido,
    'contacto_tutor_o_jugador' | 'nombre_o_apodo' | 'dorsal'
  >,
  partido: Pick<Solicitud, 'equipo' | 'rival' | 'fecha_partido'>,
  importeActual: number
): string {
  const tel = cleanPhoneForWhatsApp(request.contacto_tutor_o_jugador);
  const fechaLegible = formatFechaResumen(partido.fecha_partido);
  const importeStr = formatEuros(importeActual);
  const partidoLabel = partido.rival
    ? `${partido.equipo} vs ${partido.rival}`
    : partido.equipo;

  const mensaje = `¡Hola! Soy de MMD Visuals 📸. Te escribo para recordarte amablemente el pago pendiente de ${importeStr}€ por la cobertura individual de ${request.nombre_o_apodo} (dorsal #${request.dorsal}) en el partido ${partidoLabel} (${fechaLegible}). Puedes realizarlo por Bizum, transferencia o efectivo. ¡Muchas gracias!`;

  return `https://wa.me/${tel}?text=${encodeURIComponent(mensaje)}`;
}

/**
 * Construye el enlace wa.me a partir de un teléfono y un mensaje ya redactado.
 */
export function buildWhatsAppUrlFromMessage(whatsapp: string, message: string): string {
  const tel = cleanPhoneForWhatsApp(whatsapp);
  return `https://wa.me/${tel}?text=${encodeURIComponent(message)}`;
}

/**
 * Construye URL de WhatsApp contextual según el estado o plantilla indicada en el PRD.
 */
export function buildWhatsAppMatchUrl(
  solicitud: Pick<
    Solicitud,
    | 'whatsapp'
    | 'nombre_contacto'
    | 'equipo'
    | 'fecha_partido'
    | 'hora_partido'
    | 'campo'
    | 'estado'
    | 'tipo_sesion'
    | 'cantidad_jugadores'
    | 'precio_estimado'
  >,
  mode: 'confirmar' | 'rechazar' | 'auto' = 'auto',
  customPrice?: number
): string {
  const fechaLegible = formatFechaResumen(solicitud.fecha_partido);
  const effectiveMode =
    mode === 'auto' ? (solicitud.estado === 'rechazado' ? 'rechazar' : 'confirmar') : mode;

  const mensaje =
    effectiveMode === 'rechazar'
      ? `¡Hola ${solicitud.nombre_contacto}! Gracias por escribir a MMD Visuals. Esta vez no nos cuadra la ruta para cubrir el partido del ${fechaLegible}, ¡esperamos coincidir en el próximo!`
      : buildWhatsAppConfirmMessage(solicitud, customPrice);

  return buildWhatsAppUrlFromMessage(solicitud.whatsapp, mensaje);
}

/**
 * Construye URL de WhatsApp con mensaje educado para recordar el pago pendiente.
 */
export function buildWhatsAppPaymentReminderUrl(
  solicitud: Pick<Solicitud, 'whatsapp' | 'nombre_contacto' | 'equipo' | 'fecha_partido'>,
  importeActual: number
): string {
  const tel = cleanPhoneForWhatsApp(solicitud.whatsapp);
  const fechaLegible = formatFechaResumen(solicitud.fecha_partido);
  const importeStr = formatEuros(importeActual);

  const mensaje = `¡Hola ${solicitud.nombre_contacto}! Soy de MMD Visuals 📸. Te escribo para recordarte amablemente el pago pendiente de ${importeStr}€ por la cobertura del partido de ${solicitud.equipo} (${fechaLegible}). Puedes realizarlo por Bizum, transferencia o efectivo. ¡Muchas gracias!`;

  return `https://wa.me/${tel}?text=${encodeURIComponent(mensaje)}`;
}

/**
 * Convierte "HH:MM" o "HH:MM:SS" a minutos totales del día.
 */
function parseTimeToMinutes(horaStr: string): number {
  const parts = horaStr.split(':').map(Number);
  const hours = parts[0] || 0;
  const minutes = parts[1] || 0;
  return hours * 60 + minutes;
}

/**
 * Detector de conflictos horarios (< 90 minutos en la misma fecha_partido)
 * entre solicitudes con estado 'pendiente' o 'confirmado'.
 */
export function detectScheduleConflicts(solicitudes: Solicitud[]): Map<string, Solicitud[]> {
  const conflictsMap = new Map<string, Solicitud[]>();
  const active = solicitudes.filter(
    (s) => s.estado === 'pendiente' || s.estado === 'confirmado'
  );

  for (let i = 0; i < active.length; i += 1) {
    const a = active[i];
    const minsA = parseTimeToMinutes(a.hora_partido);

    for (let j = i + 1; j < active.length; j += 1) {
      const b = active[j];
      if (a.fecha_partido !== b.fecha_partido) continue;

      const minsB = parseTimeToMinutes(b.hora_partido);
      if (Math.abs(minsA - minsB) < 90) {
        const listA = conflictsMap.get(a.id) ?? [];
        listA.push(b);
        conflictsMap.set(a.id, listA);

        const listB = conflictsMap.get(b.id) ?? [];
        listB.push(a);
        conflictsMap.set(b.id, listB);
      }
    }
  }

  return conflictsMap;
}

export interface ModalityBadgeStyle {
  label: string;
  shortLabel: string;
  className: string;
}

/**
 * Devuelve etiqueta y estilo visual según modalidad y precio del PRD / Stitch.
 */
export function getModalityBadge(
  tipo: TipoSesion,
  cantidadJugadores: number,
  precioEstimado: number
): ModalityBadgeStyle {
  const precio = formatEuros(precioEstimado);

  if (tipo === 'equipo') {
    return {
      label: `EQUIPO • ${precio}€`,
      shortLabel: 'EQUIPO',
      className: 'bg-primary text-on-primary',
    };
  }

  if (tipo === 'grupo_reducido') {
    return {
      label: `GRUPO REDUCIDO (${cantidadJugadores} JUG.) • ${precio}€`,
      shortLabel: `GRUPO REDUCIDO (${cantidadJugadores} JUG.)`,
      className: 'bg-warning-tint text-on-warning-tint border border-warning-border',
    };
  }

  const jugText = cantidadJugadores === 1 ? '1 JUGADOR' : `${cantidadJugadores} JUGADORES`;
  return {
    label: `${jugText} • ${precio}€`,
    shortLabel: jugText,
    className: 'bg-surface-subtle text-on-surface-subtle border border-outline',
  };
}

/**
 * Comprueba si una fecha YYYY-MM-DD cae en los próximos 7 días (incluyendo hoy).
 */
export function isWithinNext7Days(fechaStr: string): boolean {
  if (!fechaStr) return false;
  const [y, m, d] = fechaStr.split('-').map(Number);
  if (!y || !m || !d) return false;

  const target = new Date(y, m - 1, d);
  target.setHours(0, 0, 0, 0);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const limit = new Date(today);
  limit.setDate(today.getDate() + 7);

  return target >= today && target <= limit;
}

/**
 * Comprueba si una fecha YYYY-MM-DD o ISO timestamp pertenece al mes y año actuales.
 */
export function isCurrentMonth(dateOrIsoStr: string | null): boolean {
  if (!dateOrIsoStr) return false;
  const now = new Date();

  if (/^\d{4}-\d{2}-\d{2}$/.test(dateOrIsoStr)) {
    const [y, m] = dateOrIsoStr.split('-').map(Number);
    return y === now.getFullYear() && m - 1 === now.getMonth();
  }

  const parsed = new Date(dateOrIsoStr);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.getFullYear() === now.getFullYear() && parsed.getMonth() === now.getMonth();
}
