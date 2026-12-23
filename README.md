# FrontierCare CR

App web instalable para controlar el mantenimiento de una Nissan Frontier. Usa Next.js, Supabase y Vercel, con un solo usuario y un solo vehículo.

## Probarla sin configurar nada

Necesitás Node.js 20.9 o más nuevo (22 para correr las pruebas).

```bash
npm install
npm run dev
```

Abrí http://localhost:3000. Sin claves de Supabase, la app usa servicios inventados que quedan en tu navegador, y lo avisa arriba.

## 1. Crear la base en Supabase

1. Creá un proyecto gratuito en https://supabase.com/dashboard.
2. En **Authentication**, creá tu usuario con correo y contraseña.
3. En las opciones generales de Authentication, desactivá **Allow new users to sign up**. Así nadie más puede crear una cuenta.
4. En `sql/03_seed.sql`, revisá la fecha de compra y los kilometrajes. Actualizá el kilometraje actual si cambió.
5. En **SQL Editor**, ejecutá los scripts de `sql/` uno por uno y en orden, del `01` al `08`. Cada uno termina con una consulta de control, salvo el `01` y el `02`. Si un script falla, no deja cambios a medias.

La app necesita los scripts del `01` al `08`. Del `09` al `12` cargan los mantenimientos anteriores y ajustan intervalos. Del `12` usá solo `12_limpieza_y_aditivo_v2.sql`. El `13` es opcional: alarga a 48 meses el plazo de diferenciales y transfer.

## 2. Conectar la app

1. Copiá `.env.example` como `.env.local`.
2. Completá `NEXT_PUBLIC_SUPABASE_URL` con la dirección del proyecto.
3. Completá `NEXT_PUBLIC_SUPABASE_ANON_KEY` con la clave **publishable**, que está en **Settings > API Keys**. También sirve la clave `anon`, pero Supabase anunció que la retira a principios de 2027.
4. Reiniciá `npm run dev` y entrá con tu usuario.

No uses la clave `secret` ni `service_role`: estas variables llegan al navegador.

## 3. Publicar en Vercel

1. Subí esta carpeta a un repositorio privado de GitHub. `.env.local` queda afuera por `.gitignore`.
2. En Vercel, importá el repositorio.
3. Cargá las mismas dos variables de entorno y desplegá.
4. Abrí `https://TU-APP.vercel.app/api/health`. Tiene que responder `{"ok":true}`.

Si cambiás una variable, volvé a desplegar: Next.js las incorpora al compilar.

## 4. Instalarla en el celular

- **Android (Chrome):** menú > Instalar app.
- **iPhone (Safari):** Compartir > Agregar a inicio.

La app necesita internet para leer y guardar.

## 5. Evitar la pausa de Supabase

Supabase pausa los proyectos gratuitos con poca actividad durante 7 días y [recomienda algunas consultas por día](https://supabase.com/docs/guides/platform/free-project-pausing). `.github/workflows/keep-alive.yml` llama a `/api/health` cuatro veces por día.

Para activarlo, creá en GitHub la variable `APP_URL` con la dirección de tu app, en **Settings > Secrets and variables > Actions > Variables**. Probalo desde **Actions > Mantener activo Supabase > Run workflow**.

Supabase no publica un mínimo exacto de consultas, así que esto reduce el riesgo pero no lo elimina. Si el proyecto se pausa, Supabase avisa por correo y se restaura desde su panel.

En repositorios públicos, GitHub desactiva las tareas programadas después de 60 días sin actividad.

## Respaldos

El plan gratuito de Supabase no incluye respaldos automáticos. Exportá tus datos cada tanto.

## Verificar cambios

```bash
npm run typecheck
npm test
```
