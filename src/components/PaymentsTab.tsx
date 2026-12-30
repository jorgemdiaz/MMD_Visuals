import { useMemo, useState } from 'react';
import {
  Banknote,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Loader2,
  MessageCircle,
  RotateCcw,
  Wallet,
} from 'lucide-react';
import {
  buildWhatsAppIndividualPaymentReminderUrl,
  buildWhatsAppPaymentReminderUrl,
  formatEuros,
  formatFechaHoraPartido,
  getModalityBadge,
  isCurrentMonth,
} from '../lib/utils';
import type {
  MetodoPago,
  Solicitud,
  SolicitudIndividualPartido,
} from '../types/database';

export interface LinkedIndividualPaymentItem {
  request: SolicitudIndividualPartido;
  partido: Solicitud;
}

interface PaymentsTabProps {
  solicitudes: Solicitud[];
  individualItems: LinkedIndividualPaymentItem[];
  pendingIndividualCount: number;
  pendingIndividualAmount: number;
  busyId: string | null;
  onUpdatePrice: (id: string, nuevoPrecio: number) => Promise<void>;
  onConfirmPayment: (
    id: string,
    metodo: MetodoPago,
    importeConfirmado: number
  ) => Promise<void>;
  onRevertPayment: (id: string) => Promise<void>;
  onUpdateIndividualPrice: (id: string, nuevoPrecio: number) => Promise<void>;
  onConfirmIndividualPayment: (
    id: string,
    metodo: MetodoPago,
    importeConfirmado: number
  ) => Promise<void>;
  onRevertIndividualPayment: (id: string) => Promise<void>;
}

const METODOS_PAGO: { value: MetodoPago; label: string }[] = [
  { value: 'bizum', label: 'Bizum' },
  { value: 'efectivo', label: 'Efectivo' },
  { value: 'transferencia', label: 'Transferencia' },
];

export function PaymentsTab({
  solicitudes,
  individualItems,
  pendingIndividualCount,
  pendingIndividualAmount,
  busyId,
  onUpdatePrice,
  onConfirmPayment,
  onRevertPayment,
  onUpdateIndividualPrice,
  onConfirmIndividualPayment,
  onRevertIndividualPayment,
}: PaymentsTabProps) {
  const [subFilter, setSubFilter] = useState<'pendientes' | 'pagados'>('pendientes');
  const [draftAmounts, setDraftAmounts] = useState<Record<string, string>>({});
  const [selectedMethods, setSelectedMethods] = useState<Record<string, MetodoPago>>({});

  // Excluir solicitudes rechazadas según el PRD
  const validSolicitudes = useMemo(
    () => solicitudes.filter((s) => s.estado !== 'rechazado'),
    [solicitudes]
  );

  // Solo extras individuales validados ('confirmado') entran en control de caja
  const validatedExtras = useMemo(
    () => individualItems.filter((item) => item.request.estado_revision === 'confirmado'),
    [individualItems]
  );

  const pendientesPago = useMemo(
    () =>
      validSolicitudes
        .filter((s) => !s.pagado)
        .sort(
          (a, b) =>
            a.fecha_partido.localeCompare(b.fecha_partido) ||
            a.hora_partido.localeCompare(b.hora_partido)
        ),
    [validSolicitudes]
  );

  const extrasPendientesPago = useMemo(
    () =>
      validatedExtras
        .filter((item) => !item.request.pagado)
        .sort(
          (a, b) =>
            a.partido.fecha_partido.localeCompare(b.partido.fecha_partido) ||
            a.partido.hora_partido.localeCompare(b.partido.hora_partido)
        ),
    [validatedExtras]
  );

  const pagadosList = useMemo(
    () =>
      validSolicitudes
        .filter((s) => s.pagado)
        .sort((a, b) =>
          (b.fecha_pago ?? b.fecha_partido).localeCompare(a.fecha_pago ?? a.fecha_partido)
        ),
    [validSolicitudes]
  );

  const extrasPagadosList = useMemo(
    () =>
      validatedExtras
        .filter((item) => item.request.pagado)
        .sort((a, b) =>
          (b.request.fecha_pago ?? b.partido.fecha_partido).localeCompare(
            a.request.fecha_pago ?? a.partido.fecha_partido
          )
        ),
    [validatedExtras]
  );

  const cobradoEsteMes = useMemo(() => {
    const mainSum = pagadosList
      .filter((s) => isCurrentMonth(s.fecha_pago ?? s.fecha_partido))
      .reduce((acc, s) => acc + Number(s.precio_estimado || 0), 0);
    const extrasSum = extrasPagadosList
      .filter((item) => isCurrentMonth(item.request.fecha_pago ?? item.partido.fecha_partido))
      .reduce((acc, item) => acc + Number(item.request.precio_interno ?? 6), 0);
    return mainSum + extrasSum;
  }, [pagadosList, extrasPagadosList]);

  const pendienteCobroTotal = useMemo(() => {
    const mainSum = pendientesPago.reduce((acc, s) => acc + Number(s.precio_estimado || 0), 0);
    const extrasSum = extrasPendientesPago.reduce(
      (acc, item) => acc + Number(item.request.precio_interno ?? 6),
      0
    );
    return mainSum + extrasSum;
  }, [pendientesPago, extrasPendientesPago]);

  const totalPrevisto = cobradoEsteMes + pendienteCobroTotal;

  const getDraftAmount = (key: string, fallback: number): number => {
    const raw = draftAmounts[key];
    if (raw === undefined) return fallback;
    const parsed = parseFloat(raw.replace(',', '.'));
    return Number.isNaN(parsed) || parsed < 0 ? fallback : parsed;
  };

  const getCardAmount = (s: Solicitud): number =>
    getDraftAmount(s.id, Number(s.precio_estimado || 0));

  const getCardMethod = (s: Solicitud): MetodoPago => {
    return selectedMethods[s.id] ?? s.metodo_pago ?? 'bizum';
  };

  const getExtraAmount = (req: SolicitudIndividualPartido): number =>
    getDraftAmount(`extra:${req.id}`, Number(req.precio_interno ?? 6));

  const getExtraMethod = (req: SolicitudIndividualPartido): MetodoPago => {
    return selectedMethods[`extra:${req.id}`] ?? req.metodo_pago ?? 'bizum';
  };

  return (
    <div className="flex flex-col gap-gutter-xl">
      {/* 3 KPIs específicos de Control de Pagos (referencia stitch/pagos.html) */}
      <section
        className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md"
        aria-label="Resumen de cobros"
      >
        <article className="bg-surface-card border border-outline rounded-lg p-gutter-lg flex items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-on-surface-muted uppercase">
              Cobrado este mes (€)
            </span>
            <span className="font-headline text-display-lg-mobile md:text-display-lg text-primary tabular-nums">
              {formatEuros(cobradoEsteMes)}€
            </span>
          </div>
          <div
            className="w-11 h-11 rounded-md bg-primary-tint border border-primary-border flex items-center justify-center shrink-0"
            aria-hidden="true"
          >
            <Banknote className="w-6 h-6 text-primary" />
          </div>
        </article>

        <article className="bg-surface-card border border-outline rounded-lg p-gutter-lg flex items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-on-surface-muted uppercase">
              Pendiente de cobro (€)
            </span>
            <span className="font-headline text-display-lg-mobile md:text-display-lg text-warning tabular-nums">
              {formatEuros(pendienteCobroTotal)}€
            </span>
          </div>
          <div
            className="w-11 h-11 rounded-md bg-warning-tint border border-warning-border flex items-center justify-center shrink-0"
            aria-hidden="true"
          >
            <Clock className="w-6 h-6 text-warning" />
          </div>
        </article>

        <article className="bg-surface-card border border-outline rounded-lg p-gutter-lg flex items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-on-surface-muted uppercase">
              Total previsto (€)
            </span>
            <span className="font-headline text-display-lg-mobile md:text-display-lg text-on-surface tabular-nums">
              {formatEuros(totalPrevisto)}€
            </span>
            {pendingIndividualCount > 0 && (
              <span className="font-mono text-label-sm text-warning tabular-nums">
                +{formatEuros(pendingIndividualAmount)}€ extra por validar ({pendingIndividualCount})
              </span>
            )}
          </div>
          <div
            className="w-11 h-11 rounded-md bg-surface-subtle border border-outline flex items-center justify-center shrink-0"
            aria-hidden="true"
          >
            <Wallet className="w-6 h-6 text-on-surface-subtle" />
          </div>
        </article>
      </section>

      {/* Subfiltro segmentado: Pendientes de pago | Pagados */}
      <div className="flex flex-col gap-gutter-lg">
        <div
          className="inline-flex self-start p-gutter-xs bg-surface-card border border-outline rounded-md gap-gutter-xs"
          role="tablist"
          aria-label="Estado de pago"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subFilter === 'pendientes'}
            onClick={() => setSubFilter('pendientes')}
            className={`px-gutter-lg py-gutter-sm rounded-sm font-label text-label-sm uppercase inline-flex items-center gap-gutter-sm transition-colors duration-state-change ${
              subFilter === 'pendientes'
                ? 'bg-primary text-on-primary'
                : 'bg-transparent text-on-surface-muted hover:text-on-surface'
            }`}
          >
            <span>Pendientes de pago</span>
            <span className="font-mono text-label-sm tabular-nums">
              {pendientesPago.length + extrasPendientesPago.length}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={subFilter === 'pagados'}
            onClick={() => setSubFilter('pagados')}
            className={`px-gutter-lg py-gutter-sm rounded-sm font-label text-label-sm uppercase inline-flex items-center gap-gutter-sm transition-colors duration-state-change ${
              subFilter === 'pagados'
                ? 'bg-primary text-on-primary'
                : 'bg-transparent text-on-surface-muted hover:text-on-surface'
            }`}
          >
            <span>Pagados</span>
            <span className="font-mono text-label-sm tabular-nums">
              {pagadosList.length + extrasPagadosList.length}
            </span>
          </button>
        </div>

        {/* Lista: Pendientes de pago */}
        {subFilter === 'pendientes' && (
          <div className="flex flex-col gap-gutter-md">
            {pendientesPago.length === 0 && extrasPendientesPago.length === 0 ? (
              <div className="bg-surface-card border border-outline rounded-lg p-gutter-xl text-center text-on-surface-muted font-body text-body-md">
                No hay pagos pendientes en esta vista.
              </div>
            ) : (
              <>
                {pendientesPago.map((s) => {
                const badge = getModalityBadge(
                  s.tipo_sesion,
                  s.cantidad_jugadores,
                  Number(s.precio_estimado)
                );
                const draftRaw =
                  draftAmounts[s.id] !== undefined
                    ? draftAmounts[s.id]
                    : formatEuros(s.precio_estimado);
                const currentAmount = getCardAmount(s);
                const priceChanged =
                  Math.abs(currentAmount - Number(s.precio_estimado)) >= 0.01;
                const currentMethod = getCardMethod(s);
                const isBusy = busyId === s.id;
                const remindUrl = buildWhatsAppPaymentReminderUrl(s, currentAmount);

                return (
                  <article
                    key={s.id}
                    className="bg-surface-card border border-outline rounded-lg p-gutter-lg flex flex-col gap-gutter-lg"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-lg">
                      {/* Izquierda: Etiqueta, equipo/cliente, @instagram, fecha y fotógrafo */}
                      <div className="flex flex-col gap-gutter-xs">
                        <div className="flex flex-wrap items-center gap-gutter-sm">
                          <span
                            className={`px-gutter-sm py-gutter-xs rounded-sm font-label text-label-sm uppercase ${badge.className}`}
                          >
                            {badge.shortLabel}
                          </span>
                          <h3 className="font-title text-title-sm text-on-surface">
                            {s.equipo} · {s.nombre_contacto}
                          </h3>
                          {s.fotografo_asignado && (
                            <span className="px-gutter-sm py-0.5 bg-surface-subtle text-on-surface-subtle border border-outline rounded-sm font-label text-label-sm inline-flex items-center gap-1">
                              <Camera className="w-3 h-3 text-primary" aria-hidden="true" />
                              <span>{s.fotografo_asignado}</span>
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-gutter-md text-on-surface-muted">
                          <span className="font-mono text-body-sm text-primary">
                            {s.instagram}
                          </span>
                          <span className="font-mono text-body-sm tabular-nums">
                            {formatFechaHoraPartido(s.fecha_partido, s.hora_partido)}
                          </span>
                          <span className="font-label text-label-sm uppercase text-on-surface-muted">
                            ({s.estado})
                          </span>
                        </div>
                      </div>

                      {/* Centro/Derecha: Edición rápida de precio_estimado y método de pago */}
                      <div className="flex flex-wrap items-center justify-between lg:justify-end gap-gutter-md">
                        {/* Editor rápido de importe */}
                        <div className="flex items-center gap-gutter-xs">
                          <label className="relative flex items-center">
                            <span className="sr-only">Importe estimado en euros</span>
                            <input
                              type="number"
                              inputMode="decimal"
                              min={0}
                              step={1}
                              value={draftRaw}
                              onChange={(e) =>
                                setDraftAmounts((prev) => ({
                                  ...prev,
                                  [s.id]: e.target.value,
                                }))
                              }
                              aria-label={`Editar importe para ${s.equipo}`}
                              className="w-24 min-h-[42px] pl-gutter-sm pr-7 py-1 bg-surface-subtle border border-outline focus:border-primary focus:outline-none rounded font-headline text-headline-md text-on-surface text-right tabular-nums"
                            />
                            <span
                              className="absolute right-2.5 font-headline text-headline-md text-primary pointer-events-none"
                              aria-hidden="true"
                            >
                              €
                            </span>
                          </label>

                          {priceChanged && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={async () => {
                                await onUpdatePrice(s.id, currentAmount);
                                setDraftAmounts((prev) => {
                                  const next = { ...prev };
                                  delete next[s.id];
                                  return next;
                                });
                              }}
                              title="Guardar nuevo importe"
                              className="min-h-[42px] px-gutter-sm bg-primary-tint text-primary border border-primary-border rounded font-label text-label-sm uppercase inline-flex items-center gap-1 hover:bg-primary hover:text-on-primary transition-colors"
                            >
                              <Check className="w-4 h-4" aria-hidden="true" />
                              <span>Guardar</span>
                            </button>
                          )}
                        </div>

                        {/* Selector de método de pago */}
                        <div
                          className="inline-flex items-center gap-gutter-xs p-gutter-xs bg-surface-subtle border border-outline rounded"
                          role="group"
                          aria-label="Método de pago"
                        >
                          {METODOS_PAGO.map((m) => {
                            const active = currentMethod === m.value;
                            return (
                              <button
                                key={m.value}
                                type="button"
                                aria-pressed={active}
                                onClick={() =>
                                  setSelectedMethods((prev) => ({
                                    ...prev,
                                    [s.id]: m.value,
                                  }))
                                }
                                className={`px-gutter-md py-gutter-xs rounded-sm font-label text-label-sm transition-colors duration-state-change ${
                                  active
                                    ? 'bg-primary text-on-primary'
                                    : 'bg-transparent text-on-surface-muted hover:text-on-surface'
                                }`}
                              >
                                {m.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {/* Pie: Recordar pago por WhatsApp + Confirmar Pago */}
                    <footer className="flex flex-wrap items-center justify-end gap-gutter-sm pt-gutter-md border-t border-outline">
                      <a
                        href={remindUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[40px] px-gutter-lg py-gutter-xs bg-surface-subtle text-on-surface-subtle border border-outline rounded font-label text-label-sm uppercase inline-flex items-center justify-center gap-1.5 hover:border-outline-strong hover:text-on-surface transition-colors duration-state-change"
                      >
                        <MessageCircle className="w-4 h-4" aria-hidden="true" />
                        <span>Recordar pago</span>
                      </a>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onConfirmPayment(s.id, currentMethod, currentAmount)}
                        className="min-h-[40px] px-gutter-xl py-gutter-xs bg-primary text-on-primary rounded font-label text-label-lg inline-flex items-center justify-center gap-1.5 hover:bg-cta hover:text-on-cta disabled:opacity-50 transition-colors duration-state-change"
                      >
                        {isBusy ? (
                          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                        )}
                        <span>Confirmar Pago</span>
                      </button>
                    </footer>
                  </article>
                );
              })}

                {extrasPendientesPago.map(({ request, partido }) => {
                  const draftKey = `extra:${request.id}`;
                  const basePrice = Number(request.precio_interno ?? 6);
                  const draftRaw =
                    draftAmounts[draftKey] !== undefined
                      ? draftAmounts[draftKey]
                      : formatEuros(basePrice);
                  const currentAmount = getExtraAmount(request);
                  const priceChanged = Math.abs(currentAmount - basePrice) >= 0.01;
                  const currentMethod = getExtraMethod(request);
                  const isBusy = busyId === request.id;
                  const remindUrl = buildWhatsAppIndividualPaymentReminderUrl(
                    request,
                    partido,
                    currentAmount
                  );

                  return (
                    <article
                      key={draftKey}
                      className="bg-surface-card border border-outline rounded-lg p-gutter-lg flex flex-col gap-gutter-lg"
                    >
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-lg">
                        <div className="flex flex-col gap-gutter-xs">
                          <div className="flex flex-wrap items-center gap-gutter-sm">
                            <span
                              className={`px-gutter-sm py-gutter-xs rounded-sm font-label text-label-sm uppercase border ${
                                request.equipo_objetivo === 'rival'
                                  ? 'bg-warning-tint text-on-warning-tint border-warning-border'
                                  : 'bg-primary-tint text-on-primary-tint border-primary-border'
                              }`}
                            >
                              {request.equipo_objetivo === 'rival' ? 'Extra Rival' : 'Extra Local'} · #
                              {request.dorsal}
                            </span>
                            <h3 className="font-title text-title-sm text-on-surface">
                              {request.nombre_o_apodo} · {partido.equipo}
                              {partido.rival ? ` vs ${partido.rival}` : ''}
                            </h3>
                            {partido.fotografo_asignado && (
                              <span className="px-gutter-sm py-0.5 bg-surface-subtle text-on-surface-subtle border border-outline rounded-sm font-label text-label-sm inline-flex items-center gap-1">
                                <Camera className="w-3 h-3 text-primary" aria-hidden="true" />
                                <span>{partido.fotografo_asignado}</span>
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-gutter-md text-on-surface-muted">
                            <span className="font-mono text-body-sm text-primary tabular-nums">
                              {request.contacto_tutor_o_jugador}
                            </span>
                            <span className="font-mono text-body-sm tabular-nums">
                              {formatFechaHoraPartido(partido.fecha_partido, partido.hora_partido)}
                            </span>
                            {request.posicion_o_banda && (
                              <span className="font-body text-body-sm text-on-surface-muted">
                                {request.posicion_o_banda}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between lg:justify-end gap-gutter-md">
                          <div className="flex items-center gap-gutter-xs">
                            <label className="relative flex items-center">
                              <span className="sr-only">Importe interno en euros</span>
                              <input
                                type="number"
                                inputMode="decimal"
                                min={0}
                                step={1}
                                value={draftRaw}
                                onChange={(e) =>
                                  setDraftAmounts((prev) => ({
                                    ...prev,
                                    [draftKey]: e.target.value,
                                  }))
                                }
                                aria-label={`Editar importe para dorsal ${request.dorsal}`}
                                className="w-24 min-h-[42px] pl-gutter-sm pr-7 py-1 bg-surface-subtle border border-outline focus:border-primary focus:outline-none rounded font-headline text-headline-md text-on-surface text-right tabular-nums"
                              />
                              <span
                                className="absolute right-2.5 font-headline text-headline-md text-primary pointer-events-none"
                                aria-hidden="true"
                              >
                                €
                              </span>
                            </label>

                            {priceChanged && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={async () => {
                                  await onUpdateIndividualPrice(request.id, currentAmount);
                                  setDraftAmounts((prev) => {
                                    const next = { ...prev };
                                    delete next[draftKey];
                                    return next;
                                  });
                                }}
                                title="Guardar nuevo importe"
                                className="min-h-[42px] px-gutter-sm bg-primary-tint text-primary border border-primary-border rounded font-label text-label-sm uppercase inline-flex items-center gap-1 hover:bg-primary hover:text-on-primary transition-colors"
                              >
                                <Check className="w-4 h-4" aria-hidden="true" />
                                <span>Guardar</span>
                              </button>
                            )}
                          </div>

                          <div
                            className="inline-flex items-center gap-gutter-xs p-gutter-xs bg-surface-subtle border border-outline rounded"
                            role="group"
                            aria-label="Método de pago"
                          >
                            {METODOS_PAGO.map((m) => {
                              const active = currentMethod === m.value;
                              return (
                                <button
                                  key={m.value}
                                  type="button"
                                  aria-pressed={active}
                                  onClick={() =>
                                    setSelectedMethods((prev) => ({
                                      ...prev,
                                      [draftKey]: m.value,
                                    }))
                                  }
                                  className={`px-gutter-md py-gutter-xs rounded-sm font-label text-label-sm transition-colors duration-state-change ${
                                    active
                                      ? 'bg-primary text-on-primary'
                                      : 'bg-transparent text-on-surface-muted hover:text-on-surface'
                                  }`}
                                >
                                  {m.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      <footer className="flex flex-wrap items-center justify-end gap-gutter-sm pt-gutter-md border-t border-outline">
                        <a
                          href={remindUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[40px] px-gutter-lg py-gutter-xs bg-surface-subtle text-on-surface-subtle border border-outline rounded font-label text-label-sm uppercase inline-flex items-center justify-center gap-1.5 hover:border-outline-strong hover:text-on-surface transition-colors duration-state-change"
                        >
                          <MessageCircle className="w-4 h-4" aria-hidden="true" />
                          <span>Recordar pago</span>
                        </a>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            onConfirmIndividualPayment(request.id, currentMethod, currentAmount)
                          }
                          className="min-h-[40px] px-gutter-xl py-gutter-xs bg-primary text-on-primary rounded font-label text-label-lg inline-flex items-center justify-center gap-1.5 hover:bg-cta hover:text-on-cta disabled:opacity-50 transition-colors duration-state-change"
                        >
                          {isBusy ? (
                            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                          ) : (
                            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                          )}
                          <span>Confirmar Pago</span>
                        </button>
                      </footer>
                    </article>
                  );
                })}
              </>
            )}
          </div>
        )}

        {/* Lista: Pagados */}
        {subFilter === 'pagados' && (
          <div className="flex flex-col gap-gutter-md">
            {pagadosList.length === 0 && extrasPagadosList.length === 0 ? (
              <div className="bg-surface-card border border-outline rounded-lg p-gutter-xl text-center text-on-surface-muted font-body text-body-md">
                Aún no hay pagos registrados en esta vista.
              </div>
            ) : (
              <>
                {pagadosList.map((s) => {
                const badge = getModalityBadge(
                  s.tipo_sesion,
                  s.cantidad_jugadores,
                  Number(s.precio_estimado)
                );
                const metodoText = s.metodo_pago
                  ? s.metodo_pago.charAt(0).toUpperCase() + s.metodo_pago.slice(1)
                  : 'Pagado';

                return (
                  <article
                    key={s.id}
                    className="bg-surface-card border border-outline rounded-lg p-gutter-lg flex flex-wrap items-center justify-between gap-gutter-md"
                  >
                    <div className="flex flex-col gap-gutter-xs">
                      <div className="flex flex-wrap items-center gap-gutter-sm">
                        <span
                          className={`px-gutter-sm py-gutter-xs rounded-sm font-label text-label-sm uppercase ${badge.className}`}
                        >
                          {badge.shortLabel}
                        </span>
                        <h3 className="font-title text-title-sm text-on-surface">
                          {s.equipo} · {s.nombre_contacto}
                        </h3>
                        {s.fotografo_asignado && (
                          <span className="px-gutter-sm py-0.5 bg-surface-subtle text-on-surface-subtle border border-outline rounded-sm font-label text-label-sm inline-flex items-center gap-1">
                            <Camera className="w-3 h-3 text-primary" aria-hidden="true" />
                            <span>{s.fotografo_asignado}</span>
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-body-sm text-on-surface-muted tabular-nums">
                        {s.instagram} · {formatFechaHoraPartido(s.fecha_partido, s.hora_partido)}
                      </span>
                    </div>

                    <div className="flex items-center gap-gutter-md">
                      <span className="px-gutter-sm py-gutter-xs bg-success-tint text-on-success-tint border border-success-border rounded-sm font-label text-label-sm uppercase">
                        {metodoText} · Pagado
                      </span>
                      <span className="font-headline text-display-lg-mobile text-primary tabular-nums">
                        {formatEuros(s.precio_estimado)} €
                      </span>
                      <button
                        type="button"
                        disabled={busyId === s.id}
                        onClick={() => onRevertPayment(s.id)}
                        title="Deshacer cobro y volver a pendiente de pago"
                        aria-label="Deshacer pago"
                        className="p-2 text-on-surface-muted hover:text-warning rounded border border-transparent hover:border-outline transition-colors"
                      >
                        <RotateCcw className="w-4 h-4" />
                      </button>
                    </div>
                  </article>
                );
              })}

                {extrasPagadosList.map(({ request, partido }) => {
                  const metodoText = request.metodo_pago
                    ? request.metodo_pago.charAt(0).toUpperCase() + request.metodo_pago.slice(1)
                    : 'Pagado';

                  return (
                    <article
                      key={`extra:${request.id}`}
                      className="bg-surface-card border border-outline rounded-lg p-gutter-lg flex flex-wrap items-center justify-between gap-gutter-md"
                    >
                      <div className="flex flex-col gap-gutter-xs">
                        <div className="flex flex-wrap items-center gap-gutter-sm">
                          <span
                            className={`px-gutter-sm py-gutter-xs rounded-sm font-label text-label-sm uppercase border ${
                              request.equipo_objetivo === 'rival'
                                ? 'bg-warning-tint text-on-warning-tint border-warning-border'
                                : 'bg-primary-tint text-on-primary-tint border-primary-border'
                            }`}
                          >
                            {request.equipo_objetivo === 'rival' ? 'Extra Rival' : 'Extra Local'} · #
                            {request.dorsal}
                          </span>
                          <h3 className="font-title text-title-sm text-on-surface">
                            {request.nombre_o_apodo} · {partido.equipo}
                            {partido.rival ? ` vs ${partido.rival}` : ''}
                          </h3>
                          {partido.fotografo_asignado && (
                            <span className="px-gutter-sm py-0.5 bg-surface-subtle text-on-surface-subtle border border-outline rounded-sm font-label text-label-sm inline-flex items-center gap-1">
                              <Camera className="w-3 h-3 text-primary" aria-hidden="true" />
                              <span>{partido.fotografo_asignado}</span>
                            </span>
                          )}
                        </div>
                        <span className="font-mono text-body-sm text-on-surface-muted tabular-nums">
                          {request.contacto_tutor_o_jugador} ·{' '}
                          {formatFechaHoraPartido(partido.fecha_partido, partido.hora_partido)}
                        </span>
                      </div>

                      <div className="flex items-center gap-gutter-md">
                        <span className="px-gutter-sm py-gutter-xs bg-success-tint text-on-success-tint border border-success-border rounded-sm font-label text-label-sm uppercase">
                          {metodoText} · Pagado
                        </span>
                        <span className="font-headline text-display-lg-mobile text-primary tabular-nums">
                          {formatEuros(Number(request.precio_interno ?? 6))} €
                        </span>
                        <button
                          type="button"
                          disabled={busyId === request.id}
                          onClick={() => onRevertIndividualPayment(request.id)}
                          title="Deshacer cobro y volver a pendiente de pago"
                          aria-label="Deshacer pago extra"
                          className="p-2 text-on-surface-muted hover:text-warning rounded border border-transparent hover:border-outline transition-colors"
                        >
                          <RotateCcw className="w-4 h-4" />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
