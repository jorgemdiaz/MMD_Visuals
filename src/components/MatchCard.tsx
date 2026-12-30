import {
  AlertTriangle,
  CalendarCheck,
  Camera,
  Check,
  CheckCircle2,
  Loader2,
  MapPin,
  MessageCircle,
  RotateCcw,
  User,
  Users,
  X,
} from 'lucide-react';
import {
  buildMapsUrl,
  buildWhatsAppMatchUrl,
  formatEuros,
  formatFechaHoraPartido,
  formatHora,
  getModalityBadge,
} from '../lib/utils';
import type { Solicitud, SolicitudIndividualPartido } from '../types/database';

export type DashboardTabKey =
  | 'pendientes'
  | 'confirmada'
  | 'entregar'
  | 'pagos'
  | 'historial';

interface MatchCardProps {
  solicitud: Solicitud;
  tab: Exclude<DashboardTabKey, 'pagos'>;
  conflicts: Solicitud[];
  individualRequests: SolicitudIndividualPartido[];
  busyId: string | null;
  onAccept: (solicitud: Solicitud) => void;
  onRejectOrCancel: (solicitud: Solicitud) => void;
  onMarkPhotographed: (solicitud: Solicitud) => void;
  onMarkDelivered: (solicitud: Solicitud) => void;
  onOpenWhatsAppConfirm: (solicitud: Solicitud) => void;
  onValidateIndividual: (request: SolicitudIndividualPartido) => void;
  onRejectIndividual: (request: SolicitudIndividualPartido) => void;
  onRestoreIndividual: (request: SolicitudIndividualPartido) => void;
  onOpenWhatsAppIndividual: (request: SolicitudIndividualPartido, partido: Solicitud) => void;
}

export function MatchCard({
  solicitud,
  tab,
  conflicts,
  individualRequests,
  busyId,
  onAccept,
  onRejectOrCancel,
  onMarkPhotographed,
  onMarkDelivered,
  onOpenWhatsAppConfirm,
  onValidateIndividual,
  onRejectIndividual,
  onRestoreIndividual,
  onOpenWhatsAppIndividual,
}: MatchCardProps) {
  const isBusy = busyId === solicitud.id;
  const confirmedExtras = individualRequests.filter((r) => r.estado_revision === 'confirmado');
  const pendingExtras = individualRequests.filter((r) => r.estado_revision === 'pendiente');
  const confirmedExtrasEuro = confirmedExtras.reduce(
    (sum, r) => sum + Number(r.precio_interno ?? 6),
    0
  );
  const pendingExtrasEuro = pendingExtras.reduce(
    (sum, r) => sum + Number(r.precio_interno ?? 6),
    0
  );
  const hasConflict =
    conflicts.length > 0 &&
    (solicitud.estado === 'pendiente' || solicitud.estado === 'confirmado');

  const modalityBadge = getModalityBadge(
    solicitud.tipo_sesion,
    solicitud.cantidad_jugadores,
    Number(solicitud.precio_estimado)
  );

  const mapsUrl = buildMapsUrl(solicitud.campo, solicitud.localidad);
  const whatsappUrl = buildWhatsAppMatchUrl(
    solicitud,
    solicitud.estado === 'rechazado' ? 'rechazar' : 'confirmar'
  );
  const whatsappRejectUrl = buildWhatsAppMatchUrl(solicitud, 'rechazar');

  return (
    <article
      className={`bg-surface-card text-on-surface-card border rounded-lg p-gutter-lg flex flex-col justify-between gap-gutter-lg transition-colors ${
        hasConflict ? 'border-warning-border' : 'border-outline'
      }`}
    >
      <div className="flex flex-col gap-gutter-md">
        {/* Cabecera tarjeta: Fecha/hora en grande + Etiqueta modalidad/precio */}
        <div className="flex flex-wrap items-start justify-between gap-gutter-sm">
          <div className="flex flex-col gap-gutter-xs">
            <span
              className={`font-headline text-display-lg-mobile tabular-nums uppercase ${
                solicitud.estado === 'rechazado' ? 'text-on-surface-muted line-through' : 'text-on-surface'
              }`}
            >
              {formatFechaHoraPartido(solicitud.fecha_partido, solicitud.hora_partido)}
            </span>
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <span className="px-gutter-sm py-gutter-xs bg-surface-subtle border border-outline rounded-sm font-label text-label-sm text-on-surface-subtle uppercase">
                {solicitud.deporte}
              </span>
              {solicitud.categoria && (
                <span className="px-gutter-sm py-gutter-xs bg-surface-subtle border border-outline rounded-sm font-label text-label-sm text-on-surface-muted uppercase">
                  {solicitud.categoria}
                </span>
              )}
              <span className="font-title text-title-sm text-on-surface">
                {solicitud.equipo}
                {solicitud.rival ? ` vs ${solicitud.rival}` : ''}
              </span>
            </div>
          </div>

          <span
            className={`px-gutter-sm py-gutter-xs rounded-sm font-mono text-mono-md tabular-nums shrink-0 ${modalityBadge.className}`}
          >
            {modalityBadge.label}
          </span>
        </div>

        {/* Detector de Conflictos Horarios (< 90 min en la misma fecha) */}
        {hasConflict && (
          <div
            role="alert"
            className="bg-warning-tint border border-warning-border text-on-warning-tint rounded p-gutter-sm flex items-start gap-gutter-sm"
          >
            <AlertTriangle className="w-4 h-4 text-warning shrink-0 mt-0.5" aria-hidden="true" />
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-sm uppercase text-warning">
                ⚠️ Conflicto de horario con otra solicitud
              </span>
              <span className="font-body text-body-sm text-on-warning-tint">
                Solapa (&lt;90 min) con:{' '}
                {conflicts
                  .map((c) => `${c.equipo} (${formatHora(c.hora_partido)})`)
                  .join(', ')}
              </span>
            </div>
          </div>
        )}

        {/* Campo, localidad e insignias de fotógrafo / Calendar / pago */}
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-xs text-on-surface-subtle">
            <MapPin className="w-4 h-4 text-on-surface-muted shrink-0" aria-hidden="true" />
            <span className="font-body text-body-md">
              {solicitud.campo} · {solicitud.localidad}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-xs">
            {/* Insignia de fotógrafo asignado */}
            {solicitud.fotografo_asignado && solicitud.estado !== 'pendiente' && (
              <span className="px-gutter-sm py-gutter-xs bg-surface-subtle text-on-surface-subtle border border-outline rounded-sm font-label text-label-sm inline-flex items-center gap-1">
                <Camera className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                <span>{solicitud.fotografo_asignado}</span>
              </span>
            )}

            {/* Insignia Google Calendar */}
            {solicitud.google_event_id && (
              <span className="px-gutter-sm py-gutter-xs bg-primary-tint text-on-primary-tint border border-primary-border rounded-sm font-label text-label-sm inline-flex items-center gap-1">
                <CalendarCheck className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                <span>En Calendar</span>
              </span>
            )}

            {/* Estado en historial */}
            {tab === 'historial' && (
              <span
                className={`px-gutter-sm py-gutter-xs rounded-sm font-label text-label-sm uppercase border ${
                  solicitud.estado === 'entregado'
                    ? 'bg-success-tint text-on-success-tint border-success-border'
                    : 'bg-error-tint text-on-error-tint border-error-border'
                }`}
              >
                {solicitud.estado === 'entregado' ? 'Entregado' : 'Rechazado'}
              </span>
            )}

            {/* Insignia de pago */}
            {solicitud.estado !== 'rechazado' && (
              <span
                className={`px-gutter-sm py-gutter-xs rounded-sm font-label text-label-sm uppercase border ${
                  solicitud.pagado
                    ? 'bg-success-tint text-on-success-tint border-success-border'
                    : 'bg-warning-tint text-on-warning-tint border-warning-border'
                }`}
              >
                {solicitud.pagado ? 'Pagado' : 'Pendiente de cobro'}
              </span>
            )}
          </div>
        </div>

        {/* Datos del cliente + Dorsales y equipación si aplican */}
        <div className="bg-surface-subtle border border-outline rounded p-gutter-md flex flex-col gap-gutter-sm">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <div className="flex items-center gap-gutter-xs">
              <User className="w-4 h-4 text-on-surface-muted shrink-0" aria-hidden="true" />
              <span className="font-title text-title-sm text-on-surface">
                {solicitud.nombre_contacto}
              </span>
            </div>
            <a
              href={`https://instagram.com/${solicitud.instagram.replace(/^@/, '')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono text-mono-md text-primary hover:underline"
            >
              {solicitud.instagram}
            </a>
          </div>

          {(solicitud.dorsales || solicitud.color_equipacion) && (
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-xs border-t border-outline">
              {solicitud.dorsales && (
                <span className="font-mono text-body-sm text-primary tabular-nums">
                  Dorsales: {solicitud.dorsales}
                </span>
              )}
              {solicitud.color_equipacion && (
                <span className="font-body text-body-sm text-on-surface-muted">
                  Equipación: {solicitud.color_equipacion}
                </span>
              )}
            </div>
          )}

          {solicitud.notas_cliente && (
            <p className="font-body text-body-sm text-on-surface-subtle pt-gutter-xs border-t border-outline">
              Nota: &ldquo;{solicitud.notas_cliente}&rdquo;
            </p>
          )}
        </div>

        {/* Peticiones individuales / jugador rival agrupadas dentro del partido */}
        {individualRequests.length > 0 && (
          <div className="bg-surface border border-outline rounded p-gutter-md flex flex-col gap-gutter-sm">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm pb-gutter-xs border-b border-outline">
              <div className="flex items-center gap-gutter-xs">
                <Users className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                <span className="font-label text-label-sm uppercase text-on-surface">
                  Dorsales extra / rival ({individualRequests.length})
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-gutter-xs font-mono text-label-sm tabular-nums">
                {confirmedExtras.length > 0 && (
                  <span className="px-gutter-sm py-0.5 rounded-sm bg-primary-tint text-on-primary-tint border border-primary-border">
                    +{formatEuros(confirmedExtrasEuro)}€ confirmados ({confirmedExtras.length})
                  </span>
                )}
                {pendingExtras.length > 0 && (
                  <span className="px-gutter-sm py-0.5 rounded-sm bg-warning-tint text-on-warning-tint border border-warning-border">
                    +{formatEuros(pendingExtrasEuro)}€ por validar ({pendingExtras.length})
                  </span>
                )}
              </div>
            </div>

            <ul className="flex flex-col gap-gutter-sm">
              {individualRequests.map((req) => {
                const reqBusy = busyId === req.id;
                const priceVal = Number(req.precio_interno ?? 6);
                const isConfirmed = req.estado_revision === 'confirmado';
                const isPending = req.estado_revision === 'pendiente';
                const isRejected = req.estado_revision === 'rechazado';

                return (
                  <li
                    key={req.id}
                    className={`rounded border p-gutter-sm flex flex-col gap-gutter-xs ${
                      isRejected
                        ? 'bg-surface-subtle/40 border-outline opacity-65'
                        : 'bg-surface-subtle border-outline'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-gutter-xs">
                      <div className="flex flex-wrap items-center gap-gutter-xs min-w-0">
                        <span className="px-1.5 py-0.5 rounded-sm bg-primary text-on-primary font-mono text-label-sm tabular-nums">
                          #{req.dorsal}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded-sm font-label text-label-sm uppercase border ${
                            req.equipo_objetivo === 'rival'
                              ? 'bg-warning-tint text-on-warning-tint border-warning-border'
                              : 'bg-surface-card text-on-surface-subtle border-outline'
                          }`}
                        >
                          {req.equipo_objetivo === 'rival' ? 'Rival' : 'Local'}
                        </span>
                        <span
                          className={`font-title text-body-md ${
                            isRejected
                              ? 'text-on-surface-muted line-through'
                              : 'text-on-surface'
                          }`}
                        >
                          {req.nombre_o_apodo}
                        </span>
                        {req.posicion_o_banda && (
                          <span className="font-body text-body-sm text-on-surface-muted">
                            · {req.posicion_o_banda}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-gutter-xs shrink-0">
                        <span className="font-mono text-label-sm text-primary tabular-nums">
                          {formatEuros(priceVal)}€
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded-sm font-label text-label-sm uppercase border ${
                            isConfirmed
                              ? 'bg-success-tint text-on-success-tint border-success-border'
                              : isPending
                                ? 'bg-warning-tint text-on-warning-tint border-warning-border'
                                : 'bg-error-tint text-on-error-tint border-error-border'
                          }`}
                        >
                          {isConfirmed ? 'Validado' : isPending ? 'Pendiente' : 'Descartado'}
                        </span>
                        {isConfirmed && (
                          <span
                            className={`px-1.5 py-0.5 rounded-sm font-label text-label-sm uppercase border ${
                              req.pagado
                                ? 'bg-success-tint text-on-success-tint border-success-border'
                                : 'bg-surface-card text-on-surface-muted border-outline'
                            }`}
                          >
                            {req.pagado ? 'Pagado' : 'Sin cobrar'}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-gutter-xs pt-1">
                      <span className="font-mono text-body-sm text-on-surface-muted tabular-nums">
                        Tel: {req.contacto_tutor_o_jugador}
                      </span>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {isPending && (
                          <button
                            type="button"
                            disabled={reqBusy}
                            onClick={() => onValidateIndividual(req)}
                            className="min-h-[32px] px-2.5 py-1 bg-success-tint text-on-success-tint border border-success-border rounded font-label text-label-sm uppercase inline-flex items-center gap-1 hover:bg-success hover:text-on-success disabled:opacity-50 transition-colors"
                          >
                            {reqBusy ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                            ) : (
                              <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                            <span>Validar</span>
                          </button>
                        )}

                        {!isRejected && (
                          <button
                            type="button"
                            onClick={() => onOpenWhatsAppIndividual(req, solicitud)}
                            className="min-h-[32px] px-2.5 py-1 bg-surface-card text-on-surface-subtle border border-outline rounded font-label text-label-sm uppercase inline-flex items-center gap-1 hover:border-primary hover:text-primary transition-colors"
                          >
                            <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>WhatsApp</span>
                          </button>
                        )}

                        {!isRejected ? (
                          <button
                            type="button"
                            disabled={reqBusy}
                            onClick={() => onRejectIndividual(req)}
                            title="Descartar solicitud individual (no afecta al partido principal)"
                            className="min-h-[32px] px-2 py-1 bg-error-tint text-on-error-tint border border-error-border rounded font-label text-label-sm uppercase inline-flex items-center gap-1 hover:bg-error hover:text-on-error disabled:opacity-50 transition-colors"
                          >
                            <X className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={reqBusy}
                            onClick={() => onRestoreIndividual(req)}
                            className="min-h-[32px] px-2.5 py-1 bg-surface-card text-on-surface-subtle border border-outline rounded font-label text-label-sm uppercase inline-flex items-center gap-1 hover:border-primary hover:text-primary disabled:opacity-50 transition-colors"
                          >
                            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Reactivar</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>

      {/* Pie de acciones contextuales por pestaña + botones rápidos Maps y WhatsApp */}
      <footer className="flex flex-col gap-gutter-xs pt-gutter-sm border-t border-outline">
        {tab === 'pendientes' && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-gutter-sm">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onAccept(solicitud)}
              className="min-h-[40px] px-gutter-sm py-gutter-xs bg-success-tint text-on-success-tint border border-success-border rounded font-label text-label-sm uppercase inline-flex items-center justify-center gap-1 hover:bg-success hover:text-on-success disabled:opacity-50 transition-colors duration-state-change"
            >
              {isBusy ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Check className="w-4 h-4" aria-hidden="true" />
              )}
              <span>Aceptar</span>
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={() => onRejectOrCancel(solicitud)}
              className="min-h-[40px] px-gutter-sm py-gutter-xs bg-error-tint text-on-error-tint border border-error-border rounded font-label text-label-sm uppercase inline-flex items-center justify-center gap-1 hover:bg-error hover:text-on-error disabled:opacity-50 transition-colors duration-state-change"
            >
              <X className="w-4 h-4" aria-hidden="true" />
              <span>Rechazar</span>
            </button>

            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[40px] px-gutter-sm py-gutter-xs bg-surface-subtle text-on-surface-subtle border border-outline rounded font-label text-label-sm uppercase inline-flex items-center justify-center gap-1 hover:border-outline-strong hover:text-on-surface transition-colors duration-state-change"
            >
              <MapPin className="w-4 h-4" aria-hidden="true" />
              <span>Maps</span>
            </a>

            <button
              type="button"
              onClick={() => onOpenWhatsAppConfirm(solicitud)}
              title="Editar precio/mensaje y abrir WhatsApp de confirmación"
              className="min-h-[40px] px-gutter-sm py-gutter-xs bg-surface-subtle text-on-surface-subtle border border-outline rounded font-label text-label-sm uppercase inline-flex items-center justify-center gap-1 hover:border-primary hover:text-primary transition-colors duration-state-change"
            >
              <MessageCircle className="w-4 h-4" aria-hidden="true" />
              <span>WhatsApp</span>
            </button>
          </div>
        )}

        {tab === 'pendientes' && (
          <div className="flex justify-end">
            <a
              href={whatsappRejectUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-body text-body-sm text-on-surface-muted hover:text-error transition-colors"
            >
              Enviar mensaje de descarte por ruta →
            </a>
          </div>
        )}

        {tab === 'confirmada' && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-gutter-sm">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onMarkPhotographed(solicitud)}
              className="col-span-2 sm:col-span-1 min-h-[40px] px-gutter-sm py-gutter-xs bg-primary text-on-primary rounded font-label text-label-sm uppercase inline-flex items-center justify-center gap-1 hover:bg-cta hover:text-on-cta disabled:opacity-50 transition-colors duration-state-change"
              title="Marcar como Fotografiado (Pasar a Edición)"
            >
              {isBusy ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Camera className="w-4 h-4" aria-hidden="true" />
              )}
              <span>A Edición</span>
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={() => onRejectOrCancel(solicitud)}
              className="min-h-[40px] px-gutter-sm py-gutter-xs bg-error-tint text-on-error-tint border border-error-border rounded font-label text-label-sm uppercase inline-flex items-center justify-center gap-1 hover:bg-error hover:text-on-error disabled:opacity-50 transition-colors duration-state-change"
            >
              <X className="w-4 h-4" aria-hidden="true" />
              <span>Cancelar</span>
            </button>

            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[40px] px-gutter-sm py-gutter-xs bg-surface-subtle text-on-surface-subtle border border-outline rounded font-label text-label-sm uppercase inline-flex items-center justify-center gap-1 hover:border-outline-strong hover:text-on-surface transition-colors duration-state-change"
            >
              <MapPin className="w-4 h-4" aria-hidden="true" />
              <span>Maps</span>
            </a>

            <button
              type="button"
              onClick={() => onOpenWhatsAppConfirm(solicitud)}
              title="Editar precio/mensaje y abrir WhatsApp de confirmación"
              className="min-h-[40px] px-gutter-sm py-gutter-xs bg-surface-subtle text-on-surface-subtle border border-outline rounded font-label text-label-sm uppercase inline-flex items-center justify-center gap-1 hover:border-primary hover:text-primary transition-colors duration-state-change"
            >
              <MessageCircle className="w-4 h-4" aria-hidden="true" />
              <span>WhatsApp</span>
            </button>
          </div>
        )}

        {tab === 'entregar' && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-gutter-sm">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onMarkDelivered(solicitud)}
              className="col-span-2 sm:col-span-1 min-h-[40px] px-gutter-sm py-gutter-xs bg-primary text-on-primary rounded font-label text-label-sm uppercase inline-flex items-center justify-center gap-1 hover:bg-cta hover:text-on-cta disabled:opacity-50 transition-colors duration-state-change"
            >
              {isBusy ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              )}
              <span>Marcar Entregado</span>
            </button>

            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[40px] px-gutter-sm py-gutter-xs bg-surface-subtle text-on-surface-subtle border border-outline rounded font-label text-label-sm uppercase inline-flex items-center justify-center gap-1 hover:border-outline-strong hover:text-on-surface transition-colors duration-state-change"
            >
              <MapPin className="w-4 h-4" aria-hidden="true" />
              <span>Maps</span>
            </a>

            <button
              type="button"
              onClick={() => onOpenWhatsAppConfirm(solicitud)}
              title="Editar precio/mensaje y abrir WhatsApp de confirmación"
              className="min-h-[40px] px-gutter-sm py-gutter-xs bg-surface-subtle text-on-surface-subtle border border-outline rounded font-label text-label-sm uppercase inline-flex items-center justify-center gap-1 hover:border-primary hover:text-primary transition-colors duration-state-change"
            >
              <MessageCircle className="w-4 h-4" aria-hidden="true" />
              <span>WhatsApp</span>
            </button>
          </div>
        )}

        {tab === 'historial' && (
          <div className="grid grid-cols-2 gap-gutter-sm">
            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[38px] px-gutter-sm py-gutter-xs bg-surface-subtle text-on-surface-subtle border border-outline rounded font-label text-label-sm uppercase inline-flex items-center justify-center gap-1 hover:border-outline-strong hover:text-on-surface transition-colors duration-state-change"
            >
              <MapPin className="w-4 h-4" aria-hidden="true" />
              <span>Maps</span>
            </a>

            {solicitud.estado === 'rechazado' ? (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[38px] px-gutter-sm py-gutter-xs bg-surface-subtle text-on-surface-subtle border border-outline rounded font-label text-label-sm uppercase inline-flex items-center justify-center gap-1 hover:border-primary hover:text-primary transition-colors duration-state-change"
              >
                <MessageCircle className="w-4 h-4" aria-hidden="true" />
                <span>WhatsApp (Descarte)</span>
              </a>
            ) : (
              <button
                type="button"
                onClick={() => onOpenWhatsAppConfirm(solicitud)}
                className="min-h-[38px] px-gutter-sm py-gutter-xs bg-surface-subtle text-on-surface-subtle border border-outline rounded font-label text-label-sm uppercase inline-flex items-center justify-center gap-1 hover:border-primary hover:text-primary transition-colors duration-state-change"
              >
                <MessageCircle className="w-4 h-4" aria-hidden="true" />
                <span>WhatsApp</span>
              </button>
            )}
          </div>
        )}
      </footer>
    </article>
  );
}
