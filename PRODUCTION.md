# SeguroSmart — Guía de producción

Cómo construir, configurar y publicar SeguroSmart en staging y producción.

> ⚠️ **Tras tomar esta rama, ejecuta `npm install`** (se han añadido dependencias:
> `@sentry/react-native`, `expo-sharing`, `expo-build-properties`,
> `babel-plugin-transform-remove-console`). Después alinea versiones nativas con
> `npx expo install --fix`.

---

## 1. Entornos y variantes

La app se construye en tres variantes, seleccionadas por `APP_VARIANT` (la inyecta
el perfil de `eas.json`). `app.config.ts` traduce la variante a nombre, bundle ID y scheme:

| Variante (`APP_VARIANT`) | Perfil EAS   | Nombre                | Bundle ID                  | Canal OTA   |
| ------------------------ | ------------ | --------------------- | -------------------------- | ----------- |
| `development`            | development  | SeguroSmart Dev       | `app.segurosmart.dev`      | development |
| `preview`                | preview      | SeguroSmart (Staging) | `app.segurosmart.staging`  | staging     |
| `production`             | production   | SeguroSmart           | `app.segurosmart`          | production  |

Tener bundle IDs distintos permite instalar las tres en el mismo dispositivo.

En runtime, la variante se lee desde `Constants.expoConfig.extra.variant` (ver `lib/env.ts`).

---

## 2. Variables de entorno

Solo las `EXPO_PUBLIC_*` se incluyen en el bundle del cliente. Ver `.env.example`.

| Variable                        | Ámbito        | Descripción                                  |
| ------------------------------- | ------------- | -------------------------------------------- |
| `EXPO_PUBLIC_SUPABASE_URL`      | cliente       | URL del proyecto Supabase                    |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | cliente       | anon key (pública)                           |
| `EXPO_PUBLIC_SENTRY_DSN`        | cliente       | DSN de Sentry (vacío = desactivado)          |
| `APP_VARIANT`                   | build         | development / preview / production           |
| `EAS_PROJECT_ID`                | build         | projectId de EAS (`eas init`)                |
| `SENTRY_ORG` / `SENTRY_PROJECT` | build         | organización/proyecto Sentry (source maps)   |
| `SENTRY_AUTH_TOKEN`             | build (secret)| sube source maps; guárdalo como EAS secret   |

**Local:** `cp .env.example .env.local` y rellena los valores.

**Staging / producción:** define las variables en EAS (no las subas al repo):

```bash
eas env:create --environment preview    --name EXPO_PUBLIC_SUPABASE_URL      --value https://staging.supabase.co
eas env:create --environment preview    --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value <anon-staging>
eas env:create --environment preview    --name EXPO_PUBLIC_SENTRY_DSN        --value <dsn>
eas env:create --environment production --name EXPO_PUBLIC_SUPABASE_URL      --value https://prod.supabase.co
# …repite para producción
eas secret:create --name SENTRY_AUTH_TOKEN --value <token>   # para source maps
```

---

## 3. EAS Build

Requisitos: cuenta Expo, `npm i -g eas-cli`, `eas login`, y una vez `eas init`
(actualiza `EAS_PROJECT_ID` en `.env`/EAS y el `projectId` por defecto de `app.config.ts`).

```bash
npm run build:dev       # dev client (simulador/interno)
npm run build:preview   # staging, distribución interna (TestFlight / APK interno)
npm run build:prod      # producción, para tiendas
```

OTA con EAS Update (mismo runtimeVersion):

```bash
npm run update:prod "fix: copy en pantalla de pólizas"
```

Publicación en tiendas (rellena antes los IDs en `eas.json` → `submit.production`):

```bash
npm run submit:prod
```

---

## 4. RGPD — checklist

| Requisito                 | Implementación |
| ------------------------- | -------------- |
| **Consentimiento**        | Se registra en el alta (`gdpr_consent` + `gdpr_consent_at`, `store/auth.store.ts`). Visible en perfil y en la pantalla de privacidad. |
| **Pantalla de privacidad**| `app/privacy.tsx` (accesible desde Perfil → Privacidad). Política y términos enlazados. |
| **Portabilidad (export)** | `lib/gdpr.ts` reúne perfil + pólizas + siniestros + documentos + recordatorios en JSON y abre el diálogo de compartir. RLS garantiza que solo se exportan los datos propios. |
| **Derecho al olvido**     | Edge Function `delete-account`: borra los ficheros de Storage y elimina el usuario de `auth.users` → CASCADE elimina todos sus datos. Acción en `app/privacy.tsx` con doble confirmación. |
| **Minimización en Sentry**| `sendDefaultPii: false`; no se adjunta PII automáticamente (`lib/sentry.ts`). |
| **Datos en tránsito**     | Todo va por HTTPS (Supabase). La anon key es pública por diseño; los secretos viven en Supabase secrets. |

Pendiente de negocio: publicar los textos legales en `segurosmart.app/privacy` y
`/terms` (la app ya enlaza a esas URLs).

---

## 5. Sentry

- Init en `lib/sentry.ts`, llamado desde `app/_layout.tsx`; el layout raíz va
  envuelto con `Sentry.wrap`.
- Activo solo con DSN presente y fuera de `development`.
- `metro.config.js` usa `getSentryExpoConfig` para subir source maps en cada build.
- El plugin `@sentry/react-native/expo` (en `app.config.ts`) sube los source maps
  durante el build de EAS usando `SENTRY_AUTH_TOKEN`, `SENTRY_ORG` y `SENTRY_PROJECT`.

Prueba rápida tras configurar el DSN: lanza un error de prueba y verifica que llega
al panel de Sentry en el entorno correspondiente.

---

## 6. Optimización del bundle

- **Hermes** activado (`jsEngine: "hermes"`).
- **Android R8/ProGuard + shrink** en release (`expo-build-properties` en `app.config.ts`).
- **`console.*` eliminado en producción** (salvo `error`/`warn`) vía
  `babel-plugin-transform-remove-console` (`babel.config.js`).
- **inlineRequires** (lazy requires) lo mantiene la config de Metro de Expo/Sentry.
- **date-fns**: se importan locales concretos (`es`, `enUS`, `it`), no el paquete entero.

Analizar el tamaño del bundle:

```bash
npx expo export --platform android        # genera dist/ con el bundle
# Inspección visual (opcional):
npx react-native-bundle-visualizer
```

---

## 7. Checklist pre-lanzamiento

- [ ] `npm install` && `npx expo install --fix`
- [ ] `npm run typecheck` y `npm test` en verde
- [ ] `eas init` hecho; `EAS_PROJECT_ID` y `projectId` reales
- [ ] Variables EAS creadas para `preview` y `production`
- [ ] `SENTRY_AUTH_TOKEN` como EAS secret; DSN configurado
- [ ] Edge Functions desplegadas (`analyze-policy`, `route-claim`, `delete-account`, `send-reminders`)
- [ ] `supabase secrets set ANTHROPIC_API_KEY=…` (y `ANTHROPIC_MODEL` si procede)
- [ ] Iconos/splash definitivos en `assets/`
- [ ] IDs de tienda en `eas.json` → `submit.production`
- [ ] Textos legales publicados en la web
- [ ] Probado el flujo RGPD: exportar datos y eliminar cuenta en staging
