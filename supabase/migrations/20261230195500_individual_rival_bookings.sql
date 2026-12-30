-- Migración: Reserva anticipada individual / jugador rival vinculada a partidos confirmados del fin de semana
-- Garantiza aislamiento total respecto a public.solicitudes (nunca altera ni cancela la reserva principal del equipo)
-- y expone únicamente campos no sensibles para el próximo fin de semana mediante RLS + vista con security_invoker.

CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;

-- 1. Proyección pública no sensible de partidos confirmados (sin teléfonos, emails, Instagram, precios ni contacto)
CREATE TABLE IF NOT EXISTS public.partidos_publicos_finde (
  partido_id uuid PRIMARY KEY REFERENCES public.solicitudes(id) ON DELETE CASCADE,
  deporte text NOT NULL,
  fecha_partido date NOT NULL,
  hora_partido time NOT NULL,
  categoria text NULL,
  campo text NOT NULL,
  localidad text NOT NULL,
  equipo text NOT NULL,
  rival text NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_partidos_publicos_fecha
  ON public.partidos_publicos_finde (fecha_partido, hora_partido);

CREATE INDEX IF NOT EXISTS idx_solicitudes_confirmados_fecha
  ON public.solicitudes (fecha_partido, hora_partido)
  WHERE estado = 'confirmado';

-- Función trigger en esquema privado (no expuesta como RPC público)
CREATE OR REPLACE FUNCTION private.sync_partido_publico()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    DELETE FROM public.partidos_publicos_finde WHERE partido_id = OLD.id;
    RETURN OLD;
  END IF;

  IF NEW.estado = 'confirmado' THEN
    INSERT INTO public.partidos_publicos_finde (
      partido_id,
      deporte,
      fecha_partido,
      hora_partido,
      categoria,
      campo,
      localidad,
      equipo,
      rival,
      updated_at
    )
    VALUES (
      NEW.id,
      NEW.deporte,
      NEW.fecha_partido,
      NEW.hora_partido,
      NEW.categoria,
      NEW.campo,
      NEW.localidad,
      NEW.equipo,
      NEW.rival,
      now()
    )
    ON CONFLICT (partido_id) DO UPDATE SET
      deporte = EXCLUDED.deporte,
      fecha_partido = EXCLUDED.fecha_partido,
      hora_partido = EXCLUDED.hora_partido,
      categoria = EXCLUDED.categoria,
      campo = EXCLUDED.campo,
      localidad = EXCLUDED.localidad,
      equipo = EXCLUDED.equipo,
      rival = EXCLUDED.rival,
      updated_at = now();
  ELSE
    DELETE FROM public.partidos_publicos_finde WHERE partido_id = NEW.id;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.sync_partido_publico() FROM PUBLIC;

DROP TRIGGER IF EXISTS trg_sync_partido_publico ON public.solicitudes;
CREATE TRIGGER trg_sync_partido_publico
  AFTER INSERT OR UPDATE OR DELETE ON public.solicitudes
  FOR EACH ROW
  EXECUTE FUNCTION private.sync_partido_publico();

-- Backfill de partidos confirmados ya existentes
INSERT INTO public.partidos_publicos_finde (
  partido_id,
  deporte,
  fecha_partido,
  hora_partido,
  categoria,
  campo,
  localidad,
  equipo,
  rival,
  updated_at
)
SELECT
  s.id,
  s.deporte,
  s.fecha_partido,
  s.hora_partido,
  s.categoria,
  s.campo,
  s.localidad,
  s.equipo,
  s.rival,
  now()
FROM public.solicitudes s
WHERE s.estado = 'confirmado'
ON CONFLICT (partido_id) DO UPDATE SET
  deporte = EXCLUDED.deporte,
  fecha_partido = EXCLUDED.fecha_partido,
  hora_partido = EXCLUDED.hora_partido,
  categoria = EXCLUDED.categoria,
  campo = EXCLUDED.campo,
  localidad = EXCLUDED.localidad,
  equipo = EXCLUDED.equipo,
  rival = EXCLUDED.rival,
  updated_at = now();

ALTER TABLE public.partidos_publicos_finde ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.partidos_publicos_finde FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.partidos_publicos_finde TO anon, authenticated;

DROP POLICY IF EXISTS "Lectura publica partidos confirmados proximo finde" ON public.partidos_publicos_finde;
CREATE POLICY "Lectura publica partidos confirmados proximo finde"
  ON public.partidos_publicos_finde
  FOR SELECT
  TO anon, authenticated
  USING (
    fecha_partido >= (timezone('Europe/Madrid', now()))::date
    AND EXTRACT(ISODOW FROM fecha_partido) IN (5, 6, 7)
    AND fecha_partido <= (
      (timezone('Europe/Madrid', now()))::date
      + (7 - EXTRACT(ISODOW FROM (timezone('Europe/Madrid', now()))::date))::int
    )
  );

-- Vista pública segura (security_invoker = true respeta estrictamente el RLS anterior)
CREATE OR REPLACE VIEW public.vista_partidos_confirmados_finde
WITH (security_invoker = true)
AS
SELECT
  partido_id,
  deporte,
  fecha_partido,
  hora_partido,
  categoria,
  campo,
  localidad,
  equipo,
  rival
FROM public.partidos_publicos_finde
ORDER BY fecha_partido ASC, hora_partido ASC;

REVOKE ALL ON public.vista_partidos_confirmados_finde FROM PUBLIC;
GRANT SELECT ON public.vista_partidos_confirmados_finde TO anon, authenticated;

-- 2. Tabla dedicada para reservas anticipadas individuales / jugador rival vinculadas a partido_id
CREATE TABLE IF NOT EXISTS public.solicitudes_individuales_partido (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  partido_id uuid NOT NULL REFERENCES public.solicitudes(id) ON DELETE RESTRICT,
  tipo_solicitud text NOT NULL DEFAULT 'individual_rival'
    CHECK (tipo_solicitud IN ('individual_rival')),
  equipo_objetivo text NOT NULL DEFAULT 'rival'
    CHECK (equipo_objetivo IN ('rival', 'local')),
  dorsal text NOT NULL
    CHECK (char_length(trim(dorsal)) BETWEEN 1 AND 12),
  nombre_o_apodo text NOT NULL
    CHECK (char_length(trim(nombre_o_apodo)) BETWEEN 1 AND 80),
  posicion_o_banda text NULL
    CHECK (posicion_o_banda IS NULL OR char_length(trim(posicion_o_banda)) <= 80),
  contacto_tutor_o_jugador text NOT NULL
    CHECK (char_length(regexp_replace(contacto_tutor_o_jugador, '\D', '', 'g')) >= 9),
  estado_revision text NOT NULL DEFAULT 'pendiente'
    CHECK (estado_revision IN ('pendiente', 'confirmado', 'rechazado')),
  precio_interno numeric(10, 2) NULL
    CHECK (precio_interno IS NULL OR precio_interno >= 0),
  pagado boolean NOT NULL DEFAULT false,
  metodo_pago text NULL
    CHECK (metodo_pago IS NULL OR metodo_pago IN ('bizum', 'efectivo', 'transferencia')),
  fecha_pago timestamptz NULL,
  notas_internas text NULL
);

CREATE INDEX IF NOT EXISTS idx_sol_ind_partido_id
  ON public.solicitudes_individuales_partido (partido_id);

CREATE INDEX IF NOT EXISTS idx_sol_ind_estado_revision
  ON public.solicitudes_individuales_partido (estado_revision);

-- Trigger BEFORE INSERT en esquema privado para fijar precio_interno oficial cuando lo crea un cliente público
CREATE OR REPLACE FUNCTION private.prepare_solicitud_individual_rival()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_precio_individual numeric(10, 2);
BEGIN
  SELECT cp.precio
    INTO v_precio_individual
  FROM public.configuracion_precios cp
  WHERE cp.clave = 'individual'
  LIMIT 1;

  IF current_user = 'anon' OR NEW.precio_interno IS NULL THEN
    NEW.precio_interno := COALESCE(v_precio_individual, 6.00);
  END IF;

  NEW.dorsal := trim(NEW.dorsal);
  NEW.nombre_o_apodo := trim(NEW.nombre_o_apodo);
  IF NEW.posicion_o_banda IS NOT NULL THEN
    NEW.posicion_o_banda := NULLIF(trim(NEW.posicion_o_banda), '');
  END IF;
  NEW.contacto_tutor_o_jugador := trim(NEW.contacto_tutor_o_jugador);

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.prepare_solicitud_individual_rival() FROM PUBLIC;

DROP TRIGGER IF EXISTS trg_prepare_solicitud_individual_rival ON public.solicitudes_individuales_partido;
CREATE TRIGGER trg_prepare_solicitud_individual_rival
  BEFORE INSERT ON public.solicitudes_individuales_partido
  FOR EACH ROW
  EXECUTE FUNCTION private.prepare_solicitud_individual_rival();

ALTER TABLE public.solicitudes_individuales_partido ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.solicitudes_individuales_partido FROM PUBLIC, anon, authenticated;
GRANT INSERT ON public.solicitudes_individuales_partido TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.solicitudes_individuales_partido TO authenticated;

-- El cliente público (anon) solo puede crear solicitudes pendientes vinculadas a un partido confirmado del próximo finde
DROP POLICY IF EXISTS "Publico inserta solicitud individual rival" ON public.solicitudes_individuales_partido;
CREATE POLICY "Publico inserta solicitud individual rival"
  ON public.solicitudes_individuales_partido
  FOR INSERT
  TO anon
  WITH CHECK (
    tipo_solicitud = 'individual_rival'
    AND estado_revision = 'pendiente'
    AND pagado = false
    AND metodo_pago IS NULL
    AND fecha_pago IS NULL
    AND notas_internas IS NULL
    AND EXISTS (
      SELECT 1
      FROM public.partidos_publicos_finde p
      WHERE p.partido_id = solicitudes_individuales_partido.partido_id
    )
  );

-- Fotógrafos autenticados gestionan todas las solicitudes individuales vinculadas
DROP POLICY IF EXISTS "Admin lee solicitudes individuales" ON public.solicitudes_individuales_partido;
CREATE POLICY "Admin lee solicitudes individuales"
  ON public.solicitudes_individuales_partido
  FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Admin inserta solicitudes individuales" ON public.solicitudes_individuales_partido;
CREATE POLICY "Admin inserta solicitudes individuales"
  ON public.solicitudes_individuales_partido
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "Admin actualiza solicitudes individuales" ON public.solicitudes_individuales_partido;
CREATE POLICY "Admin actualiza solicitudes individuales"
  ON public.solicitudes_individuales_partido
  FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Admin borra solicitudes individuales" ON public.solicitudes_individuales_partido;
CREATE POLICY "Admin borra solicitudes individuales"
  ON public.solicitudes_individuales_partido
  FOR DELETE
  TO authenticated
  USING (true);

-- Realtime para el panel de fotógrafos (idempotente)
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.solicitudes_individuales_partido;
EXCEPTION
  WHEN duplicate_object THEN NULL;
  WHEN undefined_object THEN NULL;
END $$;
