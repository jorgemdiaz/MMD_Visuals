import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft, Check, MapPin, PlusCircle, Trophy } from 'lucide-react';
import {
  formatFechaResumen,
  formatHora,
  getModalityBadge,
} from '../lib/utils';
import type {
  PartidoPublicoFinde,
  SolicitudIndividualPartidoInsert,
  SolicitudInsert,
} from '../types/database';

interface ConfirmationLocationState {
  solicitud?: SolicitudInsert;
  solicitudIndividualRival?: SolicitudIndividualPartidoInsert;
  partido?: PartidoPublicoFinde;
}

export function ConfirmationPage() {
  const location = useLocation();
  const state = (location.state as ConfirmationLocationState | null) ?? null;
  const solicitud = state?.solicitud;
  const solicitudIndividualRival = state?.solicitudIndividualRival;
  const partidoVinculado = state?.partido;

  const badge = solicitud
    ? getModalityBadge(
        solicitud.tipo_sesion,
        solicitud.cantidad_jugadores,
        solicitud.precio_estimado
      )
    : null;

  const modalidadLegible = solicitud
    ? solicitud.tipo_sesion === 'equipo'
      ? 'Equipo Completo'
      : solicitud.tipo_sesion === 'grupo_reducido'
        ? `Grupo Reducido (${solicitud.cantidad_jugadores} jug.)`
        : `Jugador Individual (${solicitud.cantidad_jugadores} jug.)`
    : '';

  return (
    <div className="relative min-h-screen w-full flex flex-col items-center justify-center px-page-margin py-gutter-xl bg-surface text-on-surface">
      <div className="cine-backdrop" aria-hidden="true" />
      <main className="relative z-10 animate-materialize w-full max-w-md flex flex-col items-center text-center gap-section">
        {/* Marca superior */}
        <header className="flex flex-col items-center">
          <img
            src="/logo.png"
            alt="MMD Visuals"
            className="h-16 w-auto object-contain select-none"
          />
        </header>

        {/* Bloque central de confirmación */}
        <section
          className="flex flex-col items-center gap-gutter-md w-full"
          aria-labelledby="confirmation-title"
        >
          <div
            className="w-16 h-16 rounded-full bg-primary-tint border-2 border-primary flex items-center justify-center"
            aria-hidden="true"
          >
            <Check className="w-9 h-9 text-primary stroke-[2.5]" />
          </div>

          <div className="flex flex-col items-center gap-gutter-sm">
            <h1
              id="confirmation-title"
              className="font-sf font-bold text-4xl sm:text-5xl leading-[1.02] tracking-[-0.04em] text-on-surface text-balance"
            >
              Solicitud <span className="text-gradient">recibida.</span>
            </h1>
            <p className="font-body text-body-md text-on-surface-muted text-pretty max-w-prose">
              {solicitudIndividualRival
                ? 'Revisaremos tu solicitud anticipada y te escribiremos por WhatsApp para validarla y confirmarte el importe.'
                : 'Revisaremos la ruta del fin de semana y te escribiremos por WhatsApp o Instagram para confirmarte la disponibilidad del partido.'}
            </p>
          </div>
        </section>

        {/* Tarjeta resumen compacta con los datos del partido enviado */}
        {solicitud && (
          <section
            className="w-full text-left bg-surface-card text-on-surface-card border border-outline rounded-lg p-gutter-lg flex flex-col gap-gutter-md"
            aria-labelledby="summary-heading"
          >
            <header className="flex items-center justify-between gap-gutter-sm pb-gutter-sm border-b border-outline">
              <h2
                id="summary-heading"
                className="font-label text-label-sm text-on-surface-muted uppercase"
              >
                Resumen del partido
              </h2>
              <span className="px-gutter-sm py-gutter-xs bg-primary-tint text-on-primary-tint border border-primary-border rounded-sm font-label text-label-sm uppercase">
                Pendiente
              </span>
            </header>

            <dl className="grid grid-cols-2 gap-gutter-md">
              <div className="col-span-2 flex flex-col gap-gutter-xs">
                <dt className="font-label text-label-sm text-on-surface-muted uppercase">Equipo</dt>
                <dd className="font-title text-title-sm text-on-surface flex items-center gap-gutter-xs">
                  <Trophy className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                  <span>
                    {solicitud.equipo}
                    {solicitud.rival ? ` vs ${solicitud.rival}` : ''}
                  </span>
                </dd>
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <dt className="font-label text-label-sm text-on-surface-muted uppercase">Fecha</dt>
                <dd className="font-mono text-mono-md text-on-surface tabular-nums">
                  {formatFechaResumen(solicitud.fecha_partido)}
                </dd>
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <dt className="font-label text-label-sm text-on-surface-muted uppercase">Hora</dt>
                <dd className="font-mono text-mono-md text-primary tabular-nums">
                  {formatHora(solicitud.hora_partido)}
                </dd>
              </div>

              <div className="col-span-2 flex flex-col gap-gutter-xs pt-gutter-xs border-t border-outline">
                <dt className="font-label text-label-sm text-on-surface-muted uppercase">Campo</dt>
                <dd className="font-body text-body-md text-on-surface-subtle flex items-center gap-gutter-xs">
                  <MapPin className="w-4 h-4 text-on-surface-muted shrink-0" aria-hidden="true" />
                  <span>
                    {solicitud.campo} · {solicitud.localidad}
                  </span>
                </dd>
              </div>

              <div className="col-span-2 flex flex-col gap-gutter-xs pt-gutter-xs border-t border-outline">
                <dt className="font-label text-label-sm text-on-surface-muted uppercase">
                  Modalidad
                </dt>
                <dd className="flex flex-wrap items-center justify-between gap-gutter-xs">
                  <span className="font-body text-body-md text-on-surface">{modalidadLegible}</span>
                  {badge && (
                    <span
                      className={`px-gutter-sm py-0.5 rounded-sm font-mono text-label-sm uppercase ${badge.className}`}
                    >
                      {badge.shortLabel}
                    </span>
                  )}
                </dd>
              </div>
            </dl>
          </section>
        )}

        {/* Tarjeta resumen para reserva anticipada individual / jugador rival */}
        {solicitudIndividualRival && partidoVinculado && (
          <section
            className="w-full text-left bg-surface-card text-on-surface-card border border-outline rounded-lg p-gutter-lg flex flex-col gap-gutter-md"
            aria-labelledby="summary-rival-heading"
          >
            <header className="flex items-center justify-between gap-gutter-sm pb-gutter-sm border-b border-outline">
              <h2
                id="summary-rival-heading"
                className="font-label text-label-sm text-on-surface-muted uppercase"
              >
                Reserva anticipada individual
              </h2>
              <span className="px-gutter-sm py-gutter-xs bg-primary-tint text-on-primary-tint border border-primary-border rounded-sm font-label text-label-sm uppercase">
                Pendiente
              </span>
            </header>

            <dl className="grid grid-cols-2 gap-gutter-md">
              <div className="col-span-2 flex flex-col gap-gutter-xs">
                <dt className="font-label text-label-sm text-on-surface-muted uppercase">
                  Partido confirmado
                </dt>
                <dd className="font-title text-title-sm text-on-surface flex items-center gap-gutter-xs">
                  <Trophy className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                  <span>
                    {partidoVinculado.equipo}
                    {partidoVinculado.rival ? ` vs ${partidoVinculado.rival}` : ''}
                  </span>
                </dd>
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <dt className="font-label text-label-sm text-on-surface-muted uppercase">Fecha</dt>
                <dd className="font-mono text-mono-md text-on-surface tabular-nums">
                  {formatFechaResumen(partidoVinculado.fecha_partido)}
                </dd>
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <dt className="font-label text-label-sm text-on-surface-muted uppercase">Hora</dt>
                <dd className="font-mono text-mono-md text-primary tabular-nums">
                  {formatHora(partidoVinculado.hora_partido)}
                </dd>
              </div>

              <div className="col-span-2 flex flex-col gap-gutter-xs pt-gutter-xs border-t border-outline">
                <dt className="font-label text-label-sm text-on-surface-muted uppercase">Campo</dt>
                <dd className="font-body text-body-md text-on-surface-subtle flex items-center gap-gutter-xs">
                  <MapPin className="w-4 h-4 text-on-surface-muted shrink-0" aria-hidden="true" />
                  <span>
                    {partidoVinculado.campo} · {partidoVinculado.localidad}
                  </span>
                </dd>
              </div>

              <div className="col-span-2 flex flex-col gap-gutter-xs pt-gutter-xs border-t border-outline">
                <dt className="font-label text-label-sm text-on-surface-muted uppercase">
                  Jugador a seguir
                </dt>
                <dd className="flex flex-wrap items-center justify-between gap-gutter-xs">
                  <span className="font-body text-body-md text-on-surface">
                    #{solicitudIndividualRival.dorsal} · {solicitudIndividualRival.nombre_o_apodo}
                    {solicitudIndividualRival.posicion_o_banda
                      ? ` (${solicitudIndividualRival.posicion_o_banda})`
                      : ''}
                  </span>
                  <span className="px-gutter-sm py-0.5 rounded-sm font-mono text-label-sm uppercase bg-warning-tint text-on-warning-tint border border-warning-border">
                    {solicitudIndividualRival.equipo_objetivo === 'rival'
                      ? 'Equipo rival'
                      : 'Equipo local'}
                  </span>
                </dd>
              </div>
            </dl>
          </section>
        )}

        {/* Botones de navegación */}
        <div className="w-full flex flex-col gap-gutter-sm">
          <a
            href="https://www.instagram.com/mmdvisuals_/"
            target="_blank"
            rel="noopener noreferrer"
            className="w-full min-h-[48px] px-gutter-xl py-gutter-md bg-transparent text-on-surface border border-cta rounded-md font-label text-label-lg inline-flex items-center justify-center gap-gutter-sm transition-colors duration-state-change ease-state-change hover:bg-surface-card hover:border-primary hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Volver a @mmdvisuals_</span>
          </a>

          <Link
            to="/reservar"
            className="w-full min-h-[42px] px-gutter-lg py-gutter-sm text-on-surface-muted hover:text-on-surface font-label text-label-sm uppercase inline-flex items-center justify-center gap-gutter-xs transition-colors"
          >
            <PlusCircle className="w-4 h-4" aria-hidden="true" />
            <span>Enviar otra solicitud</span>
          </Link>
        </div>
      </main>
    </div>
  );
}
