# Gastos Familia — Next.js + Supabase + Vercel

App web de control de gastos (familia y negocios pequeños) en JavaScript, sin Python.

## Características
- Resumen mensual: ingresos, gastos, saldo, presupuesto con progreso, pagos pendientes y créditos.
- Agregar gastos/ingresos con categoría y nota; listar y borrar movimientos.
- Pagos fijos mensuales: validar «Ya pagué» o omitir; se generan como gastos.
- Créditos: monto, tasa mensual, cuota (automática o manual), fechas, cota, amortización y opción de incluir la cuota en pagos fijos.
- Avisos push (pop-up): un aviso por pago y mes, con botones «Ya pagué»/«Omitir» en Android.
- Dos divisiones (Familia / Negocios pequeños), creables, y división operativa por usuario.

## 1. Crear el proyecto en Supabase
1. Crea un proyecto en supabase.com (región más cercana, p. ej. South America São Paulo).
2. Entra en **SQL Editor** y ejecuta el contenido de `supabase/schema.sql`.
3. En **Authentication → Providers → Email**: activa Email y **desactiva «Confirm email»** para que puedas entrar de inmediato con la contraseña (o decide confirmar el correo).
4. Copia la URL del proyecto y la clave **anon public** de **Project Settings → API**.

## 2. Instalar y probar en local
```bash
npm install
cp .env.example .env.local
# edita .env.local con:
# NEXT_PUBLIC_SUPABASE_URL=...
# NEXT_PUBLIC_SUPABASE_ANON_KEY=...
# NEXT_PUBLIC_VAPID_PUBLIC_KEY=...
# VAPID_PRIVATE_KEY=...
# VAPID_SUBJECT=mailto:tu@correo.com
# CRON_SECRET=...
npm run dev
```
Genera claves VAPID con:
```bash
npx web-push generate-vapid-keys
```
Copia la pública a `NEXT_PUBLIC_VAPID_PUBLIC_KEY` y la privada a `VAPID_PRIVATE_KEY`.

Crea una cuenta en `/login` (Crear cuenta). La primera división quedará como operativa por defecto.

## 3. Desplegar en Vercel
Opción A (recomendada): crea un repositorio GitHub con este proyecto y en Vercel elige **Add New → Project → Import** ese repo.
Opción B: `npx vercel` desde la carpeta.

Variables de entorno en Vercel (Project → Settings → Environment Variables):
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (clave **service_role**, solo servidor)
- `NEXT_PUBLIC_VAPID_PUBLIC_KEY`
- `VAPID_PRIVATE_KEY`
- `VAPID_SUBJECT=mailto:tu@correo.com`
- `CRON_SECRET` (cadena larga aleatoria)

Deploy. Luego prueba el cron manualmente:
```bash
curl -H "Authorization: Bearer $CRON_SECRET" https://TU-APP.vercel.app/api/avisos
```

## 4. Avisos automáticos
`vercel.json` ejecuta `/api/avisos` todos los días a las **13:00 UTC = 08:00 en Ecuador**.
En planes de Vercel el cron diario está disponible; si tu plan lo limita, programa una llamada externa a esa URL con la misma cabecera.

El cron envía un aviso por cada pago fijo ya vencido y sin avisar en el mes; los botones del aviso marcan el pago/omisión sin abrir la app (Android). En iPhone, tocar el aviso abre la app.

## Notas
- La base de datos es Supabase (Postgres) con políticas RLS: todos los usuarios autenticados comparten los datos de la aplicación (modelo familiar actual). Si quieres aislar cada familia, hay que ajustar RLS por grupo.
- Los datos antiguos (SQLite) no se migran automáticamente; si quieres, prepárame la importación.
- `SUPABASE_SERVICE_ROLE_KEY` nunca se usa en el navegador; solo en las rutas de API/cron.
