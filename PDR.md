# PRD — MMD Visuals (Web App de Solicitudes y Gestión de Partidos)

## 1. Resumen del Proyecto
Web App (Mobile-First + PWA) para **MMD Visuals** (`@mmdvisuals`), marca de fotografía deportiva gestionada por **dos fotógrafos** (el fundador y Jorge).
- **Objetivo público:** Permitir a equipos y jugadores solicitar cobertura fotográfica de sus partidos de forma rápida desde Instagram (sin bloquear fechas automáticamente).
- **Objetivo interno:** Dashboard privado donde ambos fotógrafos ven las solicitudes entrantes, comparan rentabilidad y conflictos horarios, se asignan partidos sin duplicarse, controlan los pagos y sincronizan automáticamente los partidos confirmados con **Google Calendar**.

---

## 2. Stack Tecnológico y Diseño
- **Frontend:** React + Vite + Tailwind CSS + React Router DOM + Lucide Icons.
- **UI Base:** Utilizar exactamente la estructura visual y estética de las pantallas exportadas de **Stitch**:
  - **Modo Oscuro Extremo:** Fondo `#000000`, tarjetas `#111111`, bordes `#262626`, texto `#FFFFFF` y gris `#A3A3A3`.
  - **Acentos:** Verde lima `#CCFF00` (Prioridad Máxima / Equipo / Confirmado / Pagado), Ámbar `#F59E0B` (Prioridad Media / Grupo Reducido / Pendiente de cobro), Rojo `#EF4444` (Conflicto horario / Rechazar).
  - **Logo:** Usar `/logo.png` (archivo `mmdvisuals-logo-sin-fondo.png` en `public/logo.png`) en todas las cabeceras y como favicon/icono PWA.
- **Backend & Auth:** Supabase (`@supabase/supabase-js`) con variables de entorno `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.
- **Automatización:** Supabase Edge Function (`sync-google-calendar`) para sincronización automática con Google Calendar API vía Service Account.

---

## 3. Modelo de Datos (Ya creado en Supabase)

### Tabla `solicitudes`
- `id` (UUID, PK), `created_at` (TIMESTAMPTZ)
- `tipo_sesion`: `'equipo' | 'grupo_reducido' | 'individual'`
- `cantidad_jugadores`: INTEGER (default 1)
- `precio_estimado`: NUMERIC(6,2)
- `pagado`: BOOLEAN (default false)
- `metodo_pago`: `'bizum' | 'efectivo' | 'transferencia' | null`
- `fecha_pago`: TIMESTAMPTZ | null
- `deporte`: TEXT (default `'Fútbol'`)
- `fecha_partido`: DATE
- `hora_partido`: TIME
- `campo`: TEXT
- `localidad`: TEXT
- `equipo`: TEXT
- `rival`: TEXT | null
- `categoria`: TEXT | null
- `dorsales`: TEXT | null
- `color_equipacion`: TEXT | null
- `nombre_contacto`: TEXT
- `instagram`: TEXT
- `whatsapp`: TEXT
- `notas_cliente`: TEXT | null
- `estado`: ENUM (`'pendiente' | 'confirmado' | 'editando' | 'entregado' | 'rechazado'`)
- `notas_fotografo`: TEXT | null
- `google_event_id`: TEXT | null
- `fotografo_asignado`: TEXT | null
- `fotografo_id`: UUID | null (ref `auth.users.id`)

### Tabla `configuracion_precios`
- `clave`: `'equipo'` (70.00), `'grupo_reducido'` (6.00), `'individual'` (6.00).

---

## 4. Rutas y Requisitos Funcionales

### A. Formulario Público (`/`) — Mobile-First
1. **Cabecera:** Logo `/logo.png` centrado + título *"Solicita cobertura para tu partido"* + subtítulo *"Rellena los datos y te confirmaré disponibilidad por WhatsApp"*.
2. **Selector de Modalidad (3 tarjetas clicables):**
   - **Equipo Completo (`equipo`):** `70€` | Badge verde lima: `Prioridad Máxima`. Oculta campos de jugadores/dorsales. `cantidad_jugadores = 1`, `precio_estimado = 70`.
   - **Grupo Reducido (`grupo_reducido`):** `5–6€ / jugador (Mín. 8 jug.)` | Badge ámbar: `Prioridad Media`. Muestra bloque de jugadores con `cantidad_jugadores` mínimo `8` (default `8`) y calcula `precio_estimado = cantidad_jugadores * 6`.
   - **Jugador Individual (`individual`):** `5–6€ / jugador` | Badge gris: `Sujeto a ruta`. Muestra bloque de jugadores con `cantidad_jugadores` entre `1` y `7` (default `1`) y calcula `precio_estimado = cantidad_jugadores * 6`. Mostrar aviso amable: *"Las sesiones individuales están sujetas a ruta. ¡Si os juntáis 8+ jugadores o el equipo completo (70€), tendréis prioridad!"*.
3. **Campos Condicionales (solo si es `grupo_reducido` o `individual`):**
   - Número de jugadores (selector numérico `-` / `+` respetando mínimos y máximos).
   - `dorsales` (obligatorio, placeholder: `"Ej: 10 o 7, 10, 14"`).
   - `color_equipacion` (obligatorio, placeholder: `"Ej: Camiseta roja y pantalón blanco"`).
4. **Datos del Partido:** Deporte (selector: Fútbol por defecto, Baloncesto, Fútbol Sala, Otro), Fecha, Hora, Campo/Pabellón, Localidad, Tu Equipo, Rival (opcional), Categoría (opcional).
5. **Contacto:** Nombre, Instagram (limpiar/añadir `@` automáticamente), WhatsApp (teléfono).
6. **Envío:** Inserta en Supabase (`solicitudes`) con `estado = 'pendiente'` y redirige a `/confirmacion` pasando los datos del partido en el state de navegación.

### B. Pantalla de Confirmación (`/confirmacion`)
- Icono check verde lima `#CCFF00`, título *"Solicitud recibida"*, texto explicando que se revisará la ruta del fin de semana y se confirmará por WhatsApp/Instagram.
- Tarjeta resumen con Equipo, Fecha, Hora, Campo y Modalidad.
- Botón secundario para volver a `https://instagram.com/mmdvisuals`.

### C. Login Privado (`/login`)
- Autenticación con Supabase Auth (email y contraseña).
- Redirige a `/admin` si la sesión es válida. Proteger `/admin` para que usuarios no autenticados sean redirigidos a `/login`.

### D. Dashboard de Control (`/admin`)
1. **Barra Superior:** Logo `/logo.png` + `"MMD Visuals / Panel de Partidos"`, nombre del usuario logueado y botón `"Cerrar sesión"`.
2. **KPIs Superiores (3 tarjetas):**
   - `Pendientes de revisar`: conteo total de `estado === 'pendiente'`.
   - `Confirmados esta semana`: conteo de partidos confirmados en los próximos 7 días (respetando el filtro `Mis partidos / Todos`).
   - `Ingresos previstos (€)`: suma de `precio_estimado` de partidos `confirmado` + `editando` + `entregado` del mes actual.
3. **Navegación y Filtro Multi-Fotógrafo:**
   - **Pestañas:** `Pendientes`, `Agenda Confirmada`, `Por Editar / Entregar`, `Pagos`, `Historial`.
   - **Interruptor `Mis partidos` | `Todos`:**
     - En `Pendientes`: siempre muestra **todas** las solicitudes entrantes (bandeja compartida).
     - En `Agenda Confirmada`, `Por Editar / Entregar`, `Pagos` e `Historial`: por defecto activo en **`Mis partidos`** (filtra por `fotografo_id === currentUser.id`), con opción de cambiar a **`Todos`** para ver la agenda global de MMD Visuals.
4. **Lógica de Tarjetas de Partido:**
   - **Ordenación en `Pendientes`:** Primero por rentabilidad/prioridad (`precio_estimado DESC`, es decir, Equipos 70€ → Grupos Reducidos → Individuales) y luego por fecha/hora más próxima.
   - **Ordenación en `Agenda Confirmada`:** Cronológica (`fecha_partido ASC, hora_partido ASC`).
   - **Detector de Conflictos Horarios:** Si dos solicitudes (pendientes o confirmadas) coinciden en la misma `fecha_partido` con una diferencia menor a **90 minutos**, mostrar badge de alerta: `⚠️ Conflicto de horario con otra solicitud`.
   - **Etiqueta de Modalidad y Precio:**
     - `EQUIPO • 70€` (verde lima `#CCFF00`)
     - `GRUPO REDUCIDO (8 JUG.) • 48€` (ámbar)
     - `3 JUGADORES • 18€` o `1 JUGADOR • 6€` (gris)
   - **Insignia de Fotógrafo:** En partidos confirmados/posteriores, mostrar píldora discreta `📷 [fotografo_asignado]` y badge `📅 En Calendar` si `google_event_id` no es nulo.
   - **Insignia de Pago:** `PAGADO` (verde) o `PENDIENTE DE COBRO` (ámbar).
5. **Acciones por Pestaña:**
   - **`Pendientes`:**
     - `✅ Aceptar`: Actualiza `estado = 'confirmado'`, `fotografo_id = user.id`, `fotografo_asignado = user.user_metadata?.nombre || user.email.split('@')[0]`. Llama a la Edge Function `sync-google-calendar` (`action: 'create'`).
     - `❌ Rechazar`: Actualiza `estado = 'rechazado'`.
   - **`Agenda Confirmada`:**
     - `📸 Marcar como Fotografiado (Pasar a Edición)`: Cambia `estado = 'editando'`.
     - `❌ Cancelar`: Cambia `estado = 'rechazado'` y llama a `sync-google-calendar` (`action: 'delete'`) si tiene `google_event_id`.
   - **`Por Editar / Entregar`:**
     - `✅ Marcar como Entregado`: Cambia `estado = 'entregado'`.
   - **Botones Rápidos (en todas las tarjetas):**
     - `📍 Maps`: Abre `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(campo + ' ' + localidad)}`.
     - `💬 WhatsApp`: Limpia el teléfono (añade prefijo `34` si tiene 9 dígitos) y abre `https://wa.me/${tel}?text=${encodeURIComponent(mensaje)}` con plantilla contextual según el estado:
       - *Confirmar:* "¡Hola [nombre]! Soy de MMD Visuals 📸. Te confirmo que cubriremos tu partido [equipo] el [fecha] a las [hora] en [campo]. ¡Nos vemos allí!"
       - *Rechazar:* "¡Hola [nombre]! Gracias por escribir a MMD Visuals. Esta vez no nos cuadra la ruta para cubrir el partido del [fecha], ¡esperamos coincidir en el próximo!"
6. **Pestaña `Pagos` (Control de Caja):**
   - **3 KPIs específicos:** `Cobrado este mes (€)`, `Pendiente de cobro (€)`, `Total previsto (€)`.
   - **Subfiltro:** `Pendientes de pago` (por defecto, excluye rechazados) | `Pagados`.
   - Cada tarjeta permite:
     - Editar rápidamente el `precio_estimado` (por si se sumó un jugador en el campo).
     - Elegir `metodo_pago` (`Bizum`, `Efectivo`, `Transferencia`).
     - Pulsar `✅ Confirmar Pago` (actualiza `pagado = true`, `metodo_pago`, `fecha_pago = now()`).
     - Pulsar `💬 Recordar pago` (abre WhatsApp con mensaje educado recordando el importe pendiente).

---

## 5. Integración Google Calendar (Supabase Edge Function)
Crear la Edge Function en `supabase/functions/sync-google-calendar/index.ts`:
- **Entrada JSON:** `{ action: 'create' | 'delete', solicitud_id: string }`.
- **Autenticación Google:** Firmar JWT con `GOOGLE_SERVICE_ACCOUNT_EMAIL` y `GOOGLE_PRIVATE_KEY` (usando Web Crypto API estándar de Deno) para obtener un `access_token` con scope `https://www.googleapis.com/auth/calendar`.
- **Calendario destino:** Usar `GOOGLE_CALENDAR_ID` (y opcionalmente soportar `GOOGLE_CALENDAR_ID_JORGE` si `fotografo_asignado` es Jorge, con fallback al calendario principal).
- **Si `action === 'create'`:**
  - Crear evento con duración de **2 horas** desde `fecha_partido` + `hora_partido` (zona horaria `Europe/Madrid`).
  - Título: `⚽ [equipo] vs [rival] ([precio_estimado]€)` (o sin rival si está vacío).
  - Ubicación: `[campo], [localidad]`.
  - Descripción: Modalidad, cantidad de jugadores, dorsales, color de equipación, contacto (`nombre_contacto`, `@instagram`, enlace `https://wa.me/...`) y estado de pago.
  - Guardar el `event.id` devuelto en `solicitudes.google_event_id`.
- **Si `action === 'delete'`:**
  - Borrar el evento usando `solicitudes.google_event_id` y poner `google_event_id = null`.
- Manejar errores de forma que si Google Calendar no está configurado todavía, el partido **igualmente se confirme en Supabase** sin bloquear al usuario (mostrando un toast informativo).

---

## 6. Instrucciones de Entrega
1. Crea la estructura completa del proyecto en Vite + React + Tailwind CSS.
2. Configura `manifest.json` básico para poder instalar la web como PWA en móviles.
3. Incluye un archivo `.env.example` con las variables necesarias.
4. Asegura que toda la interfaz esté en **español**, sea 100% responsive y respete el diseño Dark Mode de MMD Visuals.