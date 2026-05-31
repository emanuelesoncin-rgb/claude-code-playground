/**
 * Punto de entrada raíz.
 *
 * Árbol de decisión:
 *  - Sin sesión              → (auth)/sign-in
 *  - Con sesión + onboarding pendiente → onboarding
 *  - Con sesión + onboarding hecho     → (tabs)
 *
 * Espera a que AMBOS stores estén inicializados antes de redirigir
 * para evitar flashes entre pantallas.
 */

import { View, ActivityIndicator } from "react-native";
import { Redirect } from "expo-router";
import { useAuthStore }       from "@/store/auth.store";
import { useOnboardingStore } from "@/store/onboarding.store";

export default function Index() {
  const session                 = useAuthStore((s) => s.session);
  const authLoading             = useAuthStore((s) => s.loading);
  const { hasCompletedOnboarding, loading: onboardingLoading } = useOnboardingStore();

  // Espera a que ambos stores terminen de cargar
  if (authLoading || onboardingLoading) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "#fff" }}>
        <ActivityIndicator size="large" color="#2563eb" />
      </View>
    );
  }

  if (!session)                    return <Redirect href="/(auth)/sign-in" />;
  if (!hasCompletedOnboarding)     return <Redirect href="/onboarding" />;
  return <Redirect href="/(tabs)" />;
}
