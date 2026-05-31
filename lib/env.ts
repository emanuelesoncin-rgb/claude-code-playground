/**
 * Acceso centralizado y tipado a la configuración de entorno.
 *
 * - Los valores sensibles del cliente se exponen vía variables `EXPO_PUBLIC_*`,
 *   que Expo inyecta en el bundle en tiempo de build.
 * - La variante (development/preview/production) la fija app.config.ts en
 *   `extra.variant` y aquí se lee desde expo-constants (NO desde process.env,
 *   porque APP_VARIANT no se inyecta en el bundle).
 *
 * Configura los valores por entorno en EAS (`eas env:create`) o en los
 * archivos `.env.*` locales. Ver PRODUCTION.md.
 */

import Constants from "expo-constants";

export type AppVariant = "development" | "preview" | "production";

const variant: AppVariant =
  (Constants.expoConfig?.extra?.variant as AppVariant) ?? "development";

function required(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(
      `Falta la variable de entorno ${name}. Defínela en .env.local (desarrollo) ` +
        `o como variable de entorno de EAS (staging/producción).`,
    );
  }
  return value;
}

export const ENV = {
  variant,
  isDevelopment: variant === "development",
  isStaging:     variant === "preview",
  isProduction:  variant === "production",

  supabaseUrl:     required("EXPO_PUBLIC_SUPABASE_URL",      process.env.EXPO_PUBLIC_SUPABASE_URL),
  supabaseAnonKey: required("EXPO_PUBLIC_SUPABASE_ANON_KEY", process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY),

  // Opcional: sin DSN, Sentry queda desactivado (p.ej. en desarrollo local).
  sentryDsn: process.env.EXPO_PUBLIC_SENTRY_DSN ?? "",
} as const;
