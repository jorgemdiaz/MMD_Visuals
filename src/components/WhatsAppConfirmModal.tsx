import { useEffect, useMemo, useState } from 'react';
import { ExternalLink, MessageCircle, RotateCcw, X } from 'lucide-react';
import {
  buildWhatsAppConfirmMessage,
  buildWhatsAppIndividualRivalMessage,
  buildWhatsAppUrlFromMessage,
  formatEuros,
  formatFechaHoraPartido,
  getModalityBadge,
} from '../lib/utils';
import type { Solicitud, SolicitudIndividualPartido } from '../types/database';

export type WhatsAppModalTarget =
  | { kind: 'partido'; solicitud: Solicitud }
  | { kind: 'individual_rival'; request: SolicitudIndividualPartido; partido: Solicitud };

interface WhatsAppConfirmModalProps {
  target: WhatsAppModalTarget | null;
  onClose: () => void;
  onUpdatePrice?: (id: string, nuevoPrecio: number) => Promise<void>;
  onUpdateIndividualPrice?: (id: string, nuevoPrecio: number) => Promise<void>;
}

function getBasePrice(target: WhatsAppModalTarget): number {
  if (target.kind === 'partido') {
    return Number(target.solicitud.precio_estimado || 0);
  }
  return Number(target.request.precio_interno ?? 6);
}

function buildTemplateMessage(target: WhatsAppModalTarget, price: number): string {
  if (target.kind === 'partido') {
    return buildWhatsAppConfirmMessage(target.solicitud, price);
  }
  return buildWhatsAppIndividualRivalMessage(target.request, target.partido, price);
}

export function WhatsAppConfirmModal({
  target,
  onClose,
  onUpdatePrice,
  onUpdateIndividualPrice,
}: WhatsAppConfirmModalProps) {
  const [priceInput, setPriceInput] = useState<string>('');
  const [message, setMessage] = useState<string>('');
  const [customEdited, setCustomEdited] = useState<boolean>(false);
  const [syncPriceToDb, setSyncPriceToDb] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);

  useEffect(() => {
    if (!target) return;
    const basePrice = getBasePrice(target);
    setPriceInput(formatEuros(basePrice));
    setMessage(buildTemplateMessage(target, basePrice));
    setCustomEdited(false);
    setSyncPriceToDb(true);
  }, [target]);

  useEffect(() => {
    if (!target) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [target, onClose]);

  const parsedPrice = useMemo(() => {
    if (!target) return 0;
    const num = parseFloat(priceInput.replace(',', '.'));
    return Number.isNaN(num) || num < 0 ? getBasePrice(target) : num;
  }, [priceInput, target]);

  if (!target) return null;

  const originalPrice = getBasePrice(target);
  const priceChanged = Math.abs(parsedPrice - originalPrice) >= 0.01;
  const canSyncPrice =
    target.kind === 'partido' ? Boolean(onUpdatePrice) : Boolean(onUpdateIndividualPrice);

  const badge =
    target.kind === 'partido'
      ? getModalityBadge(
          target.solicitud.tipo_sesion,
          target.solicitud.cantidad_jugadores,
          parsedPrice
        )
      : {
          label: `${
            target.request.equipo_objetivo === 'rival' ? 'EXTRA RIVAL' : 'EXTRA LOCAL'
          } · #${target.request.dorsal} • ${formatEuros(parsedPrice)}€`,
          className:
            target.request.equipo_objetivo === 'rival'
              ? 'bg-warning-tint text-on-warning-tint border border-warning-border'
              : 'bg-primary-tint text-on-primary-tint border border-primary-border',
        };

  const subtitle =
    target.kind === 'partido'
      ? `${target.solicitud.equipo} · ${formatFechaHoraPartido(
          target.solicitud.fecha_partido,
          target.solicitud.hora_partido
        )}`
      : `#${target.request.dorsal} ${target.request.nombre_o_apodo} · ${target.partido.equipo}${
          target.partido.rival ? ` vs ${target.partido.rival}` : ''
        } · ${formatFechaHoraPartido(
          target.partido.fecha_partido,
          target.partido.hora_partido
        )}`;

  const recipientLabel =
    target.kind === 'partido'
      ? `${target.solicitud.nombre_contacto} (${target.solicitud.whatsapp})`
      : `${target.request.nombre_o_apodo} (${target.request.contacto_tutor_o_jugador})`;

  const recipientPhone =
    target.kind === 'partido'
      ? target.solicitud.whatsapp
      : target.request.contacto_tutor_o_jugador;

  const handlePriceChange = (raw: string) => {
    setPriceInput(raw);
    const num = parseFloat(raw.replace(',', '.'));
    if (!Number.isNaN(num) && num >= 0 && !customEdited) {
      setMessage(buildTemplateMessage(target, num));
    }
  };

  const handleResetTemplate = () => {
    setCustomEdited(false);
    setMessage(buildTemplateMessage(target, parsedPrice));
  };

  const handleOpenWhatsApp = async () => {
    const waUrl = buildWhatsAppUrlFromMessage(recipientPhone, message.trim());
    if (priceChanged && syncPriceToDb) {
      if (target.kind === 'partido' && onUpdatePrice) {
        setSaving(true);
        await onUpdatePrice(target.solicitud.id, parsedPrice);
        setSaving(false);
      } else if (target.kind === 'individual_rival' && onUpdateIndividualPrice) {
        setSaving(true);
        await onUpdateIndividualPrice(target.request.id, parsedPrice);
        setSaving(false);
      }
    }
    window.open(waUrl, '_blank', 'noopener,noreferrer');
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="wa-modal-title"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg bg-surface-card border border-outline rounded-lg p-gutter-xl flex flex-col gap-gutter-lg shadow-2xl">
        <header className="flex items-start justify-between gap-gutter-md border-b border-outline pb-gutter-md">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <MessageCircle className="w-5 h-5 text-primary shrink-0" aria-hidden="true" />
              <h2
                id="wa-modal-title"
                className="font-headline text-headline-md uppercase text-on-surface"
              >
                {target.kind === 'partido'
                  ? 'Mensaje de confirmación'
                  : 'Confirmar extra individual'}
              </h2>
            </div>
            <p className="font-body text-body-sm text-on-surface-muted">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana"
            className="p-1.5 rounded text-on-surface-muted hover:text-on-surface hover:bg-surface-subtle transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        {/* Precio editable para el mensaje */}
        <div className="flex flex-col gap-gutter-sm">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <label
              htmlFor="wa-price-input"
              className="font-label text-label-sm text-on-surface-subtle uppercase"
            >
              Precio a enviar en WhatsApp (€)
            </label>
            <span className={`px-gutter-sm py-0.5 rounded-sm font-mono text-label-sm ${badge.className}`}>
              {badge.label}
            </span>
          </div>

          <div className="flex items-center gap-gutter-sm">
            <div className="relative flex items-center w-36">
              <input
                id="wa-price-input"
                type="number"
                inputMode="decimal"
                min={0}
                step={1}
                value={priceInput}
                onChange={(e) => handlePriceChange(e.target.value)}
                className="w-full min-h-[44px] pl-gutter-md pr-8 py-gutter-xs bg-surface-subtle border border-outline focus:border-primary focus:outline-none rounded font-mono text-mono-md text-on-surface tabular-nums"
              />
              <span
                aria-hidden="true"
                className="absolute right-3 font-mono text-mono-md text-primary pointer-events-none"
              >
                €
              </span>
            </div>

            {customEdited && (
              <button
                type="button"
                onClick={handleResetTemplate}
                className="min-h-[44px] px-gutter-md bg-surface-subtle border border-outline rounded font-label text-label-sm uppercase text-on-surface-subtle hover:border-outline-strong hover:text-on-surface inline-flex items-center gap-1.5 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Aplicar precio al texto</span>
              </button>
            )}
          </div>

          {priceChanged && canSyncPrice && (
            <label className="inline-flex items-center gap-2 pt-1 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={syncPriceToDb}
                onChange={(e) => setSyncPriceToDb(e.target.checked)}
                className="w-4 h-4 rounded border-outline bg-surface-subtle accent-primary"
              />
              <span className="font-body text-body-sm text-on-surface-muted">
                Actualizar también el importe interno ({formatEuros(parsedPrice)}€) en el panel
              </span>
            </label>
          )}
        </div>

        {/* Vista previa editable del mensaje */}
        <label className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-on-surface-subtle uppercase">
            Mensaje para {recipientLabel}
          </span>
          <textarea
            rows={5}
            value={message}
            onChange={(e) => {
              setMessage(e.target.value);
              setCustomEdited(true);
            }}
            className="w-full px-gutter-md py-gutter-sm bg-surface-subtle border border-outline focus:border-primary focus:outline-none rounded font-body text-body-md text-on-surface leading-relaxed resize-y"
          />
        </label>

        <footer className="flex flex-wrap items-center justify-end gap-gutter-sm pt-gutter-sm border-t border-outline">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-gutter-lg py-gutter-xs bg-surface-subtle text-on-surface-subtle border border-outline rounded font-label text-label-sm uppercase hover:border-outline-strong hover:text-on-surface transition-colors"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={saving || !message.trim()}
            onClick={handleOpenWhatsApp}
            className="min-h-[42px] px-gutter-xl py-gutter-xs bg-primary text-on-primary rounded font-label text-label-lg inline-flex items-center justify-center gap-1.5 hover:bg-cta hover:text-on-cta disabled:opacity-50 transition-colors"
          >
            <ExternalLink className="w-4 h-4" aria-hidden="true" />
            <span>{saving ? 'Guardando...' : 'Abrir WhatsApp'}</span>
          </button>
        </footer>
      </div>
    </div>
  );
}
