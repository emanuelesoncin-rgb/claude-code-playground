# SeguroSmart — Setup

## 1. Instalar dependencias

```bash
npm install
```

## 2. Variables de entorno

Copia `.env.local` y rellena con los valores del dashboard de Supabase:

```bash
cp .env.local .env.local   # ya existe; edítalo
```

| Variable | Dónde encontrarla |
|---|---|
| `EXPO_PUBLIC_SUPABASE_URL` | Supabase → Settings → API → Project URL |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Settings → API → anon public |

## 3. Aplicar migraciones

```bash
# Desarrollo local
supabase start
supabase db push

# Producción
supabase db push --linked
```

## 4. Crear el bucket de Storage

```bash
supabase storage create policy-documents --no-public
```

O en el dashboard: **Storage → New bucket → "policy-documents" → Public: OFF**

## 5. Deploy de las Edge Functions

```bash
# Recordatorios de vencimiento
supabase functions deploy send-reminders
supabase secrets set RESEND_API_KEY=tu_clave_resend
supabase secrets set FROM_EMAIL=noreply@segurosmart.app

# Análisis inteligente de pólizas con Claude
supabase functions deploy analyze-policy

# Claim Router (recomienda póliza para un siniestro)
supabase functions deploy route-claim

# Eliminación de cuenta RGPD (usa el SERVICE_ROLE_KEY que Supabase ya inyecta)
supabase functions deploy delete-account

# Clave de Claude (compartida por analyze-policy y route-claim)
supabase secrets set ANTHROPIC_API_KEY=sk-ant-...
```

> ⚠️ **Modelo de Claude.** Las funciones `analyze-policy` y `route-claim` usan por
> defecto `claude-sonnet-4-20250514`, que está **obsoleto y se retira el 2026-06-15**.
> Cambia al sustituto recomendado (afecta a ambas) sin tocar código con un secret:
>
> ```bash
> supabase secrets set ANTHROPIC_MODEL=claude-sonnet-4-6
> ```

## 6. Programar el cron (pg_cron)

En el dashboard SQL Editor:

```sql
SELECT cron.schedule(
  'send-reminders-daily',
  '0 9 * * *',
  $$
    SELECT net.http_post(
      url    := 'https://TU_PROJECT.supabase.co/functions/v1/send-reminders',
      headers := jsonb_build_object('Authorization', 'Bearer ' || current_setting('app.service_role_key'))
    )
  $$
);
```

## 7. Arrancar la app

```bash
npm start          # Expo Go
npm run android    # emulador Android
npm run ios        # simulador iOS
```

## Estructura de carpetas

```
app/
├── _layout.tsx              # root layout (GestureHandler, auth init)
├── index.tsx                # redirect raíz
├── (auth)/
│   ├── _layout.tsx
│   ├── sign-in.tsx
│   └── sign-up.tsx
├── (tabs)/
│   ├── _layout.tsx          # tab navigator
│   ├── index.tsx            # dashboard / vencimientos
│   ├── policies.tsx         # lista pólizas
│   ├── claims.tsx           # siniestros
│   └── profile.tsx          # perfil + logout
└── policies/
    ├── [id].tsx             # detalle póliza
    └── [id]/documents.tsx   # documentos de la póliza (por implementar)

lib/
├── supabase.ts              # cliente Supabase con SecureStore
├── notifications.ts         # push notifications
└── validators.ts            # schemas Zod

store/
├── auth.store.ts            # sesión + perfil de usuario
├── policies.store.ts        # CRUD pólizas
├── claims.store.ts          # CRUD siniestros
└── documents.store.ts       # upload/download documentos

types/
└── database.ts              # tipos TypeScript de todas las entidades
```
