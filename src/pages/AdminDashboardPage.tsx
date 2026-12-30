import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarCheck2,
  Camera,
  Euro,
  ExternalLink,
  Inbox,
  LogOut,
  RefreshCw,
} from 'lucide-react';
import { supabase, syncGoogleCalendar } from '../lib/supabase';
import {
  detectScheduleConflicts,
  formatEuros,
  isCurrentMonth,
  isWithinNext7Days,
} from '../lib/utils';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { MatchCard, type DashboardTabKey } from '../components/MatchCard';
import { PaymentsTab, type LinkedIndividualPaymentItem } from '../components/PaymentsTab';
import {
  WhatsAppConfirmModal,
  type WhatsAppModalTarget,
} from '../components/WhatsAppConfirmModal';
import type {
  MetodoPago,
  Solicitud,
  SolicitudIndividualPartido,
} from '../types/database';

export function AdminDashboardPage() {
  const { user, photographerName, signOut } = useAuth();
  const { showToast } = useToast();

  const [solicitudes, setSolicitudes] = useState<Solicitud[]>([]);
  const [individualRequests, setIndividualRequests] = useState<SolicitudIndividualPartido[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [whatsappTarget, setWhatsappTarget] = useState<WhatsAppModalTarget | null>(null);

  const [activeTab, setActiveTab] = useState<DashboardTabKey>('pendientes');
  // Por defecto activo en 'mine' (Mis partidos) para Agenda, Edición, Pagos e Historial
  const [ownerFilter, setOwnerFilter] = useState<'mine' | 'all'>('mine');

  const fetchSolicitudes = useCallback(
    async (silent = false) => {
      if (!silent) setRefreshing(true);
      const [mainRes, extrasRes] = await Promise.all([
        supabase
          .from('solicitudes')
          .select('*')
          .order('created_at', { ascending: false }),
        supabase
          .from('solicitudes_individuales_partido')
          .select('*')
          .order('created_at', { ascending: true }),
      ]);

      if (mainRes.error) {
        showToast(`Error al cargar solicitudes: ${mainRes.error.message}`, 'error');
      } else {
        setSolicitudes((mainRes.data as Solicitud[]) ?? []);
      }

      if (extrasRes.error) {
        showToast(
          `Error al cargar solicitudes individuales: ${extrasRes.error.message}`,
          'error'
        );
      } else {
        setIndividualRequests((extrasRes.data as SolicitudIndividualPartido[]) ?? []);
      }

      setLoading(false);
      setRefreshing(false);
    },
    [showToast]
  );

  useEffect(() => {
    fetchSolicitudes();

    const channel = supabase
      .channel('solicitudes-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'solicitudes' },
        () => {
          fetchSolicitudes(true);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'solicitudes_individuales_partido' },
        () => {
          fetchSolicitudes(true);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchSolicitudes]);

  // Filtro multi-fotógrafo:
  // En Pendientes siempre muestra TODAS (bandeja compartida); en el resto aplica Mis partidos | Todos
  const matchesByOwner = useCallback(
    (list: Solicitud[]) => {
      if (ownerFilter === 'all' || !user) return list;
      return list.filter((s) => s.fotografo_id === user.id);
    },
    [ownerFilter, user]
  );

  // Mapa global de conflictos (< 90 min misma fecha entre pendientes y confirmados)
  const conflictsMap = useMemo(() => detectScheduleConflicts(solicitudes), [solicitudes]);

  // Agrupación de solicitudes individuales / jugador rival por partido_id
  const extrasByPartidoMap = useMemo(() => {
    const map = new Map<string, SolicitudIndividualPartido[]>();
    for (const req of individualRequests) {
      const list = map.get(req.partido_id) ?? [];
      list.push(req);
      map.set(req.partido_id, list);
    }
    return map;
  }, [individualRequests]);

  const solicitudesById = useMemo(() => {
    const map = new Map<string, Solicitud>();
    for (const s of solicitudes) {
      map.set(s.id, s);
    }
    return map;
  }, [solicitudes]);

  // Listas por pestaña con ordenación exacta del PRD
  const pendientesList = useMemo(() => {
    return solicitudes
      .filter((s) => s.estado === 'pendiente')
      .sort((a, b) => {
        const priceDiff = Number(b.precio_estimado) - Number(a.precio_estimado);
        if (priceDiff !== 0) return priceDiff;
        const dateDiff = a.fecha_partido.localeCompare(b.fecha_partido);
        if (dateDiff !== 0) return dateDiff;
        return a.hora_partido.localeCompare(b.hora_partido);
      });
  }, [solicitudes]);

  const confirmadosList = useMemo(() => {
    const base = solicitudes.filter((s) => s.estado === 'confirmado');
    return matchesByOwner(base).sort(
      (a, b) =>
        a.fecha_partido.localeCompare(b.fecha_partido) ||
        a.hora_partido.localeCompare(b.hora_partido)
    );
  }, [solicitudes, matchesByOwner]);

  const entregarList = useMemo(() => {
    const base = solicitudes.filter((s) => s.estado === 'editando');
    return matchesByOwner(base).sort(
      (a, b) =>
        a.fecha_partido.localeCompare(b.fecha_partido) ||
        a.hora_partido.localeCompare(b.hora_partido)
    );
  }, [solicitudes, matchesByOwner]);

  const pagosScopedList = useMemo(() => {
    // En Pagos filtramos por fotógrafo cuando ownerFilter === 'mine' (para partidos asignados),
    // manteniendo visibilidad sobre todos si selecciona 'all'
    if (ownerFilter === 'all' || !user) return solicitudes;
    return solicitudes.filter((s) => s.fotografo_id === user.id);
  }, [solicitudes, ownerFilter, user]);

  const pagosScopedExtras = useMemo<LinkedIndividualPaymentItem[]>(() => {
    const scopedIds = new Set(pagosScopedList.map((s) => s.id));
    const items: LinkedIndividualPaymentItem[] = [];
    for (const req of individualRequests) {
      if (!scopedIds.has(req.partido_id)) continue;
      const partido = solicitudesById.get(req.partido_id);
      if (!partido || partido.estado === 'rechazado') continue;
      items.push({ request: req, partido });
    }
    return items;
  }, [individualRequests, pagosScopedList, solicitudesById]);

  const pagosPendingExtrasValidation = useMemo(() => {
    const pending = pagosScopedExtras.filter(
      (item) => item.request.estado_revision === 'pendiente'
    );
    return {
      count: pending.length,
      amount: pending.reduce((sum, item) => sum + Number(item.request.precio_interno ?? 6), 0),
    };
  }, [pagosScopedExtras]);

  const pagosPendientesCount = useMemo(() => {
    const mainPending = pagosScopedList.filter((s) => s.estado !== 'rechazado' && !s.pagado).length;
    const extrasPending = pagosScopedExtras.filter(
      (item) => item.request.estado_revision === 'confirmado' && !item.request.pagado
    ).length;
    return mainPending + extrasPending;
  }, [pagosScopedList, pagosScopedExtras]);

  const historialList = useMemo(() => {
    const base = solicitudes.filter(
      (s) => s.estado === 'entregado' || s.estado === 'rechazado'
    );
    const filtered =
      ownerFilter === 'all' || !user
        ? base
        : base.filter((s) => s.fotografo_id === user.id || (s.estado === 'rechazado' && !s.fotografo_id));

    return filtered.sort(
      (a, b) =>
        b.fecha_partido.localeCompare(a.fecha_partido) ||
        b.hora_partido.localeCompare(a.hora_partido)
    );
  }, [solicitudes, ownerFilter, user]);

  // 3 KPIs Superiores del Dashboard según PRD 4.D.2
  const kpiPendientes = pendientesList.length;

  const kpiConfirmadosSemana = useMemo(() => {
    const base = solicitudes.filter(
      (s) => s.estado === 'confirmado' && isWithinNext7Days(s.fecha_partido)
    );
    return matchesByOwner(base).length;
  }, [solicitudes, matchesByOwner]);

  const kpiIngresosPrevistosMes = useMemo(() => {
    const base = matchesByOwner(
      solicitudes.filter(
        (s) =>
          (s.estado === 'confirmado' ||
            s.estado === 'editando' ||
            s.estado === 'entregado') &&
          isCurrentMonth(s.fecha_partido)
      )
    );
    const mainSum = base.reduce((sum, s) => sum + Number(s.precio_estimado || 0), 0);
    // Sumar importe de solicitudes individuales/rivales SOLO cuando estén validadas ('confirmado')
    const confirmedExtrasSum = base.reduce((acc, s) => {
      const extras = extrasByPartidoMap.get(s.id) ?? [];
      return (
        acc +
        extras
          .filter((r) => r.estado_revision === 'confirmado')
          .reduce((sub, r) => sub + Number(r.precio_interno ?? 6), 0)
      );
    }, 0);
    return mainSum + confirmedExtrasSum;
  }, [solicitudes, matchesByOwner, extrasByPartidoMap]);

  const kpiExtrasPendientesMes = useMemo(() => {
    const base = matchesByOwner(
      solicitudes.filter(
        (s) =>
          (s.estado === 'confirmado' ||
            s.estado === 'editando' ||
            s.estado === 'entregado') &&
          isCurrentMonth(s.fecha_partido)
      )
    );
    let count = 0;
    let amount = 0;
    for (const s of base) {
      const extras = extrasByPartidoMap.get(s.id) ?? [];
      for (const r of extras) {
        if (r.estado_revision === 'pendiente') {
          count += 1;
          amount += Number(r.precio_interno ?? 6);
        }
      }
    }
    return { count, amount };
  }, [solicitudes, matchesByOwner, extrasByPartidoMap]);

  // Acciones de gestión de estado
  const handleAccept = async (solicitud: Solicitud) => {
    if (!user) return;
    setBusyId(solicitud.id);

    const assignedName =
      (typeof user.user_metadata?.nombre === 'string' && user.user_metadata.nombre.trim()) ||
      user.email?.split('@')[0] ||
      photographerName;

    const { error } = await supabase
      .from('solicitudes')
      .update({
        estado: 'confirmado',
        fotografo_id: user.id,
        fotografo_asignado: assignedName,
      })
      .eq('id', solicitud.id);

    if (error) {
      showToast(`No se pudo confirmar el partido: ${error.message}`, 'error');
      setBusyId(null);
      return;
    }

    // Sincronización automática con Google Calendar (no bloqueante)
    const calResult = await syncGoogleCalendar('create', solicitud.id);
    await fetchSolicitudes(true);
    setBusyId(null);

    if (calResult.synced) {
      showToast(
        `Partido confirmado para ${assignedName} y añadido a Google Calendar.`,
        'success'
      );
    } else {
      showToast(
        calResult.warning ??
          `Partido confirmado para ${assignedName} (Google Calendar pendiente de configurar).`,
        'info'
      );
    }
  };

  const handleRejectOrCancel = async (solicitud: Solicitud) => {
    setBusyId(solicitud.id);
    const hadCalendarEvent = Boolean(solicitud.google_event_id);

    if (hadCalendarEvent) {
      await syncGoogleCalendar('delete', solicitud.id);
    }

    const { error } = await supabase
      .from('solicitudes')
      .update({
        estado: 'rechazado',
        google_event_id: null,
      })
      .eq('id', solicitud.id);

    if (error) {
      showToast(`No se pudo actualizar la solicitud: ${error.message}`, 'error');
      setBusyId(null);
      return;
    }

    await fetchSolicitudes(true);
    setBusyId(null);
    showToast(
      hadCalendarEvent
        ? 'Partido cancelado y evento eliminado de Calendar.'
        : 'Solicitud marcada como rechazada.',
      'info'
    );
  };

  const handleMarkPhotographed = async (solicitud: Solicitud) => {
    setBusyId(solicitud.id);
    const { error } = await supabase
      .from('solicitudes')
      .update({ estado: 'editando' })
      .eq('id', solicitud.id);

    if (error) {
      showToast(`Error al pasar a edición: ${error.message}`, 'error');
    } else {
      await fetchSolicitudes(true);
      showToast('Partido movido a "Por Editar / Entregar".', 'success');
    }
    setBusyId(null);
  };

  const handleMarkDelivered = async (solicitud: Solicitud) => {
    setBusyId(solicitud.id);
    const { error } = await supabase
      .from('solicitudes')
      .update({ estado: 'entregado' })
      .eq('id', solicitud.id);

    if (error) {
      showToast(`Error al marcar como entregado: ${error.message}`, 'error');
    } else {
      await fetchSolicitudes(true);
      showToast('Galería marcada como entregada. Movido a Historial.', 'success');
    }
    setBusyId(null);
  };

  // Acciones de Pagos
  const handleUpdatePrice = async (id: string, nuevoPrecio: number) => {
    setBusyId(id);
    const { error } = await supabase
      .from('solicitudes')
      .update({ precio_estimado: nuevoPrecio })
      .eq('id', id);

    if (error) {
      showToast(`Error al actualizar el importe: ${error.message}`, 'error');
    } else {
      await fetchSolicitudes(true);
      showToast(`Importe actualizado a ${formatEuros(nuevoPrecio)}€.`, 'success');
    }
    setBusyId(null);
  };

  const handleConfirmPayment = async (
    id: string,
    metodo: MetodoPago,
    importeConfirmado: number
  ) => {
    setBusyId(id);
    const { error } = await supabase
      .from('solicitudes')
      .update({
        pagado: true,
        metodo_pago: metodo,
        precio_estimado: importeConfirmado,
        fecha_pago: new Date().toISOString(),
      })
      .eq('id', id);

    if (error) {
      showToast(`Error al confirmar el pago: ${error.message}`, 'error');
    } else {
      await fetchSolicitudes(true);
      showToast(
        `Pago de ${formatEuros(importeConfirmado)}€ registrado (${metodo.toUpperCase()}).`,
        'success'
      );
    }
    setBusyId(null);
  };

  const handleRevertPayment = async (id: string) => {
    setBusyId(id);
    const { error } = await supabase
      .from('solicitudes')
      .update({
        pagado: false,
        metodo_pago: null,
        fecha_pago: null,
      })
      .eq('id', id);

    if (error) {
      showToast(`Error al revertir el pago: ${error.message}`, 'error');
    } else {
      await fetchSolicitudes(true);
      showToast('Pago devuelto a estado pendiente.', 'info');
    }
    setBusyId(null);
  };

  // Acciones para solicitudes individuales / jugador rival (nunca alteran la reserva principal)
  const handleValidateIndividual = async (req: SolicitudIndividualPartido) => {
    setBusyId(req.id);
    const { error } = await supabase
      .from('solicitudes_individuales_partido')
      .update({ estado_revision: 'confirmado' })
      .eq('id', req.id);

    if (error) {
      showToast(`Error al validar solicitud individual: ${error.message}`, 'error');
    } else {
      await fetchSolicitudes(true);
      showToast(
        `Dorsal #${req.dorsal} (${req.nombre_o_apodo}) validado y sumado a ingresos previstos.`,
        'success'
      );
    }
    setBusyId(null);
  };

  const handleRejectIndividual = async (req: SolicitudIndividualPartido) => {
    setBusyId(req.id);
    const { error } = await supabase
      .from('solicitudes_individuales_partido')
      .update({ estado_revision: 'rechazado' })
      .eq('id', req.id);

    if (error) {
      showToast(`Error al descartar solicitud individual: ${error.message}`, 'error');
    } else {
      await fetchSolicitudes(true);
      showToast(`Dorsal #${req.dorsal} descartado (el partido principal sigue intacto).`, 'info');
    }
    setBusyId(null);
  };

  const handleRestoreIndividual = async (req: SolicitudIndividualPartido) => {
    setBusyId(req.id);
    const { error } = await supabase
      .from('solicitudes_individuales_partido')
      .update({ estado_revision: 'pendiente' })
      .eq('id', req.id);

    if (error) {
      showToast(`Error al reactivar solicitud individual: ${error.message}`, 'error');
    } else {
      await fetchSolicitudes(true);
      showToast(`Dorsal #${req.dorsal} devuelto a pendiente de validación.`, 'info');
    }
    setBusyId(null);
  };

  const handleUpdateIndividualPrice = async (id: string, nuevoPrecio: number) => {
    setBusyId(id);
    const { error } = await supabase
      .from('solicitudes_individuales_partido')
      .update({ precio_interno: nuevoPrecio })
      .eq('id', id);

    if (error) {
      showToast(`Error al actualizar el importe extra: ${error.message}`, 'error');
    } else {
      await fetchSolicitudes(true);
      showToast(`Importe extra actualizado a ${formatEuros(nuevoPrecio)}€.`, 'success');
    }
    setBusyId(null);
  };

  const handleConfirmIndividualPayment = async (
    id: string,
    metodo: MetodoPago,
    importeConfirmado: number
  ) => {
    setBusyId(id);
    const { error } = await supabase
      .from('solicitudes_individuales_partido')
      .update({
        pagado: true,
        metodo_pago: metodo,
        precio_interno: importeConfirmado,
        fecha_pago: new Date().toISOString(),
      })
      .eq('id', id);

    if (error) {
      showToast(`Error al registrar el pago extra: ${error.message}`, 'error');
    } else {
      await fetchSolicitudes(true);
      showToast(
        `Cobro extra de ${formatEuros(importeConfirmado)}€ registrado (${metodo.toUpperCase()}).`,
        'success'
      );
    }
    setBusyId(null);
  };

  const handleRevertIndividualPayment = async (id: string) => {
    setBusyId(id);
    const { error } = await supabase
      .from('solicitudes_individuales_partido')
      .update({
        pagado: false,
        metodo_pago: null,
        fecha_pago: null,
      })
      .eq('id', id);

    if (error) {
      showToast(`Error al revertir el pago extra: ${error.message}`, 'error');
    } else {
      await fetchSolicitudes(true);
      showToast('Cobro extra devuelto a pendiente.', 'info');
    }
    setBusyId(null);
  };

  return (
    <div className="min-h-screen w-full flex flex-col bg-surface text-on-surface">
      {/* Barra superior */}
      <header className="w-full border-b border-outline bg-surface sticky top-0 z-20">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-gutter-md flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-md">
            <Link to="/admin" className="inline-flex items-center gap-gutter-sm shrink-0">
              <span className="h-10 w-10 overflow-hidden flex items-center justify-center shrink-0">
                <img
                  src="/logo.png"
                  alt="MMD Visuals"
                  className="h-full w-full object-contain scale-[1.45] select-none block"
                />
              </span>
              <span className="font-title text-title-sm text-on-surface tracking-wide">
                MMD Visuals
              </span>
            </Link>
            <span className="text-outline-strong hidden sm:inline" aria-hidden="true">
              /
            </span>
            <h1 className="font-headline text-headline-md uppercase text-on-surface hidden sm:block">
              Panel de Partidos
            </h1>
          </div>

          <div className="flex items-center gap-gutter-sm">
            {/* Usuario logueado */}
            <div className="hidden md:inline-flex items-center gap-1.5 px-gutter-md py-gutter-xs bg-surface-subtle border border-outline rounded font-label text-label-sm text-on-surface-subtle">
              <Camera className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
              <span>{photographerName}</span>
            </div>

            <Link
              to="/reservar"
              target="_blank"
              rel="noopener noreferrer"
              title="Abrir formulario público"
              className="min-h-[40px] px-gutter-sm py-gutter-xs bg-surface-card text-on-surface-muted border border-outline rounded font-label text-label-sm uppercase inline-flex items-center gap-1 hover:border-outline-strong hover:text-on-surface transition-colors"
            >
              <ExternalLink className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Formulario</span>
            </Link>

            <button
              type="button"
              onClick={() => fetchSolicitudes()}
              disabled={refreshing}
              aria-label="Actualizar solicitudes"
              title="Actualizar solicitudes"
              className="min-h-[40px] px-gutter-sm py-gutter-xs bg-surface-card text-on-surface-subtle border border-outline rounded inline-flex items-center justify-center hover:border-outline-strong hover:text-on-surface transition-colors"
            >
              <RefreshCw
                className={`w-4 h-4 ${refreshing ? 'animate-spin text-primary' : ''}`}
                aria-hidden="true"
              />
            </button>

            <button
              type="button"
              onClick={signOut}
              className="shrink-0 min-h-[40px] px-gutter-md py-gutter-xs bg-surface-card text-on-surface-subtle border border-outline rounded font-label text-label-sm uppercase inline-flex items-center gap-gutter-xs transition-colors duration-state-change hover:border-outline-strong hover:text-on-surface"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>Cerrar sesión</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 py-gutter-xl flex flex-col gap-section">
        {/* Fila superior de 3 tarjetas KPI globales (cuando no estamos en Pagos, que tiene sus 3 KPIs propios de caja, o visible siempre arriba) */}
        {activeTab !== 'pagos' && (
          <section
            className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md"
            aria-label="Indicadores clave"
          >
            <article className="bg-surface-card border border-outline rounded-lg p-gutter-lg flex items-center justify-between gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-on-surface-muted uppercase">
                  Pendientes de revisar
                </span>
                <span className="font-headline text-display-lg-mobile md:text-display-lg text-primary tabular-nums">
                  {kpiPendientes}
                </span>
              </div>
              <div
                className="w-11 h-11 rounded-md bg-primary-tint border border-primary-border flex items-center justify-center shrink-0"
                aria-hidden="true"
              >
                <Inbox className="w-6 h-6 text-primary" />
              </div>
            </article>

            <article className="bg-surface-card border border-outline rounded-lg p-gutter-lg flex items-center justify-between gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-on-surface-muted uppercase">
                  Confirmados esta semana ({ownerFilter === 'mine' ? 'Míos' : 'Todos'})
                </span>
                <span className="font-headline text-display-lg-mobile md:text-display-lg text-on-surface tabular-nums">
                  {kpiConfirmadosSemana}
                </span>
              </div>
              <div
                className="w-11 h-11 rounded-md bg-surface-subtle border border-outline flex items-center justify-center shrink-0"
                aria-hidden="true"
              >
                <CalendarCheck2 className="w-6 h-6 text-on-surface-subtle" />
              </div>
            </article>

            <article className="bg-surface-card border border-outline rounded-lg p-gutter-lg flex items-center justify-between gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-on-surface-muted uppercase">
                  Ingresos previstos (€)
                </span>
                <span className="font-headline text-display-lg-mobile md:text-display-lg text-on-surface tabular-nums">
                  {formatEuros(kpiIngresosPrevistosMes)}€
                </span>
                {kpiExtrasPendientesMes.count > 0 && (
                  <span className="font-mono text-label-sm text-warning tabular-nums">
                    +{formatEuros(kpiExtrasPendientesMes.amount)}€ extra por validar (
                    {kpiExtrasPendientesMes.count})
                  </span>
                )}
              </div>
              <div
                className="w-11 h-11 rounded-md bg-surface-subtle border border-outline flex items-center justify-center shrink-0"
                aria-hidden="true"
              >
                <Euro className="w-6 h-6 text-primary" />
              </div>
            </article>
          </section>
        )}

        {/* Barra de pestañas (tabs) + Interruptor Mis partidos | Todos */}
        <section className="flex flex-col gap-gutter-lg" aria-label="Gestión de solicitudes">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-gutter-md border-b border-outline pb-gutter-xs">
            <div className="overflow-x-auto no-scrollbar max-w-full">
              <nav
                className="flex items-center gap-gutter-xs min-w-max"
                role="tablist"
                aria-label="Estados de partidos"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'pendientes'}
                  onClick={() => setActiveTab('pendientes')}
                  className={`px-gutter-lg py-gutter-md border-b-2 font-label text-label-lg inline-flex items-center gap-gutter-sm transition-colors duration-state-change ${
                    activeTab === 'pendientes'
                      ? 'border-primary text-primary'
                      : 'border-transparent text-on-surface-muted hover:text-on-surface'
                  }`}
                >
                  <span>Pendientes</span>
                  <span className="px-gutter-sm py-0.5 rounded-full bg-primary text-on-primary font-mono text-label-sm tabular-nums">
                    {pendientesList.length}
                  </span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'confirmada'}
                  onClick={() => setActiveTab('confirmada')}
                  className={`px-gutter-lg py-gutter-md border-b-2 font-label text-label-lg inline-flex items-center gap-gutter-sm transition-colors duration-state-change ${
                    activeTab === 'confirmada'
                      ? 'border-primary text-primary'
                      : 'border-transparent text-on-surface-muted hover:text-on-surface'
                  }`}
                >
                  <span>Agenda Confirmada</span>
                  <span className="px-gutter-sm py-0.5 rounded-full bg-surface-card border border-outline text-on-surface-subtle font-mono text-label-sm tabular-nums">
                    {confirmadosList.length}
                  </span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'entregar'}
                  onClick={() => setActiveTab('entregar')}
                  className={`px-gutter-lg py-gutter-md border-b-2 font-label text-label-lg inline-flex items-center gap-gutter-sm transition-colors duration-state-change ${
                    activeTab === 'entregar'
                      ? 'border-primary text-primary'
                      : 'border-transparent text-on-surface-muted hover:text-on-surface'
                  }`}
                >
                  <span>Por Editar / Entregar</span>
                  <span className="px-gutter-sm py-0.5 rounded-full bg-surface-card border border-outline text-on-surface-subtle font-mono text-label-sm tabular-nums">
                    {entregarList.length}
                  </span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'pagos'}
                  onClick={() => setActiveTab('pagos')}
                  className={`px-gutter-lg py-gutter-md border-b-2 font-label text-label-lg inline-flex items-center gap-gutter-sm transition-colors duration-state-change ${
                    activeTab === 'pagos'
                      ? 'border-primary text-primary'
                      : 'border-transparent text-on-surface-muted hover:text-on-surface'
                  }`}
                >
                  <span>Pagos</span>
                  <span className="px-gutter-sm py-0.5 rounded-full bg-warning-tint border border-warning-border text-on-warning-tint font-mono text-label-sm tabular-nums">
                    {pagosPendientesCount}
                  </span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'historial'}
                  onClick={() => setActiveTab('historial')}
                  className={`px-gutter-lg py-gutter-md border-b-2 font-label text-label-lg inline-flex items-center gap-gutter-sm transition-colors duration-state-change ${
                    activeTab === 'historial'
                      ? 'border-primary text-primary'
                      : 'border-transparent text-on-surface-muted hover:text-on-surface'
                  }`}
                >
                  <span>Historial</span>
                </button>
              </nav>
            </div>

            {/* Interruptor segmentado: Mis partidos | Todos */}
            <div className="flex items-center justify-between lg:justify-end gap-gutter-sm shrink-0">
              <span
                aria-hidden={activeTab !== 'pendientes'}
                className={`font-body text-body-sm text-on-surface-muted whitespace-nowrap transition-opacity duration-state-change ${
                  activeTab === 'pendientes'
                    ? 'opacity-100'
                    : 'opacity-0 pointer-events-none select-none'
                }`}
              >
                Bandeja compartida
              </span>
              <div
                className="inline-flex items-center p-gutter-xs bg-surface-card border border-outline rounded-md gap-gutter-xs"
                role="group"
                aria-label="Filtrar por fotógrafo"
              >
                <button
                  type="button"
                  aria-pressed={ownerFilter === 'mine'}
                  onClick={() => setOwnerFilter('mine')}
                  className={`px-gutter-md py-gutter-xs rounded-sm font-label text-label-sm uppercase transition-colors duration-state-change ${
                    ownerFilter === 'mine'
                      ? 'bg-primary text-on-primary'
                      : 'bg-transparent text-on-surface-muted hover:text-on-surface'
                  }`}
                >
                  Mis partidos
                </button>
                <button
                  type="button"
                  aria-pressed={ownerFilter === 'all'}
                  onClick={() => setOwnerFilter('all')}
                  className={`px-gutter-md py-gutter-xs rounded-sm font-label text-label-sm uppercase transition-colors duration-state-change ${
                    ownerFilter === 'all'
                      ? 'bg-primary text-on-primary'
                      : 'bg-transparent text-on-surface-muted hover:text-on-surface'
                  }`}
                >
                  Todos
                </button>
              </div>
            </div>
          </div>

          {/* Skeletons de carga inicial */}
          {loading ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg">
              {[1, 2, 3, 4].map((idx) => (
                <div
                  key={idx}
                  className="h-64 bg-surface-card border border-outline rounded-lg p-gutter-lg animate-pulse flex flex-col justify-between"
                >
                  <div className="flex justify-between">
                    <div className="h-8 w-44 bg-surface-subtle rounded" />
                    <div className="h-7 w-28 bg-surface-subtle rounded" />
                  </div>
                  <div className="h-16 w-full bg-surface-subtle rounded" />
                  <div className="grid grid-cols-4 gap-2">
                    <div className="h-10 bg-surface-subtle rounded" />
                    <div className="h-10 bg-surface-subtle rounded" />
                    <div className="h-10 bg-surface-subtle rounded" />
                    <div className="h-10 bg-surface-subtle rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <>
              {/* Pestaña 1: Pendientes (siempre muestra todas las entrantes, ordenadas por rentabilidad DESC y fecha ASC) */}
              {activeTab === 'pendientes' && (
                <div role="tabpanel">
                  {pendientesList.length === 0 ? (
                    <div className="bg-surface-card border border-outline rounded-lg p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
                      <Inbox className="w-8 h-8 text-primary" aria-hidden="true" />
                      <h2 className="font-title text-title-sm text-on-surface">
                        Bandeja al día
                      </h2>
                      <p className="font-body text-body-sm text-on-surface-muted">
                        No hay solicitudes pendientes de revisar en este momento.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg items-stretch">
                      {pendientesList.map((s) => (
                        <MatchCard
                          key={s.id}
                          solicitud={s}
                          tab="pendientes"
                          conflicts={conflictsMap.get(s.id) ?? []}
                          individualRequests={extrasByPartidoMap.get(s.id) ?? []}
                          busyId={busyId}
                          onAccept={handleAccept}
                          onRejectOrCancel={handleRejectOrCancel}
                          onMarkPhotographed={handleMarkPhotographed}
                          onMarkDelivered={handleMarkDelivered}
                          onOpenWhatsAppConfirm={(sol) =>
                            setWhatsappTarget({ kind: 'partido', solicitud: sol })
                          }
                          onValidateIndividual={handleValidateIndividual}
                          onRejectIndividual={handleRejectIndividual}
                          onRestoreIndividual={handleRestoreIndividual}
                          onOpenWhatsAppIndividual={(req, partido) =>
                            setWhatsappTarget({
                              kind: 'individual_rival',
                              request: req,
                              partido,
                            })
                          }
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Pestaña 2: Agenda Confirmada */}
              {activeTab === 'confirmada' && (
                <div role="tabpanel">
                  {confirmadosList.length === 0 ? (
                    <div className="bg-surface-card border border-outline rounded-lg p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
                      <CalendarCheck2
                        className="w-8 h-8 text-on-surface-muted"
                        aria-hidden="true"
                      />
                      <h2 className="font-title text-title-sm text-on-surface">
                        Sin partidos confirmados en esta vista
                      </h2>
                      <p className="font-body text-body-sm text-on-surface-muted">
                        {ownerFilter === 'mine'
                          ? 'No tienes partidos asignados actualmente. Pulsa "Todos" para ver la agenda completa de MMD Visuals.'
                          : 'Todavía no hay partidos confirmados en la agenda.'}
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg items-stretch">
                      {confirmadosList.map((s) => (
                        <MatchCard
                          key={s.id}
                          solicitud={s}
                          tab="confirmada"
                          conflicts={conflictsMap.get(s.id) ?? []}
                          individualRequests={extrasByPartidoMap.get(s.id) ?? []}
                          busyId={busyId}
                          onAccept={handleAccept}
                          onRejectOrCancel={handleRejectOrCancel}
                          onMarkPhotographed={handleMarkPhotographed}
                          onMarkDelivered={handleMarkDelivered}
                          onOpenWhatsAppConfirm={(sol) =>
                            setWhatsappTarget({ kind: 'partido', solicitud: sol })
                          }
                          onValidateIndividual={handleValidateIndividual}
                          onRejectIndividual={handleRejectIndividual}
                          onRestoreIndividual={handleRestoreIndividual}
                          onOpenWhatsAppIndividual={(req, partido) =>
                            setWhatsappTarget({
                              kind: 'individual_rival',
                              request: req,
                              partido,
                            })
                          }
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Pestaña 3: Por Editar / Entregar */}
              {activeTab === 'entregar' && (
                <div role="tabpanel">
                  {entregarList.length === 0 ? (
                    <div className="bg-surface-card border border-outline rounded-lg p-gutter-xl text-center text-on-surface-muted font-body text-body-md">
                      No hay galerías pendientes de edición o entrega en esta vista.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg items-stretch">
                      {entregarList.map((s) => (
                        <MatchCard
                          key={s.id}
                          solicitud={s}
                          tab="entregar"
                          conflicts={[]}
                          individualRequests={extrasByPartidoMap.get(s.id) ?? []}
                          busyId={busyId}
                          onAccept={handleAccept}
                          onRejectOrCancel={handleRejectOrCancel}
                          onMarkPhotographed={handleMarkPhotographed}
                          onMarkDelivered={handleMarkDelivered}
                          onOpenWhatsAppConfirm={(sol) =>
                            setWhatsappTarget({ kind: 'partido', solicitud: sol })
                          }
                          onValidateIndividual={handleValidateIndividual}
                          onRejectIndividual={handleRejectIndividual}
                          onRestoreIndividual={handleRestoreIndividual}
                          onOpenWhatsAppIndividual={(req, partido) =>
                            setWhatsappTarget({
                              kind: 'individual_rival',
                              request: req,
                              partido,
                            })
                          }
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Pestaña 4: Pagos (Control de Caja) */}
              {activeTab === 'pagos' && (
                <div role="tabpanel">
                  <PaymentsTab
                    solicitudes={pagosScopedList}
                    individualItems={pagosScopedExtras}
                    pendingIndividualCount={pagosPendingExtrasValidation.count}
                    pendingIndividualAmount={pagosPendingExtrasValidation.amount}
                    busyId={busyId}
                    onUpdatePrice={handleUpdatePrice}
                    onConfirmPayment={handleConfirmPayment}
                    onRevertPayment={handleRevertPayment}
                    onUpdateIndividualPrice={handleUpdateIndividualPrice}
                    onConfirmIndividualPayment={handleConfirmIndividualPayment}
                    onRevertIndividualPayment={handleRevertIndividualPayment}
                  />
                </div>
              )}

              {/* Pestaña 5: Historial */}
              {activeTab === 'historial' && (
                <div role="tabpanel">
                  {historialList.length === 0 ? (
                    <div className="bg-surface-card border border-outline rounded-lg p-gutter-xl text-center text-on-surface-muted font-body text-body-md">
                      El historial de partidos entregados o descartados está vacío.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg items-stretch">
                      {historialList.map((s) => (
                        <MatchCard
                          key={s.id}
                          solicitud={s}
                          tab="historial"
                          conflicts={[]}
                          individualRequests={extrasByPartidoMap.get(s.id) ?? []}
                          busyId={busyId}
                          onAccept={handleAccept}
                          onRejectOrCancel={handleRejectOrCancel}
                          onMarkPhotographed={handleMarkPhotographed}
                          onMarkDelivered={handleMarkDelivered}
                          onOpenWhatsAppConfirm={(sol) =>
                            setWhatsappTarget({ kind: 'partido', solicitud: sol })
                          }
                          onValidateIndividual={handleValidateIndividual}
                          onRejectIndividual={handleRejectIndividual}
                          onRestoreIndividual={handleRestoreIndividual}
                          onOpenWhatsAppIndividual={(req, partido) =>
                            setWhatsappTarget({
                              kind: 'individual_rival',
                              request: req,
                              partido,
                            })
                          }
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </section>
      </main>

      <WhatsAppConfirmModal
        target={whatsappTarget}
        onClose={() => setWhatsappTarget(null)}
        onUpdatePrice={handleUpdatePrice}
        onUpdateIndividualPrice={handleUpdateIndividualPrice}
      />
    </div>
  );
}
