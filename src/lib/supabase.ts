import { createClient } from '@supabase/supabase-js';
import type {
  ConfiguracionPrecio,
  PartidoPublicoFinde,
  PreciosMapa,
} from '../types/database';

const rawSupabaseUrl = import.meta.env.VITE_SUPABASE_URL ?? '';
// Normalizamos la URL por si incluye /rest/v1/ al final en .env
const normalizedSupabaseUrl = rawSupabaseUrl
  .trim()
  .replace(/\/rest\/v1\/?$/i, '')
  .replace(/\/+$/, '');

const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();

export const supabase = createClient(normalizedSupabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
});

export const DEFAULT_PRECIOS: PreciosMapa = {
  equipo: 70,
  grupo_reducido: 6,
  individual: 6,
};

export async function fetchPreciosConfig(): Promise<PreciosMapa> {
  try {
    const { data, error } = await supabase
      .from('configuracion_precios')
      .select('id, clave, nombre_visible, precio');

    if (error || !data || data.length === 0) {
      return DEFAULT_PRECIOS;
    }

    const result: PreciosMapa = { ...DEFAULT_PRECIOS };
    for (const row of data as ConfiguracionPrecio[]) {
      const parsed = Number(row.precio);
      if (!Number.isNaN(parsed) && parsed > 0) {
        if (row.clave === 'equipo') result.equipo = parsed;
        if (row.clave === 'grupo_reducido') result.grupo_reducido = parsed;
        if (row.clave === 'individual') result.individual = parsed;
      }
    }
    return result;
  } catch {
    return DEFAULT_PRECIOS;
  }
}

/**
 * Carga únicamente los partidos confirmados del próximo fin de semana desde la vista pública
 * no sensible (sin teléfonos, emails, Instagram ni datos del cliente principal).
 */
export async function fetchPartidosConfirmadosFinde(): Promise<PartidoPublicoFinde[]> {
  try {
    const { data, error } = await supabase
      .from('vista_partidos_confirmados_finde')
      .select(
        'partido_id, deporte, fecha_partido, hora_partido, categoria, campo, localidad, equipo, rival'
      )
      .order('fecha_partido', { ascending: true })
      .order('hora_partido', { ascending: true });

    if (error || !data) {
      return [];
    }

    return data as PartidoPublicoFinde[];
  } catch {
    return [];
  }
}

export interface CalendarSyncResult {
  synced: boolean;
  eventId?: string | null;
  warning?: string;
}

/**
 * Invoca la Edge Function sync-google-calendar sin bloquear la operativa principal
 * en caso de que Google Calendar aún no esté configurado o falle.
 */
export async function syncGoogleCalendar(
  action: 'create' | 'delete',
  solicitudId: string
): Promise<CalendarSyncResult> {
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();

    const headers: Record<string, string> = {};
    if (session?.access_token) {
      headers.Authorization = `Bearer ${session.access_token}`;
    } else {
      console.warn(
        '[sync-google-calendar] No se encontró access_token activo al invocar la Edge Function.'
      );
    }

    const { data, error } = await supabase.functions.invoke('sync-google-calendar', {
      body: {
        action,
        solicitud_id: solicitudId,
      },
      headers,
    });

    if (error) {
      let responseBody: string | undefined;
      if (error.context && typeof error.context.text === 'function') {
        try {
          responseBody = await error.context.text();
        } catch {
          // ignore
        }
      }
      console.error('[sync-google-calendar] Error al invocar Edge Function:', {
        action,
        solicitudId,
        supabaseUrl: normalizedSupabaseUrl,
        errorName: error.name,
        errorMessage: error.message,
        responseBody,
        error,
      });
      return {
        synced: false,
        warning:
          'Partido actualizado en Supabase. Aviso: error al conectar con Google Calendar (revisa la consola para más detalles).',
      };
    }

    if (data && typeof data === 'object' && 'synced' in data && data.synced === false) {
      console.error('[sync-google-calendar] La Edge Function respondió synced=false:', {
        action,
        solicitudId,
        message: data.message,
        detail: data.detail,
        data,
      });
      return {
        synced: false,
        warning:
          typeof data.message === 'string'
            ? data.message
            : 'Partido guardado en Supabase (Google Calendar pendiente de configurar).',
      };
    }

    return {
      synced: true,
      eventId: data?.google_event_id ?? null,
    };
  } catch (err) {
    console.error('[sync-google-calendar] Excepción inesperada en frontend:', {
      action,
      solicitudId,
      supabaseUrl: normalizedSupabaseUrl,
      err,
    });
    return {
      synced: false,
      warning:
        'Partido actualizado en Supabase. Google Calendar no disponible en este momento.',
    };
  }
}
