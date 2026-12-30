-- Endurecimiento de seguridad y rendimiento en Supabase
-- 1. Índice de cobertura para la clave foránea public.solicitudes(fotografo_id)
CREATE INDEX IF NOT EXISTS idx_solicitudes_fotografo_id
  ON public.solicitudes (fotografo_id);

-- 2. Revocar EXECUTE público en la función event_trigger public.rls_auto_enable()
--    El event trigger ensure_rls pertenece a postgres y sigue funcionando igual en DDL,
--    pero deja de estar expuesto a anon / authenticated vía PostgREST.
REVOKE EXECUTE ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated;
