/**
 * Configuración de i18next para SeguroSmart.
 *
 * Orden de detección del idioma:
 *  1. Preferencia guardada por el usuario en AsyncStorage
 *  2. Idioma del sistema vía expo-localization
 *  3. Fallback: español (es)
 *
 * Namespaces:
 *  - common   → textos compartidos (botones, errores genéricos, fechas)
 *  - auth     → pantallas de autenticación
 *  - policies → pólizas y documentos
 *  - claims   → siniestros y timeline
 *  - dashboard→ dashboard y recordatorios
 *  - onboarding → flujo de onboarding
 *  - profile  → perfil y ajustes
 */

// Polyfill de Intl.PluralRules: Hermes no lo implementa completo y i18next lo
// necesita para resolver plurales. DEBE importarse antes que i18next.
import "intl-pluralrules";

import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import * as Localization from "expo-localization";
import AsyncStorage from "@react-native-async-storage/async-storage";

// ── Traducciones ──────────────────────────────────────────────────────────────

import es_common      from "@/locales/es/common.json";
import es_auth        from "@/locales/es/auth.json";
import es_policies    from "@/locales/es/policies.json";
import es_claims      from "@/locales/es/claims.json";
import es_dashboard   from "@/locales/es/dashboard.json";
import es_onboarding  from "@/locales/es/onboarding.json";
import es_profile     from "@/locales/es/profile.json";

import en_common      from "@/locales/en/common.json";
import en_auth        from "@/locales/en/auth.json";
import en_policies    from "@/locales/en/policies.json";
import en_claims      from "@/locales/en/claims.json";
import en_dashboard   from "@/locales/en/dashboard.json";
import en_onboarding  from "@/locales/en/onboarding.json";
import en_profile     from "@/locales/en/profile.json";

import it_common      from "@/locales/it/common.json";
import it_auth        from "@/locales/it/auth.json";
import it_policies    from "@/locales/it/policies.json";
import it_claims      from "@/locales/it/claims.json";
import it_dashboard   from "@/locales/it/dashboard.json";
import it_onboarding  from "@/locales/it/onboarding.json";
import it_profile     from "@/locales/it/profile.json";

// ── Constantes ────────────────────────────────────────────────────────────────

export const SUPPORTED_LANGUAGES = ["es", "en", "it"] as const;
export type  SupportedLanguage    = typeof SUPPORTED_LANGUAGES[number];

export const LANGUAGE_LABELS: Record<SupportedLanguage, string> = {
  es: "Español",
  en: "English",
  it: "Italiano",
};

export const LANGUAGE_FLAGS: Record<SupportedLanguage, string> = {
  es: "🇪🇸",
  en: "🇬🇧",
  it: "🇮🇹",
};

export const STORAGE_KEY_LANG = "@segurosmart:language";

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Detecta el idioma del dispositivo y lo normaliza al código soportado */
function detectDeviceLanguage(): SupportedLanguage {
  const locale = Localization.getLocales()?.[0]?.languageCode ?? "es";
  const code   = locale.split("-")[0].toLowerCase();
  return (SUPPORTED_LANGUAGES as readonly string[]).includes(code)
    ? (code as SupportedLanguage)
    : "es";
}

/** Carga la preferencia guardada en AsyncStorage (síncrono-ish vía cache) */
let _cachedLang: SupportedLanguage | null = null;

export async function loadSavedLanguage(): Promise<SupportedLanguage> {
  if (_cachedLang) return _cachedLang;
  const saved = await AsyncStorage.getItem(STORAGE_KEY_LANG);
  const lang  = (SUPPORTED_LANGUAGES as readonly string[]).includes(saved ?? "")
    ? (saved as SupportedLanguage)
    : detectDeviceLanguage();
  _cachedLang = lang;
  return lang;
}

export async function saveLanguage(lang: SupportedLanguage): Promise<void> {
  _cachedLang = lang;
  await AsyncStorage.setItem(STORAGE_KEY_LANG, lang);
  await i18n.changeLanguage(lang);
}

// ── Inicialización ────────────────────────────────────────────────────────────

export async function initI18n(): Promise<void> {
  const lng = await loadSavedLanguage();

  await i18n
    .use(initReactI18next)
    .init({
      lng,
      fallbackLng: "es",
      defaultNS:   "common",
      ns: ["common", "auth", "policies", "claims", "dashboard", "onboarding", "profile"],

      resources: {
        es: {
          common:     es_common,
          auth:       es_auth,
          policies:   es_policies,
          claims:     es_claims,
          dashboard:  es_dashboard,
          onboarding: es_onboarding,
          profile:    es_profile,
        },
        en: {
          common:     en_common,
          auth:       en_auth,
          policies:   en_policies,
          claims:     en_claims,
          dashboard:  en_dashboard,
          onboarding: en_onboarding,
          profile:    en_profile,
        },
        it: {
          common:     it_common,
          auth:       it_auth,
          policies:   it_policies,
          claims:     it_claims,
          dashboard:  it_dashboard,
          onboarding: it_onboarding,
          profile:    it_profile,
        },
      },

      interpolation: {
        escapeValue: false,  // React ya escapa por defecto
      },

      react: {
        useSuspense: false,  // necesario en React Native
      },
    });
}

export default i18n;
