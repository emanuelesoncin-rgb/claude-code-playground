/**
 * Layout protegido para el grupo (auth).
 * Si ya hay sesión activa → redirige al dashboard.
 * Si no → muestra el stack de auth con animación slide.
 */

import { useEffect } from "react";
import { Stack, Redirect } from "expo-router";
import { useAuthStore } from "@/store/auth.store";

export default function AuthLayout() {
  const session = useAuthStore((s) => s.session);
  const loading = useAuthStore((s) => s.loading);

  // Espera a que initialize() termine antes de redirigir
  if (loading) return null;
  if (session)  return <Redirect href="/(tabs)" />;

  return (
    <Stack
      screenOptions={{
        headerShown:       false,
        animation:         "slide_from_right",
        contentStyle:      { backgroundColor: "#fff" },
        gestureEnabled:    true,
      }}
    >
      <Stack.Screen name="sign-in"         />
      <Stack.Screen name="sign-up"         />
      <Stack.Screen name="forgot-password" />
      <Stack.Screen name="reset-password"  />
      <Stack.Screen name="verify-email"    />
    </Stack>
  );
}
