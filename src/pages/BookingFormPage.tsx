import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  Info,
  Loader2,
  Lock,
  MessageSquare,
  Minus,
  Phone,
  Plus,
  Send,
  Trophy,
  Users,
} from 'lucide-react';
import { DEFAULT_PRECIOS, fetchPreciosConfig, supabase } from '../lib/supabase';
import { normalizeInstagram } from '../lib/utils';
import { useToast } from '../context/ToastContext';
import { WeekendConfirmedMatchesSection } from '../components/WeekendConfirmedMatchesSection';
import type { Deporte, PreciosMapa, SolicitudInsert, TipoSesion } from '../types/database';

const DEPORTES: Deporte[] = ['Fútbol', 'Baloncesto', 'Fútbol Sala', 'Otro'];

function parseTipoParam(raw: string | null): TipoSesion {
  if (raw === 'equipo' || raw === 'grupo_reducido' || raw === 'individual') {
    return raw;
  }
  return 'equipo';
}

function getDefaultPlayersForMode(mode: TipoSesion): number {
  if (mode === 'grupo_reducido') return 10;
  return 1;
}

export function BookingFormPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const tipoParam = searchParams.get('tipo');
  const { showToast } = useToast();

  const initialMode = parseTipoParam(tipoParam);
  const initialPlayers = getDefaultPlayersForMode(initialMode);

  const [precios, setPrecios] = useState<PreciosMapa>(DEFAULT_PRECIOS);
  const [tipoSesion, setTipoSesion] = useState<TipoSesion>(initialMode);
  const [cantidadJugadores, setCantidadJugadores] = useState<number>(initialPlayers);
  const [playersInput, setPlayersInput] = useState<string>(String(initialPlayers));
  const [dorsales, setDorsales] = useState<string>('');
  const [colorEquipacion, setColorEquipacion] = useState<string>('');

  const [deporte, setDeporte] = useState<Deporte>('Fútbol');
  const [fechaPartido, setFechaPartido] = useState<string>('');
  const [horaPartido, setHoraPartido] = useState<string>('');
  const [campo, setCampo] = useState<string>('');
  const [localidad, setLocalidad] = useState<string>('');
  const [equipo, setEquipo] = useState<string>('');
  const [rival, setRival] = useState<string>('');
  const [categoria, setCategoria] = useState<string>('');

  const [nombreContacto, setNombreContacto] = useState<string>('');
  const [instagram, setInstagram] = useState<string>('');
  const [whatsapp, setWhatsapp] = useState<string>('');
  const [notasCliente, setNotasCliente] = useState<string>('');
  const [advanceRivalMode, setAdvanceRivalMode] = useState<boolean>(false);

  const [submitting, setSubmitting] = useState<boolean>(false);

  useEffect(() => {
    fetchPreciosConfig().then(setPrecios);
  }, []);

  useEffect(() => {
    const nextMode = parseTipoParam(tipoParam);
    const nextPlayers = getDefaultPlayersForMode(nextMode);
    setTipoSesion(nextMode);
    setCantidadJugadores(nextPlayers);
    setPlayersInput(String(nextPlayers));
  }, [tipoParam]);

  const handleSelectModality = (nextMode: TipoSesion) => {
    setTipoSesion(nextMode);
    let nextPlayers = cantidadJugadores;
    if (nextMode === 'equipo') {
      nextPlayers = 1;
    } else if (nextMode === 'grupo_reducido') {
      nextPlayers = cantidadJugadores < 10 ? 10 : cantidadJugadores;
    } else {
      nextPlayers = cantidadJugadores < 1 || cantidadJugadores > 9 ? 1 : cantidadJugadores;
    }
    setCantidadJugadores(nextPlayers);
    setPlayersInput(String(nextPlayers));
  };

  const minPlayers = tipoSesion === 'grupo_reducido' ? 10 : 1;
  const maxPlayers = tipoSesion === 'individual' ? 9 : 25;

  const updatePlayers = (val: number) => {
    const clamped = Math.max(minPlayers, Math.min(maxPlayers, val));
    setCantidadJugadores(clamped);
    setPlayersInput(String(clamped));
  };

  const precioEstimado = useMemo(() => {
    if (tipoSesion === 'equipo') return precios.equipo;
    const safePlayers = Math.max(0, cantidadJugadores);
    if (tipoSesion === 'grupo_reducido') return safePlayers * precios.grupo_reducido;
    return safePlayers * precios.individual;
  }, [tipoSesion, cantidadJugadores, precios]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!fechaPartido || !horaPartido || !campo.trim() || !localidad.trim() || !equipo.trim()) {
      showToast('Por favor, completa todos los datos obligatorios del partido.', 'warning');
      return;
    }

    if (tipoSesion !== 'equipo') {
      if (!dorsales.trim() || !colorEquipacion.trim()) {
        showToast(
          'Indica los dorsales y el color de la equipación para localizaros en el campo.',
          'warning'
        );
        return;
      }
      if (tipoSesion === 'grupo_reducido' && cantidadJugadores < 10) {
        showToast('El Grupo Reducido requiere un mínimo de 10 jugadores.', 'warning');
        return;
      }
      if (tipoSesion === 'grupo_reducido' && cantidadJugadores > maxPlayers) {
        showToast(
          'El Grupo Reducido admite un máximo de 25 jugadores (o elige Pack Equipo Completo).',
          'warning'
        );
        return;
      }
      if (tipoSesion === 'individual' && (cantidadJugadores < 1 || cantidadJugadores > 9)) {
        showToast('Para Jugador Individual elige entre 1 y 9 jugadores.', 'warning');
        return;
      }
    }

    const cleanIg = normalizeInstagram(instagram);
    const digitsPhone = whatsapp.replace(/\D/g, '');

    if (!nombreContacto.trim() || !cleanIg || digitsPhone.length < 9) {
      showToast(
        'Revisa tus datos de contacto (nombre, usuario de Instagram y teléfono WhatsApp válido).',
        'warning'
      );
      return;
    }

    const payload: SolicitudInsert = {
      tipo_sesion: tipoSesion,
      cantidad_jugadores: tipoSesion === 'equipo' ? 1 : cantidadJugadores,
      precio_estimado: precioEstimado,
      deporte,
      fecha_partido: fechaPartido,
      hora_partido: horaPartido,
      campo: campo.trim(),
      localidad: localidad.trim(),
      equipo: equipo.trim(),
      rival: rival.trim() ? rival.trim() : null,
      categoria: categoria.trim() ? categoria.trim() : null,
      dorsales: tipoSesion === 'equipo' ? null : dorsales.trim(),
      color_equipacion: tipoSesion === 'equipo' ? null : colorEquipacion.trim(),
      nombre_contacto: nombreContacto.trim(),
      instagram: cleanIg,
      whatsapp: whatsapp.trim(),
      notas_cliente: notasCliente.trim() ? notasCliente.trim() : null,
      estado: 'pendiente',
    };

    setSubmitting(true);
    try {
      const { error } = await supabase.from('solicitudes').insert(payload);

      if (error) {
        showToast(`No se pudo enviar la solicitud: ${error.message}`, 'error');
        setSubmitting(false);
        return;
      }

      navigate('/confirmacion', { state: { solicitud: payload } });
    } catch {
      showToast('Error de red al enviar la solicitud. Inténtalo de nuevo.', 'error');
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen w-full flex flex-col items-center px-page-margin py-gutter-xl bg-surface text-on-surface">
      <div className="cine-backdrop" aria-hidden="true" />
      <div className="relative z-10 w-full max-w-md flex flex-col gap-section">
        {/* Cabecera: Enlace de vuelta, logo centrado MMD Visuals, título y subtítulo */}
        <header className="flex flex-col items-center text-center gap-gutter-md pt-gutter-sm">
          <div className="w-full flex justify-start">
            <Link
              to="/"
              className="inline-flex items-center gap-gutter-xs font-label text-label-sm uppercase text-on-surface-muted hover:text-primary transition-colors"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Volver al inicio</span>
            </Link>
          </div>
          <div className="flex flex-col items-center gap-gutter-xs">
            <Link to="/" aria-label="Volver al inicio de MMD Visuals">
              <img
                src="/logo.png"
                alt="MMD Visuals"
                className="h-20 w-auto object-contain select-none"
              />
            </Link>
            <span className="font-mono text-label-sm text-on-surface-muted">@mmdvisuals_</span>
          </div>

          <div className="flex flex-col items-center gap-gutter-xs">
            <h1 className="font-sf font-bold text-4xl sm:text-5xl leading-[1.02] tracking-[-0.04em] text-on-surface text-balance">
              Solicita cobertura para tu <span className="text-gradient">partido.</span>
            </h1>
            <p className="font-body text-body-md text-on-surface-muted text-pretty max-w-prose">
              Rellena los datos y te confirmaré disponibilidad por WhatsApp
            </p>
          </div>
        </header>

        {/* Formulario principal */}
        <main className="flex flex-col gap-gutter-xl">
          <WeekendConfirmedMatchesSection
            isActiveMode={advanceRivalMode}
            onModeChange={setAdvanceRivalMode}
          />

          {!advanceRivalMode && (
            <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-xl" noValidate>
            {/* 1. Selector visual de 3 tarjetas clicables para elegir modalidad */}
            <section className="scene-in flex flex-col gap-gutter-md" aria-labelledby="modality-heading">
              <h2
                id="modality-heading"
                className="font-headline text-headline-md uppercase text-on-surface"
              >
                Elige modalidad
              </h2>

              <div className="grid grid-cols-1 gap-gutter-md">
                {/* Tarjeta 1: Equipo Completo */}
                <button
                  type="button"
                  aria-pressed={tipoSesion === 'equipo'}
                  onClick={() => handleSelectModality('equipo')}
                  className={`text-left rounded-lg p-gutter-lg flex flex-col gap-gutter-sm border transition-colors duration-state-change ease-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                    tipoSesion === 'equipo'
                      ? 'bg-primary-tint border-primary text-on-surface-card'
                      : 'bg-surface-card border-outline text-on-surface-card hover:border-outline-strong'
                  }`}
                >
                  <div className="flex items-center justify-between gap-gutter-sm w-full">
                    <span className="px-gutter-sm py-gutter-xs bg-primary text-on-primary rounded-sm font-label text-label-sm uppercase">
                      Prioridad Máxima
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-gutter-sm w-full">
                    <div className="flex flex-col gap-0.5">
                      <h3 className="font-title text-title-sm text-on-surface">Equipo Completo</h3>
                      <p className="font-body text-body-sm text-on-surface-muted">
                        Cobertura integral de todo el equipo durante el partido
                      </p>
                    </div>
                    {tipoSesion === 'equipo' ? (
                      <CheckCircle2 className="w-5 h-5 text-primary shrink-0" aria-hidden="true" />
                    ) : (
                      <Circle
                        className="w-5 h-5 text-on-surface-muted shrink-0"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                </button>

                {/* Tarjeta 2: Grupo Reducido */}
                <button
                  type="button"
                  aria-pressed={tipoSesion === 'grupo_reducido'}
                  onClick={() => handleSelectModality('grupo_reducido')}
                  className={`text-left rounded-lg p-gutter-lg flex flex-col gap-gutter-sm border transition-colors duration-state-change ease-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                    tipoSesion === 'grupo_reducido'
                      ? 'bg-primary-tint border-primary text-on-surface-card'
                      : 'bg-surface-card border-outline text-on-surface-card hover:border-outline-strong'
                  }`}
                >
                  <div className="flex items-center justify-between gap-gutter-sm w-full">
                    <span className="px-gutter-sm py-gutter-xs bg-warning-tint text-on-warning-tint border border-warning-border rounded-sm font-label text-label-sm uppercase">
                      Prioridad Media
                    </span>
                  </div>
                  <div className="flex items-start justify-between gap-gutter-sm w-full">
                    <div className="flex flex-col gap-0.5">
                      <h3 className="font-title text-title-sm text-on-surface">Grupo Reducido</h3>
                      <p className="font-body text-body-sm text-on-surface-muted">
                        Mín. 10 jugadores del mismo equipo
                      </p>
                    </div>
                    {tipoSesion === 'grupo_reducido' ? (
                      <CheckCircle2 className="w-5 h-5 text-primary shrink-0" aria-hidden="true" />
                    ) : (
                      <Circle
                        className="w-5 h-5 text-on-surface-muted shrink-0"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                </button>

                {/* Tarjeta 3: Jugador Individual */}
                <button
                  type="button"
                  aria-pressed={tipoSesion === 'individual'}
                  onClick={() => handleSelectModality('individual')}
                  className={`text-left rounded-lg p-gutter-lg flex flex-col gap-gutter-sm border transition-colors duration-state-change ease-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                    tipoSesion === 'individual'
                      ? 'bg-primary-tint border-primary text-on-surface-card'
                      : 'bg-surface-card border-outline text-on-surface-card hover:border-outline-strong'
                  }`}
                >
                  <div className="flex items-center justify-between gap-gutter-sm w-full">
                    <span className="px-gutter-sm py-gutter-xs bg-surface-subtle text-on-surface-subtle border border-outline rounded-sm font-label text-label-sm uppercase">
                      Sujeto a ruta
                    </span>
                  </div>
                  <div className="flex items-start justify-between gap-gutter-sm w-full">
                    <div className="flex flex-col gap-0.5">
                      <h3 className="font-title text-title-sm text-on-surface">
                        Jugador Individual
                      </h3>
                      <p className="font-body text-body-sm text-on-surface-muted">
                        De 1 a 9 jugadores • Galería centrada en vuestros dorsales
                      </p>
                    </div>
                    {tipoSesion === 'individual' ? (
                      <CheckCircle2 className="w-5 h-5 text-primary shrink-0" aria-hidden="true" />
                    ) : (
                      <Circle
                        className="w-5 h-5 text-on-surface-muted shrink-0"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                </button>
              </div>

              {/* Aviso amable para modalidad individual según PRD */}
              {tipoSesion === 'individual' && (
                <div
                  role="note"
                  className="bg-surface-card border border-outline-strong rounded-lg p-gutter-md flex items-start gap-gutter-sm"
                >
                  <Info className="w-5 h-5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
                  <p className="font-body text-body-sm text-on-surface-subtle leading-relaxed">
                    Las sesiones individuales están sujetas a ruta. ¡Si os juntáis 10+ jugadores o el
                    equipo completo, tendréis prioridad!
                  </p>
                </div>
              )}
            </section>

            {/* 2. Bloque condicional "Datos del jugador / jugadores" */}
            {tipoSesion !== 'equipo' && (
              <section
                className="scene-in bg-primary-tint text-on-surface-card border border-primary-border rounded-lg p-gutter-lg flex flex-col gap-gutter-lg"
                aria-labelledby="players-heading"
              >
                <header className="flex items-center justify-between gap-gutter-sm">
                  <h2
                    id="players-heading"
                    className="font-headline text-headline-md uppercase text-on-primary-tint"
                  >
                    Datos del jugador / jugadores
                  </h2>
                  <Users className="w-5 h-5 text-primary shrink-0" aria-hidden="true" />
                </header>

                {/* Selector numérico de jugadores */}
                <div className="flex flex-col gap-gutter-xs">
                  <span
                    id="stp-players-label"
                    className="font-label text-label-sm text-on-surface-subtle uppercase"
                  >
                    Número de jugadores{' '}
                    {tipoSesion === 'grupo_reducido' ? '(mín. 10)' : '(1 a 9)'}
                  </span>
                  <div className="flex items-center justify-start gap-gutter-md">
                    <div
                      role="group"
                      aria-labelledby="stp-players-label"
                      className="flex items-center justify-between gap-gutter-sm bg-surface-card border border-outline rounded p-gutter-xs"
                    >
                      <button
                        type="button"
                        onClick={() => updatePlayers(cantidadJugadores - 1)}
                        disabled={cantidadJugadores <= minPlayers}
                        aria-label="Reducir número de jugadores"
                        className="w-10 h-10 rounded-sm bg-surface-subtle text-on-surface border border-outline inline-flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed transition-colors duration-state-change ease-state-change hover:border-primary hover:text-primary"
                      >
                        <Minus className="w-4 h-4" aria-hidden="true" />
                      </button>

                      <input
                        type="number"
                        inputMode="numeric"
                        min={minPlayers}
                        max={maxPlayers}
                        value={playersInput}
                        onChange={(e) => {
                          const raw = e.target.value;
                          setPlayersInput(raw);
                          if (raw.trim() === '') {
                            setCantidadJugadores(0);
                            return;
                          }
                          const parsed = parseInt(raw, 10);
                          if (!Number.isNaN(parsed)) setCantidadJugadores(parsed);
                        }}
                        aria-label="Número de jugadores"
                        className="w-12 bg-transparent border-0 text-center font-mono text-mono-md text-on-surface tabular-nums focus:outline-none p-0"
                      />

                      <button
                        type="button"
                        onClick={() => updatePlayers(cantidadJugadores + 1)}
                        disabled={cantidadJugadores >= maxPlayers}
                        aria-label="Aumentar número de jugadores"
                        className="w-10 h-10 rounded-sm bg-surface-subtle text-on-surface border border-outline inline-flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed hover:border-primary hover:text-primary transition-colors duration-state-change ease-state-change"
                      >
                        <Plus className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Dorsales */}
                <label className="flex flex-col gap-gutter-xs w-full">
                  <span className="font-label text-label-sm text-on-surface-subtle uppercase">
                    Dorsal o dorsales *
                  </span>
                  <input
                    type="text"
                    value={dorsales}
                    onChange={(e) => setDorsales(e.target.value)}
                    placeholder="Ej: 10 o 7, 10, 14"
                    required
                    className="w-full min-h-[44px] px-gutter-md py-gutter-sm bg-surface-card text-on-surface placeholder:text-on-surface-muted border border-outline rounded text-body-md focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-colors duration-state-change ease-state-change"
                  />
                </label>

                {/* Color de equipación */}
                <label className="flex flex-col gap-gutter-xs w-full">
                  <span className="font-label text-label-sm text-on-surface-subtle uppercase">
                    Color de equipación *
                  </span>
                  <input
                    type="text"
                    value={colorEquipacion}
                    onChange={(e) => setColorEquipacion(e.target.value)}
                    placeholder="Ej: Camiseta roja y pantalón blanco"
                    required
                    className="w-full min-h-[44px] px-gutter-md py-gutter-sm bg-surface-card text-on-surface placeholder:text-on-surface-muted border border-outline rounded text-body-md focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-colors duration-state-change ease-state-change"
                  />
                </label>
              </section>
            )}

            {/* 3. Bloque "Datos del partido" */}
            <section
              className="scene-in bg-surface-card text-on-surface-card border border-outline rounded-lg p-gutter-lg flex flex-col gap-gutter-lg"
              aria-labelledby="match-heading"
            >
              <header className="flex items-center justify-between gap-gutter-sm">
                <h2
                  id="match-heading"
                  className="font-headline text-headline-md uppercase text-on-surface"
                >
                  Datos del partido
                </h2>
                <Trophy className="w-5 h-5 text-on-surface-muted shrink-0" aria-hidden="true" />
              </header>

              {/* Selector de deporte */}
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-on-surface-subtle uppercase">
                  Deporte
                </span>
                <div
                  className="grid grid-cols-2 sm:grid-cols-4 gap-gutter-sm"
                  role="group"
                  aria-label="Selector de deporte"
                >
                  {DEPORTES.map((item) => {
                    const active = deporte === item;
                    return (
                      <button
                        key={item}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setDeporte(item)}
                        className={`min-h-[40px] px-gutter-sm py-gutter-xs rounded font-label text-label-sm uppercase inline-flex items-center justify-center transition-colors duration-state-change ease-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                          active
                            ? 'bg-primary text-on-primary'
                            : 'bg-surface-subtle text-on-surface-subtle border border-outline hover:border-outline-strong hover:text-on-surface'
                        }`}
                      >
                        {item}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Fecha y Hora */}
              <div className="grid grid-cols-2 gap-gutter-md">
                <label className="flex flex-col gap-gutter-xs w-full">
                  <span className="font-label text-label-sm text-on-surface-subtle uppercase">
                    Fecha *
                  </span>
                  <input
                    type="date"
                    value={fechaPartido}
                    onChange={(e) => setFechaPartido(e.target.value)}
                    required
                    className="w-full min-h-[44px] px-gutter-md py-gutter-sm bg-surface-subtle text-on-surface border border-outline rounded text-body-md focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-colors duration-state-change ease-state-change"
                  />
                </label>

                <label className="flex flex-col gap-gutter-xs w-full">
                  <span className="font-label text-label-sm text-on-surface-subtle uppercase">
                    Hora *
                  </span>
                  <input
                    type="time"
                    value={horaPartido}
                    onChange={(e) => setHoraPartido(e.target.value)}
                    required
                    className="w-full min-h-[44px] px-gutter-md py-gutter-sm bg-surface-subtle text-on-surface border border-outline rounded text-body-md focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-colors duration-state-change ease-state-change"
                  />
                </label>
              </div>

              {/* Campo / Pabellón */}
              <label className="flex flex-col gap-gutter-xs w-full">
                <span className="font-label text-label-sm text-on-surface-subtle uppercase">
                  Nombre del campo / pabellón *
                </span>
                <input
                  type="text"
                  value={campo}
                  onChange={(e) => setCampo(e.target.value)}
                  placeholder="Ej: Polideportivo Municipal"
                  required
                  className="w-full min-h-[44px] px-gutter-md py-gutter-sm bg-surface-subtle text-on-surface placeholder:text-on-surface-muted border border-outline rounded text-body-md focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-colors duration-state-change ease-state-change"
                />
              </label>

              {/* Localidad */}
              <label className="flex flex-col gap-gutter-xs w-full">
                <span className="font-label text-label-sm text-on-surface-subtle uppercase">
                  Localidad *
                </span>
                <input
                  type="text"
                  value={localidad}
                  onChange={(e) => setLocalidad(e.target.value)}
                  placeholder="Ej: Valencia, Paterna, Torrent..."
                  required
                  className="w-full min-h-[44px] px-gutter-md py-gutter-sm bg-surface-subtle text-on-surface placeholder:text-on-surface-muted border border-outline rounded text-body-md focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-colors duration-state-change ease-state-change"
                />
              </label>

              {/* Tu equipo y Rival */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                <label className="flex flex-col gap-gutter-xs w-full">
                  <span className="font-label text-label-sm text-on-surface-subtle uppercase">
                    Tu equipo *
                  </span>
                  <input
                    type="text"
                    value={equipo}
                    onChange={(e) => setEquipo(e.target.value)}
                    placeholder="Ej: Rayo B"
                    required
                    className="w-full min-h-[44px] px-gutter-md py-gutter-sm bg-surface-subtle text-on-surface placeholder:text-on-surface-muted border border-outline rounded text-body-md focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-colors duration-state-change ease-state-change"
                  />
                </label>

                <label className="flex flex-col gap-gutter-xs w-full">
                  <span className="font-label text-label-sm text-on-surface-subtle uppercase">
                    Rival <span className="text-on-surface-muted">(opcional)</span>
                  </span>
                  <input
                    type="text"
                    value={rival}
                    onChange={(e) => setRival(e.target.value)}
                    placeholder="Ej: Atlético C"
                    className="w-full min-h-[44px] px-gutter-md py-gutter-sm bg-surface-subtle text-on-surface placeholder:text-on-surface-muted border border-outline rounded text-body-md focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-colors duration-state-change ease-state-change"
                  />
                </label>
              </div>

              {/* Categoría (opcional) */}
              <label className="flex flex-col gap-gutter-xs w-full">
                <span className="font-label text-label-sm text-on-surface-subtle uppercase">
                  Categoría <span className="text-on-surface-muted">(opcional)</span>
                </span>
                <input
                  type="text"
                  value={categoria}
                  onChange={(e) => setCategoria(e.target.value)}
                  placeholder="Ej: Juvenil División de Honor, Senior, Cadete..."
                  className="w-full min-h-[44px] px-gutter-md py-gutter-sm bg-surface-subtle text-on-surface placeholder:text-on-surface-muted border border-outline rounded text-body-md focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-colors duration-state-change ease-state-change"
                />
              </label>
            </section>

            {/* 4. Bloque "Contacto" */}
            <section
              className="scene-in bg-surface-card text-on-surface-card border border-outline rounded-lg p-gutter-lg flex flex-col gap-gutter-lg"
              aria-labelledby="contact-heading"
            >
              <header className="flex items-center justify-between gap-gutter-sm">
                <h2
                  id="contact-heading"
                  className="font-headline text-headline-md uppercase text-on-surface"
                >
                  Contacto
                </h2>
                <MessageSquare
                  className="w-5 h-5 text-on-surface-muted shrink-0"
                  aria-hidden="true"
                />
              </header>

              {/* Nombre completo */}
              <label className="flex flex-col gap-gutter-xs w-full">
                <span className="font-label text-label-sm text-on-surface-subtle uppercase">
                  Nombre *
                </span>
                <input
                  type="text"
                  value={nombreContacto}
                  onChange={(e) => setNombreContacto(e.target.value)}
                  placeholder="Tu nombre y apellidos"
                  required
                  className="w-full min-h-[44px] px-gutter-md py-gutter-sm bg-surface-subtle text-on-surface placeholder:text-on-surface-muted border border-outline rounded text-body-md focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-colors duration-state-change ease-state-change"
                />
              </label>

              {/* Usuario de Instagram (@) */}
              <label className="flex flex-col gap-gutter-xs w-full">
                <span className="font-label text-label-sm text-on-surface-subtle uppercase">
                  Usuario de Instagram *
                </span>
                <div className="relative flex items-center w-full">
                  <span
                    className="absolute left-gutter-md font-mono text-mono-md text-primary select-none"
                    aria-hidden="true"
                  >
                    @
                  </span>
                  <input
                    type="text"
                    value={instagram.replace(/^@+/, '')}
                    onChange={(e) => setInstagram(e.target.value.replace(/^@+/, ''))}
                    placeholder="tuusuario"
                    required
                    className="w-full min-h-[44px] pl-8 pr-gutter-md py-gutter-sm bg-surface-subtle text-on-surface placeholder:text-on-surface-muted border border-outline rounded text-body-md focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-colors duration-state-change ease-state-change"
                  />
                </div>
              </label>

              {/* Teléfono WhatsApp */}
              <label className="flex flex-col gap-gutter-xs w-full">
                <span className="font-label text-label-sm text-on-surface-subtle uppercase">
                  Teléfono WhatsApp *
                </span>
                <div className="relative flex items-center w-full">
                  <Phone
                    className="w-4 h-4 absolute left-gutter-md text-on-surface-muted select-none"
                    aria-hidden="true"
                  />
                  <input
                    type="tel"
                    inputMode="tel"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="+34 600 000 000"
                    required
                    className="w-full min-h-[44px] pl-10 pr-gutter-md py-gutter-sm bg-surface-subtle text-on-surface placeholder:text-on-surface-muted border border-outline rounded text-body-md tabular-nums focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-colors duration-state-change ease-state-change"
                  />
                </div>
              </label>

              {/* Notas adicionales opcionales */}
              <label className="flex flex-col gap-gutter-xs w-full">
                <span className="font-label text-label-sm text-on-surface-subtle uppercase">
                  Notas adicionales <span className="text-on-surface-muted">(opcional)</span>
                </span>
                <textarea
                  rows={2}
                  value={notasCliente}
                  onChange={(e) => setNotasCliente(e.target.value)}
                  placeholder="Comentarios sobre acceso al campo, torneo especial, etc."
                  className="w-full px-gutter-md py-gutter-sm bg-surface-subtle text-on-surface placeholder:text-on-surface-muted border border-outline rounded text-body-md focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-colors duration-state-change ease-state-change resize-none"
                />
              </label>
            </section>

            {/* Botón CTA destacado */}
            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[52px] px-gutter-xl py-gutter-md bg-cta text-on-cta rounded-full shadow-[0_12px_36px_-12px_rgba(204,255,0,0.45)] font-label text-label-lg inline-flex items-center justify-center gap-gutter-sm transition-colors duration-state-change ease-state-change hover:bg-primary hover:text-on-primary active:scale-[0.97] disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                  <span>Enviando solicitud...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" aria-hidden="true" />
                  <span>Enviar solicitud de partido</span>
                </>
              )}
            </button>
          </form>
          )}
        </main>

        {/* Pie discreto con acceso privado para fotógrafos */}
        <footer className="pt-gutter-sm pb-gutter-md flex items-center justify-between text-on-surface-muted border-t border-outline">
          <a
            href="https://www.instagram.com/mmdvisuals_/"
            target="_blank"
            rel="noopener noreferrer"
            className="font-mono text-label-sm hover:text-primary transition-colors"
          >
            @mmdvisuals_
          </a>
          <Link
            to="/admin"
            className="inline-flex items-center gap-1 font-label text-label-sm text-on-surface-muted hover:text-on-surface transition-colors"
          >
            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Panel equipo</span>
          </Link>
        </footer>
      </div>
    </div>
  );
}
