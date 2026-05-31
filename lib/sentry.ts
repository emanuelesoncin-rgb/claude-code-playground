/**
 * Monitoreo de errores con Sentry.
 *
 * - Se activa solo si hay DSN (EXPO_PUBLIC_SENTRY_DSN) y no estamos en desarrollo.
 * - `environment` se toma de la variante (staging/production).
 * - GDPR: no se envía PII por defecto (sendDefaultPii=false). Antes de adjuntar
 *   datos del usuario revisa que sea estrictamente necesario y consentido.
 *
 * Uso:
 *   import { initSentry, wrapWithSentry } from "@/lib/sentry";
 *   initSentry();
 *   export default wrapWithSentry(RootLayout);
 */

import * as Sentry from "@sentry/react-native";
import { ENV } from "@/lib/env";

let initialized = false;

export function initSentry(): void {
  if (initialized || !ENV.sentryDsn || ENV.isDevelopment) return;
  initialized = true;

  Sentry.init({
    dsn: ENV.sentryDsn,
    environment: ENV.variant,
    enabled: true,
    debug: false,
    // Muestreo de performance: 100% en staging, 20% en producción.
    tracesSampleRate: ENV.isProduction ? 0.2 : 1.0,
    // GDPR: nunca adjuntar PII automáticamente (IP, cookies, etc.).
    sendDefaultPii: false,
  });
}

/** Envuelve el componente raíz para capturar errores de render no controlados. */
export const wrapWithSentry: typeof Sentry.wrap = Sentry.wrap;

/** Registro manual de excepciones (p.ej. en catch de operaciones críticas). */
export function captureException(error: unknown): void {
  if (!initialized) return;
  Sentry.captureException(error);
}
