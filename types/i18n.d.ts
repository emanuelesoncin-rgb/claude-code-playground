/**
 * Tipos TypeScript para i18next — habilita autocompletado de claves de traducción.
 * Generado a partir de los archivos JSON de español (fuente de verdad).
 */

import type esCommon     from "@/locales/es/common.json";
import type esAuth       from "@/locales/es/auth.json";
import type esPolicies   from "@/locales/es/policies.json";
import type esClaims     from "@/locales/es/claims.json";
import type esDashboard  from "@/locales/es/dashboard.json";
import type esOnboarding from "@/locales/es/onboarding.json";
import type esProfile    from "@/locales/es/profile.json";

declare module "i18next" {
  interface CustomTypeOptions {
    defaultNS: "common";
    resources: {
      common:     typeof esCommon;
      auth:       typeof esAuth;
      policies:   typeof esPolicies;
      claims:     typeof esClaims;
      dashboard:  typeof esDashboard;
      onboarding: typeof esOnboarding;
      profile:    typeof esProfile;
    };
  }
}
