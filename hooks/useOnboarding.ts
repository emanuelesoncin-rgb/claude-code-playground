/**
 * useOnboarding — hook de acceso al flujo de onboarding.
 * Centraliza la lógica de navegación post-onboarding.
 */

import { useCallback } from "react";
import { useRouter }           from "expo-router";
import { useOnboardingStore }  from "@/store/onboarding.store";
import { useAuthStore }        from "@/store/auth.store";

export function useOnboarding() {
  const router  = useRouter();
  const store   = useOnboardingStore();
  const profile = useAuthStore((s) => s.profile);

  const finishOnboarding = useCallback(async () => {
    await store.completeOnboarding();
    router.replace("/(tabs)");
  }, [store, router]);

  const skipOnboarding = useCallback(async () => {
    await store.skipOnboarding();
    router.replace("/(tabs)");
  }, [store, router]);

  const goToAddPolicy = useCallback(async () => {
    await store.completeOnboarding();
    router.replace("/policies/new");
  }, [store, router]);

  return {
    ...store,
    userName:         profile?.full_name?.split(" ")[0] ?? "",
    finishOnboarding,
    skipOnboarding,
    goToAddPolicy,
  };
}
