// Supabase Edge Function: sync-google-calendar
// Sincroniza partidos confirmados/cancelados de MMD Visuals con Google Calendar API vía Service Account

import { createClient } from 'npm:@supabase/supabase-js@2.49.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonResponse(payload: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
    },
  });
}

interface SyncRequestPayload {
  action: 'create' | 'delete';
  solicitud_id: string;
}

function base64UrlEncodeBytes(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlEncodeString(str: string): string {
  return base64UrlEncodeBytes(new TextEncoder().encode(str));
}

function pemToArrayBuffer(pem: string): ArrayBuffer {
  const normalized = pem
    .trim()
    .replace(/^["']+|["']+$/g, '')
    .replace(/\\n/g, '\n')
    .replace(/-----BEGIN [A-Z ]*PRIVATE KEY-----/g, '')
    .replace(/-----END [A-Z ]*PRIVATE KEY-----/g, '')
    .replace(/[^A-Za-z0-9+/=]/g, '');

  const binaryDer = atob(normalized);
  const bytes = new Uint8Array(binaryDer.length);
  for (let i = 0; i < binaryDer.length; i += 1) {
    bytes[i] = binaryDer.charCodeAt(i);
  }
  return bytes.buffer;
}

/**
 * Firma un JWT RS256 con Web Crypto API estándar de Deno y obtiene un access_token de Google OAuth2.
 */
async function getGoogleAccessToken(
  serviceAccountEmail: string,
  privateKeyPem: string
): Promise<string> {
  const now = Math.floor(Date.now() / 1000);

  const header = { alg: 'RS256', typ: 'JWT' };
  const claimSet = {
    iss: serviceAccountEmail.trim(),
    scope: 'https://www.googleapis.com/auth/calendar',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  };

  const unsignedToken = `${base64UrlEncodeString(JSON.stringify(header))}.${base64UrlEncodeString(
    JSON.stringify(claimSet)
  )}`;

  const keyData = pemToArrayBuffer(privateKeyPem);
  const cryptoKey = await crypto.subtle.importKey(
    'pkcs8',
    keyData,
    {
      name: 'RSASSA-PKCS1-v1_5',
      hash: 'SHA-256',
    },
    false,
    ['sign']
  );

  const signatureBuffer = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    cryptoKey,
    new TextEncoder().encode(unsignedToken)
  );

  const jwt = `${unsignedToken}.${base64UrlEncodeBytes(new Uint8Array(signatureBuffer))}`;

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt,
    }),
  });

  if (!tokenRes.ok) {
    const errText = await tokenRes.text();
    throw new Error(`Error OAuth Google (${tokenRes.status}): ${errText}`);
  }

  const tokenJson = (await tokenRes.json()) as { access_token: string };
  return tokenJson.access_token;
}

/**
 * Calcula fecha/hora de inicio y fin (+2 horas) respetando cambio de día en formato local ISO sin Z
 * para usar con timeZone: 'Europe/Madrid' en Google Calendar API.
 */
function buildStartAndEndDateTime(
  fechaPartido: string,
  horaPartido: string
): { startLocal: string; endLocal: string } {
  const [year, month, day] = fechaPartido.split('-').map(Number);
  const timeParts = horaPartido.split(':').map(Number);
  const hours = timeParts[0] || 0;
  const minutes = timeParts[1] || 0;

  const startUtc = new Date(Date.UTC(year, month - 1, day, hours, minutes, 0));
  const endUtc = new Date(startUtc.getTime() + 2 * 60 * 60 * 1000);

  const pad = (n: number) => String(n).padStart(2, '0');
  const formatLocalIso = (d: Date) =>
    `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(
      d.getUTCHours()
    )}:${pad(d.getUTCMinutes())}:00`;

  return {
    startLocal: formatLocalIso(startUtc),
    endLocal: formatLocalIso(endUtc),
  };
}

function cleanPhone(raw: string): string {
  let digits = (raw ?? '').replace(/\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.length === 9) digits = `34${digits}`;
  return digits;
}

function formatModalityName(tipo: string): string {
  if (tipo === 'equipo') return 'Equipo Completo';
  if (tipo === 'grupo_reducido') return 'Grupo Reducido';
  return 'Jugador Individual';
}

Deno.serve(async (req: Request) => {
  // Preflight CORS
  if (req.method === 'OPTIONS') {
    return new Response('ok', { status: 200, headers: corsHeaders });
  }

  try {
    console.log('[sync-google-calendar] Petición recibida:', req.method);

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';

    // Verificamos que la petición venga de un fotógrafo autenticado
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      console.error('[sync-google-calendar] Falta header Authorization');
      return jsonResponse({ synced: false, message: 'No autorizado (falta token de sesión).' }, 401);
    }

    if (supabaseUrl && supabaseAnonKey) {
      const userClient = createClient(supabaseUrl, supabaseAnonKey, {
        global: { headers: { Authorization: authHeader } },
      });
      const {
        data: { user },
        error: authErr,
      } = await userClient.auth.getUser();
      if (authErr || !user) {
        console.error('[sync-google-calendar] Token inválido o expirado:', authErr?.message);
        return jsonResponse(
          { synced: false, message: 'Sesión inválida o expirada.', detail: authErr?.message },
          401
        );
      }
      console.log('[sync-google-calendar] Usuario autenticado:', user.email ?? user.id);
    }

    const body = (await req.json()) as SyncRequestPayload;
    const { action, solicitud_id } = body;
    console.log('[sync-google-calendar] Payload:', { action, solicitud_id });

    if (!solicitud_id || (action !== 'create' && action !== 'delete')) {
      console.error('[sync-google-calendar] Parámetros inválidos:', body);
      return jsonResponse(
        { synced: false, message: 'Parámetros action o solicitud_id inválidos.' },
        400
      );
    }

    const serviceEmail = Deno.env.get('GOOGLE_SERVICE_ACCOUNT_EMAIL')?.trim();
    const privateKey = Deno.env.get('GOOGLE_PRIVATE_KEY');
    const mainCalendarId = Deno.env.get('GOOGLE_CALENDAR_ID')?.trim();
    const jorgeCalendarId = Deno.env.get('GOOGLE_CALENDAR_ID_JORGE')?.trim();

    if (!serviceEmail || !privateKey || !mainCalendarId) {
      console.warn('[sync-google-calendar] Secrets incompletos:', {
        hasEmail: Boolean(serviceEmail),
        hasPrivateKey: Boolean(privateKey),
        hasMainCalendarId: Boolean(mainCalendarId),
        hasJorgeCalendarId: Boolean(jorgeCalendarId),
      });
      return jsonResponse({
        synced: false,
        message:
          'Partido actualizado en Supabase. Configura los secrets de Google Calendar para activar la sincronización.',
      });
    }

    const adminClient = createClient(supabaseUrl, supabaseServiceKey);

    const { data: solicitud, error: fetchError } = await adminClient
      .from('solicitudes')
      .select('*')
      .eq('id', solicitud_id)
      .single();

    if (fetchError || !solicitud) {
      console.error('[sync-google-calendar] Solicitud no encontrada:', fetchError?.message);
      return jsonResponse(
        { synced: false, message: 'No se encontró la solicitud en Supabase.' },
        404
      );
    }

    // Selección de calendario destino (soporte opcional para calendario específico de Jorge con fallback al principal)
    const isJorge =
      typeof solicitud.fotografo_asignado === 'string' &&
      solicitud.fotografo_asignado.toLowerCase().includes('jorge');
    const targetCalendarId = isJorge && jorgeCalendarId ? jorgeCalendarId : mainCalendarId;

    console.log('[sync-google-calendar] Obteniendo access_token Google para calendario:', {
      targetCalendarId,
      fotografo: solicitud.fotografo_asignado,
    });

    const accessToken = await getGoogleAccessToken(serviceEmail, privateKey);

    if (action === 'create') {
      const { startLocal, endLocal } = buildStartAndEndDateTime(
        solicitud.fecha_partido,
        solicitud.hora_partido
      );

      const precioNum = Number(solicitud.precio_estimado || 0);
      const precioTexto = Number.isInteger(precioNum) ? `${precioNum}` : precioNum.toFixed(2);
      const matchTitle = solicitud.rival
        ? `⚽ ${solicitud.equipo} vs ${solicitud.rival} (${precioTexto}€)`
        : `⚽ ${solicitud.equipo} (${precioTexto}€)`;

      const waLink = `https://wa.me/${cleanPhone(solicitud.whatsapp)}`;
      const igHandle = solicitud.instagram?.startsWith('@')
        ? solicitud.instagram
        : `@${solicitud.instagram ?? ''}`;

      const descriptionLines = [
        `📸 MMD Visuals — Cobertura Confirmada`,
        `Fotógrafo asignado: ${solicitud.fotografo_asignado ?? 'Sin especificar'}`,
        `Deporte: ${solicitud.deporte}${solicitud.categoria ? ` (${solicitud.categoria})` : ''}`,
        `Modalidad: ${formatModalityName(solicitud.tipo_sesion)}`,
        `Jugadores: ${solicitud.cantidad_jugadores}`,
        ...(solicitud.dorsales ? [`Dorsales: ${solicitud.dorsales}`] : []),
        ...(solicitud.color_equipacion ? [`Equipación: ${solicitud.color_equipacion}`] : []),
        ``,
        `👤 Contacto: ${solicitud.nombre_contacto}`,
        `Instagram: ${igHandle}`,
        `WhatsApp: ${waLink}`,
        `💰 Pago: ${solicitud.pagado ? 'PAGADO' : 'PENDIENTE DE COBRO'} (${precioTexto}€)`,
        ...(solicitud.notas_cliente ? [``, `Notas cliente: ${solicitud.notas_cliente}`] : []),
      ];

      const calendarEventPayload = {
        summary: matchTitle,
        location: `${solicitud.campo}, ${solicitud.localidad}`,
        description: descriptionLines.join('\n'),
        start: {
          dateTime: startLocal,
          timeZone: 'Europe/Madrid',
        },
        end: {
          dateTime: endLocal,
          timeZone: 'Europe/Madrid',
        },
      };

      const calRes = await fetch(
        `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
          targetCalendarId
        )}/events`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(calendarEventPayload),
        }
      );

      if (!calRes.ok) {
        const errBody = await calRes.text();
        console.error('[sync-google-calendar] Error de Google Calendar API:', {
          status: calRes.status,
          targetCalendarId,
          errBody,
        });
        return jsonResponse({
          synced: false,
          message: `Partido confirmado en Supabase, pero Google Calendar devolvió error (${calRes.status}).`,
          detail: errBody,
        });
      }

      const createdEvent = (await calRes.json()) as { id: string };
      console.log('[sync-google-calendar] Evento creado en Google Calendar:', createdEvent.id);

      const { error: updateErr } = await adminClient
        .from('solicitudes')
        .update({ google_event_id: createdEvent.id })
        .eq('id', solicitud_id);

      if (updateErr) {
        console.error(
          '[sync-google-calendar] Evento creado pero falló guardar google_event_id:',
          updateErr.message
        );
      }

      return jsonResponse({
        synced: true,
        google_event_id: createdEvent.id,
      });
    }

    // action === 'delete'
    if (solicitud.google_event_id) {
      const delRes = await fetch(
        `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
          targetCalendarId
        )}/events/${encodeURIComponent(solicitud.google_event_id)}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );

      if (
        !delRes.ok &&
        delRes.status !== 404 &&
        delRes.status !== 410 &&
        targetCalendarId !== mainCalendarId
      ) {
        await fetch(
          `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
            mainCalendarId
          )}/events/${encodeURIComponent(solicitud.google_event_id)}`,
          {
            method: 'DELETE',
            headers: {
              Authorization: `Bearer ${accessToken}`,
            },
          }
        );
      }

      await adminClient
        .from('solicitudes')
        .update({ google_event_id: null })
        .eq('id', solicitud_id);

      console.log('[sync-google-calendar] Evento eliminado:', solicitud.google_event_id);
    }

    return jsonResponse({ synced: true, google_event_id: null });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[sync-google-calendar] Excepción capturada:', message);
    return jsonResponse({
      synced: false,
      message: 'Partido guardado en Supabase. Sincronización con Calendar no disponible.',
      detail: message,
    });
  }
});
