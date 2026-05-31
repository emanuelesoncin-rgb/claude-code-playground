/**
 * Configuración dinámica de Expo (sustituye a app.json).
 *
 * Selecciona variante con la variable de entorno APP_VARIANT (la inyecta EAS
 * desde el perfil de build en eas.json):
 *   - development → app local / dev client       (app.segurosmart.dev)
 *   - preview     → staging / pruebas internas    (app.segurosmart.staging)
 *   - production  → tienda                        (app.segurosmart)
 *
 * APP_VARIANT solo existe en tiempo de build; en runtime el código lee la
 * variante desde Constants.expoConfig.extra.variant (ver lib/env.ts).
 */

import type { ExpoConfig, ConfigContext } from "expo/config";

type Variant = "development" | "preview" | "production";

const VARIANT = (process.env.APP_VARIANT as Variant) ?? "development";

// ⚠️ Sustituye por el projectId real de tu proyecto EAS (`eas init`).
const EAS_PROJECT_ID = process.env.EAS_PROJECT_ID ?? "00000000-0000-0000-0000-000000000000";

const VARIANTS: Record<Variant, { name: string; bundleId: string; scheme: string }> = {
  development: { name: "SeguroSmart Dev",     bundleId: "app.segurosmart.dev",     scheme: "segurosmart-dev" },
  preview:     { name: "SeguroSmart (Staging)", bundleId: "app.segurosmart.staging", scheme: "segurosmart-staging" },
  production:  { name: "SeguroSmart",          bundleId: "app.segurosmart",          scheme: "segurosmart" },
};

const v = VARIANTS[VARIANT];

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: v.name,
  slug: "segurosmart",
  version: "1.0.0",
  orientation: "portrait",
  icon: "./assets/icon.png",
  userInterfaceStyle: "automatic",
  scheme: v.scheme,
  jsEngine: "hermes",

  splash: {
    image: "./assets/splash.png",
    resizeMode: "contain",
    backgroundColor: "#2563eb",
  },

  assetBundlePatterns: ["**/*"],

  // EAS Update — entrega OTA por canal (development/staging/production en eas.json).
  runtimeVersion: { policy: "appVersion" },
  updates: {
    url: `https://u.expo.dev/${EAS_PROJECT_ID}`,
    fallbackToCacheTimeout: 0,
  },

  ios: {
    supportsTablet: true,
    bundleIdentifier: v.bundleId,
    buildNumber: "1",
    infoPlist: {
      // GDPR / App Store: la app no usa cifrado no exento.
      ITSAppUsesNonExemptEncryption: false,
      NSCameraUsageDescription:
        "Necesitamos acceso a la cámara para fotografiar documentos.",
      NSPhotoLibraryUsageDescription:
        "Necesitamos acceso a tus fotos para adjuntar documentos a tus pólizas.",
    },
  },

  android: {
    package: v.bundleId,
    versionCode: 1,
    adaptiveIcon: {
      foregroundImage: "./assets/adaptive-icon.png",
      backgroundColor: "#2563eb",
    },
    permissions: [
      "android.permission.CAMERA",
      "android.permission.READ_EXTERNAL_STORAGE",
      "android.permission.RECEIVE_BOOT_COMPLETED",
      "android.permission.VIBRATE",
      "android.permission.POST_NOTIFICATIONS",
    ],
  },

  web: {
    favicon: "./assets/favicon.png",
    bundler: "metro",
  },

  plugins: [
    "expo-router",
    "expo-secure-store",
    [
      "expo-notifications",
      { icon: "./assets/notification-icon.png", color: "#2563eb", sounds: [] },
    ],
    [
      "expo-image-picker",
      { photosPermission: "La app accede a tus fotos para adjuntar documentos." },
    ],
    // Optimización de build nativo: minificación/shrink en Android (R8) y Hermes.
    [
      "expo-build-properties",
      {
        android: {
          enableProguardInReleaseBuilds: true,
          enableShrinkResourcesInReleaseBuilds: true,
        },
        ios: { },
      },
    ],
    // Sentry — sube source maps en cada build de EAS (requiere SENTRY_AUTH_TOKEN).
    [
      "@sentry/react-native/expo",
      {
        organization: process.env.SENTRY_ORG ?? "segurosmart",
        project: process.env.SENTRY_PROJECT ?? "segurosmart-app",
        url: "https://sentry.io/",
      },
    ],
  ],

  extra: {
    variant: VARIANT,
    eas: { projectId: EAS_PROJECT_ID },
  },

  experiments: { typedRoutes: true },
});
