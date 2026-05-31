/**
 * Layout del grupo (onboarding).
 * Si el usuario ya completó el onboarding → redirige a (tabs).
 * Si la sesión no está cargada aún → espera.
 */

import { Stack, Redirect } from "expo-router";
import { View, ActivityIndicator } from "react-native";
import { useOnboardingStore } from "@/store/onboarding.store";
import { useAuthStore }       from "@/store/auth.store";

export default function OnboardingLayout() {
  const { hasCompletedOnboarding, loading } = useOnboardingStore();
  const authLoading = useAuthStore((s) => s.loading);

  // Mientras se lee AsyncStorage o la sesión de auth
  if (loading || authLoading) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "#fff" }}>
        <ActivityIndicator size="large" color="#2563eb" />
      </View>
    );
  }

  if (hasCompletedOnboarding) return <Redirect href="/(tabs)" />;

  return (
    <Stack screenOptions={{ headerShown: false, animation: "none" }}>
      <Stack.Screen name="index" />
    </Stack>
  );
}
