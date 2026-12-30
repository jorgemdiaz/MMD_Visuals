import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CalendarCheck2,
  CheckCircle2,
  Circle,
  Info,
  Loader2,
  MapPin,
  Phone,
  Send,
  ShieldAlert,
  UserCheck,
  X,
} from 'lucide-react';
import { fetchPartidosConfirmadosFinde, supabase } from '../lib/supabase';
import { formatFechaHoraPartido } from '../lib/utils';
import { useToast } from '../context/ToastContext';
import type {
  EquipoObjetivo,
  PartidoPublicoFinde,
  SolicitudIndividualPartidoInsert,
} from '../types/database';

interface WeekendConfirmedMatchesSectionProps {
  isActiveMode: boolean;
  onModeChange: (active: boolean) => void;
}

/**
 * Selector opcional de partidos ya confirmados para el próximo fin de semana.
 * Permite reservar cobertura individual anticipada (jugador rival o local) sin alterar
 * nunca la reserva principal del equipo y sin mostrar precios ni datos sensibles.
 */
export function WeekendConfirmedMatchesSection({
  isActiveMode,
  onModeChange,
}: WeekendConfirmedMatchesSectionProps) {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [matches, setMatches] = useState<PartidoPublicoFinde[]>([]);
  const [loadingMatches, setLoadingMatches] = useState<boolean>(true);
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);

  // Campos mínimos para la reserva anticipada individual / jugador rival
  const [equipoObjetivo, setEquipoObjetivo] = useState<EquipoObjetivo>('rival');
  const [dorsal, setDorsal] = useState<string>('');
  const [nombreOApodo, setNombreOApodo] = useState<string>('');
  const [posicionOBanda, setPosicionOBanda] = useState<string>('');
  const [contactoTutor, setContactoTutor] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    fetchPartidosConfirmadosFinde().then((rows) => {
      if (!active) return;
      setMatches(rows);
      setLoadingMatches(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const selectedMatch = matches.find((m) => m.partido_id === selectedMatchId) ?? null;

  const handleSelectMatch = (matchId: string) => {
    if (selectedMatchId === matchId) {
      setSelectedMatchId(null);
      onModeChange(false);
      return;
    }
    setSelectedMatchId(matchId);
    onModeChange(true);
  };

  const handleClearSelection = () => {
    setSelectedMatchId(null);
    onModeChange(false);
  };

  const handleSubmitAdvance = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedMatch) return;

    const cleanDorsal = dorsal.trim();
    const cleanName = nombreOApodo.trim();
    const cleanPos = posicionOBanda.trim();
    const cleanPhone = contactoTutor.trim();
    const digits = cleanPhone.replace(/\D/g, '');

    if (!cleanDorsal || cleanDorsal.length > 12) {
      showToast('Indica el dorsal del jugador (máx. 12 caracteres).', 'warning');
      return;
    }

    if (!cleanName) {
      showToast('Indica el nombre o apodo del jugador.', 'warning');
      return;
    }

    if (digits.length < 9) {
      showToast(
        'Indica un número de WhatsApp válido (padre/madre, tutor o jugador mayor de edad).',
        'warning'
      );
      return;
    }

    const payload: SolicitudIndividualPartidoInsert = {
      partido_id: selectedMatch.partido_id,
      tipo_solicitud: 'individual_rival',
      equipo_objetivo: equipoObjetivo,
      dorsal: cleanDorsal,
      nombre_o_apodo: cleanName,
      posicion_o_banda: cleanPos ? cleanPos : null,
      contacto_tutor_o_jugador: cleanPhone,
      estado_revision: 'pendiente',
      pagado: false,
    };

    setSubmitting(true);
    try {
      const { error } = await supabase
        .from('solicitudes_individuales_partido')
        .insert(payload);

      if (error) {
        showToast(`No se pudo enviar la reserva anticipada: ${error.message}`, 'error');
        setSubmitting(false);
        return;
      }

      navigate('/confirmacion', {
        state: {
          solicitudIndividualRival: payload,
          partido: selectedMatch,
        },
      });
    } catch {
      showToast('Error de red al enviar la solicitud. Inténtalo de nuevo.', 'error');
      setSubmitting(false);
    }
  };

  return (
    <section
      className="scene-in bg-surface-card text-on-surface-card border border-outline rounded-lg p-gutter-lg flex flex-col gap-gutter-md"
      aria-labelledby="weekend-matches-heading"
    >
      <header className="flex items-start justify-between gap-gutter-sm">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <span className="px-gutter-sm py-0.5 bg-primary-tint text-on-primary-tint border border-primary-border rounded-sm font-mono text-label-sm uppercase">
              Opcional · Este finde
            </span>
          </div>
          <h2
            id="weekend-matches-heading"
            className="font-headline text-headline-md uppercase text-on-surface"
          >
            Partidos confirmados este fin de semana
          </h2>
          <p className="font-body text-body-sm text-on-surface-muted">
            ¿Ya cubrimos tu partido? Selecciónalo para solicitar cobertura individual anticipada
            (también para jugadores del equipo rival).
          </p>
        </div>
        <CalendarCheck2 className="w-5 h-5 text-primary shrink-0 mt-1" aria-hidden="true" />
      </header>

      {loadingMatches ? (
        <div className="flex flex-col gap-gutter-sm" aria-busy="true">
          <div className="h-16 w-full bg-surface-subtle border border-outline rounded animate-pulse" />
          <div className="h-16 w-full bg-surface-subtle border border-outline rounded animate-pulse" />
        </div>
      ) : matches.length === 0 ? (
        <div className="bg-surface-subtle border border-outline rounded p-gutter-md">
          <p className="font-body text-body-sm text-on-surface-muted">
            Todavía no hay partidos confirmados publicados para este fin de semana. Puedes
            solicitar la cobertura de tu partido justo debajo.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-gutter-sm">
          {matches.map((match) => {
            const isSelected = selectedMatchId === match.partido_id;
            const teamsLabel = match.rival
              ? `${match.equipo} vs ${match.rival}`
              : match.equipo;

            return (
              <button
                key={match.partido_id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => handleSelectMatch(match.partido_id)}
                className={`w-full text-left rounded p-gutter-md border transition-colors duration-state-change ease-state-change flex items-start justify-between gap-gutter-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                  isSelected
                    ? 'bg-primary-tint border-primary'
                    : 'bg-surface-subtle border-outline hover:border-outline-strong'
                }`}
              >
                <div className="flex flex-col gap-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-gutter-sm">
                    <span className="font-mono text-label-sm text-primary tabular-nums uppercase">
                      {formatFechaHoraPartido(match.fecha_partido, match.hora_partido)}
                    </span>
                    {match.categoria && (
                      <span className="px-1.5 py-0.5 bg-surface-card border border-outline rounded-sm font-label text-label-sm text-on-surface-muted uppercase">
                        {match.categoria}
                      </span>
                    )}
                  </div>
                  <span className="font-title text-title-sm text-on-surface truncate">
                    {teamsLabel}
                  </span>
                  <span className="font-body text-body-sm text-on-surface-muted inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {match.campo} · {match.localidad}
                    </span>
                  </span>
                </div>

                {isSelected ? (
                  <CheckCircle2 className="w-5 h-5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <Circle
                    className="w-5 h-5 text-on-surface-muted shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}

          {selectedMatch && (
            <div className="pt-gutter-xs flex flex-col gap-gutter-md border-t border-outline">
              {/* Toggle explícito para activar / desactivar reserva anticipada individual o rival */}
              <div className="flex items-center justify-between gap-gutter-sm bg-surface-subtle border border-outline rounded p-gutter-md">
                <label
                  htmlFor="toggle-individual-rival"
                  className="flex items-center gap-gutter-sm cursor-pointer select-none min-w-0"
                >
                  <input
                    id="toggle-individual-rival"
                    type="checkbox"
                    checked={isActiveMode}
                    onChange={(e) => onModeChange(e.target.checked)}
                    className="w-4 h-4 rounded border-outline bg-surface-card accent-primary shrink-0"
                  />
                  <span className="font-label text-label-sm text-on-surface uppercase">
                    Reserva anticipada individual / jugador rival
                  </span>
                </label>

                <button
                  type="button"
                  onClick={handleClearSelection}
                  className="inline-flex items-center gap-1 font-label text-label-sm uppercase text-on-surface-muted hover:text-on-surface shrink-0 transition-colors"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Quitar</span>
                </button>
              </div>

              {isActiveMode && (
                <form
                  onSubmit={handleSubmitAdvance}
                  className="flex flex-col gap-gutter-md bg-primary-tint/60 border border-primary-border rounded-lg p-gutter-lg"
                  noValidate
                >
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <h3 className="font-headline text-headline-md uppercase text-on-primary-tint">
                      Datos del jugador
                    </h3>
                    <UserCheck className="w-5 h-5 text-primary shrink-0" aria-hidden="true" />
                  </div>

                  {/* Equipo objetivo: Rival | Local */}
                  <div className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-sm text-on-surface-subtle uppercase">
                      Equipo del jugador *
                    </span>
                    <div
                      className="grid grid-cols-2 gap-gutter-sm"
                      role="group"
                      aria-label="Equipo del jugador"
                    >
                      <button
                        type="button"
                        aria-pressed={equipoObjetivo === 'rival'}
                        onClick={() => setEquipoObjetivo('rival')}
                        className={`min-h-[42px] px-gutter-sm py-gutter-xs rounded font-label text-label-sm uppercase text-center transition-colors duration-state-change ${
                          equipoObjetivo === 'rival'
                            ? 'bg-primary text-on-primary'
                            : 'bg-surface-card text-on-surface-subtle border border-outline hover:border-outline-strong'
                        }`}
                      >
                        {selectedMatch.rival ? `Rival (${selectedMatch.rival})` : 'Equipo rival'}
                      </button>

                      <button
                        type="button"
                        aria-pressed={equipoObjetivo === 'local'}
                        onClick={() => setEquipoObjetivo('local')}
                        className={`min-h-[42px] px-gutter-sm py-gutter-xs rounded font-label text-label-sm uppercase text-center transition-colors duration-state-change ${
                          equipoObjetivo === 'local'
                            ? 'bg-primary text-on-primary'
                            : 'bg-surface-card text-on-surface-subtle border border-outline hover:border-outline-strong'
                        }`}
                      >
                        Local ({selectedMatch.equipo})
                      </button>
                    </div>
                  </div>

                  {/* Dorsal + Nombre o apodo */}
                  <div className="grid grid-cols-3 gap-gutter-sm">
                    <label className="col-span-1 flex flex-col gap-gutter-xs">
                      <span className="font-label text-label-sm text-on-surface-subtle uppercase">
                        Dorsal *
                      </span>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={12}
                        value={dorsal}
                        onChange={(e) => setDorsal(e.target.value)}
                        placeholder="Ej: 10"
                        required
                        className="w-full min-h-[44px] px-gutter-md py-gutter-sm bg-surface-card text-on-surface placeholder:text-on-surface-muted border border-outline rounded font-mono text-mono-md tabular-nums focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                      />
                    </label>

                    <label className="col-span-2 flex flex-col gap-gutter-xs">
                      <span className="font-label text-label-sm text-on-surface-subtle uppercase">
                        Nombre o apodo *
                      </span>
                      <input
                        type="text"
                        maxLength={80}
                        value={nombreOApodo}
                        onChange={(e) => setNombreOApodo(e.target.value)}
                        placeholder="Ej: Hugo / Huguito"
                        required
                        className="w-full min-h-[44px] px-gutter-md py-gutter-sm bg-surface-card text-on-surface placeholder:text-on-surface-muted border border-outline rounded text-body-md focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                      />
                    </label>
                  </div>

                  {/* Posición / banda aproximada */}
                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-sm text-on-surface-subtle uppercase">
                      Posición / banda aproximada{' '}
                      <span className="text-on-surface-muted">(opcional)</span>
                    </span>
                    <input
                      type="text"
                      maxLength={80}
                      value={posicionOBanda}
                      onChange={(e) => setPosicionOBanda(e.target.value)}
                      placeholder="Ej: Extremo derecho, central, portero..."
                      className="w-full min-h-[44px] px-gutter-md py-gutter-sm bg-surface-card text-on-surface placeholder:text-on-surface-muted border border-outline rounded text-body-md focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                    />
                  </label>

                  {/* WhatsApp padre/madre o tutor (etiqueta clara para categorías base/menores) */}
                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-sm text-on-surface-subtle uppercase">
                      WhatsApp de padre/madre o tutor *
                    </span>
                    <div className="relative flex items-center w-full">
                      <Phone
                        className="w-4 h-4 absolute left-gutter-md text-on-surface-muted select-none"
                        aria-hidden="true"
                      />
                      <input
                        type="tel"
                        inputMode="tel"
                        value={contactoTutor}
                        onChange={(e) => setContactoTutor(e.target.value)}
                        placeholder="+34 600 000 000"
                        required
                        className="w-full min-h-[44px] pl-10 pr-gutter-md py-gutter-sm bg-surface-card text-on-surface placeholder:text-on-surface-muted border border-outline rounded text-body-md tabular-nums focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                      />
                    </div>
                    <span className="font-body text-body-sm text-on-surface-muted inline-flex items-start gap-1.5 pt-0.5">
                      <ShieldAlert
                        className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>
                        En categorías base o menores, facilita el WhatsApp del padre, madre o tutor
                        legal (en mayores de edad, el del jugador).
                      </span>
                    </span>
                  </label>

                  {/* Aviso de visibilidad y confirmación de importe por WhatsApp */}
                  <div
                    role="note"
                    className="bg-surface-card border border-outline rounded p-gutter-md flex items-start gap-gutter-sm"
                  >
                    <Info className="w-4 h-4 text-primary shrink-0 mt-0.5" aria-hidden="true" />
                    <p className="font-body text-body-sm text-on-surface-subtle leading-relaxed">
                      La cobertura individual queda sujeta a visibilidad y dorsal legible durante el
                      partido. El importe se confirma por WhatsApp al validar tu solicitud.
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full min-h-[50px] px-gutter-xl py-gutter-md bg-primary text-on-primary rounded-full font-label text-label-lg inline-flex items-center justify-center gap-gutter-sm transition-colors duration-state-change hover:bg-cta hover:text-on-cta active:scale-[0.97] disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                        <span>Enviando reserva...</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" aria-hidden="true" />
                        <span>Enviar reserva anticipada</span>
                      </>
                    )}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
