/**
 * Root Layout
 *
 * Inicialización en orden:
 *  1. i18n (detecta idioma del dispositivo / AsyncStorage)
 *  2. Auth store (getSession + listener)
 *  3. Onboarding store (flag AsyncStorage)
 *  4. Push notifications / deep links
 */

import { useEffect, useState } from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { View, ActivityIndicator } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { I18nextProvider } from "react-i18next";
import * as Linking from "expo-linking";
import { useRouter } from "expo-router";
import { useAuthStore }       from "@/store/auth.store";
import { useOnboardingStore } from "@/store/onboarding.store";
import { supabase }           from "@/lib/supabase";
import { registerForPushNotificationsAsync } from "@/lib/notifications";
import i18n, { initI18n }    from "@/lib/i18n";
import { initSentry, wrapWithSentry } from "@/lib/sentry";

// Inicializa Sentry lo antes posible (no-op sin DSN o en desarrollo).
initSentry();

function RootLayout() {
  const router          = useRouter();
  const initAuth        = useAuthStore((s) => s.initialize);
  const initOnboarding  = useOnboardingStore((s) => s.initialize);
  const [i18nReady, setI18nReady] = useState(false);

  useEffect(() => {
    const bootstrap = async () => {
      // i18n primero — debe estar listo antes de renderizar cualquier texto
      await initI18n();
      setI18nReady(true);

      // Auth y onboarding en paralelo
      await Promise.all([initAuth(), initOnboarding()]);

      registerForPushNotificationsAsync();
      handleDeepLinks();
    };

    bootstrap();
  }, []);

  function handleDeepLinks() {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") router.replace("/(auth)/reset-password");
    });
    Linking.getInitialURL().then((url) => {
      if (url?.includes("reset-password")) router.replace("/(auth)/reset-password");
    });
    return () => subscription.unsubscribe();
  }

  // Espera a que i18n esté listo antes de renderizar (evita flash de claves sin traducir)
  if (!i18nReady) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "#fff" }}>
        <ActivityIndicator size="large" color="#2563eb" />
      </View>
    );
  }

  return (
    <I18nextProvider i18n={i18n}>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="index"      options={{ animation: "none" }} />
          <Stack.Screen name="(auth)"     options={{ animation: "fade" }} />
          <Stack.Screen name="(tabs)"     options={{ animation: "fade" }} />
          <Stack.Screen name="onboarding" options={{ animation: "fade" }} />
          <Stack.Screen name="privacy"    options={{ animation: "slide_from_right" }} />
        </Stack>
      </GestureHandlerRootView>
    </I18nextProvider>
  );
}

// Envuelto en Sentry para capturar errores de render no controlados.
export default wrapWithSentry(RootLayout);
