/**
 * Pantalla: Verificación de email
 *
 * Se muestra tras el registro exitoso.
 * Permite reenviar el email de confirmación con cooldown.
 * Escucha onAuthStateChange: cuando el usuario confirme, será redirigido automáticamente
 * por el layout (session pasa de null a activa).
 */

import { useState, useEffect, useRef } from "react";
import { View, Text, StyleSheet } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useAuth } from "@/hooks/useAuth";
import { AuthButton } from "@/components/auth/AuthButton";

const COOLDOWN_SECONDS = 60;

export default function VerifyEmailScreen() {
  const router = useRouter();
  const { email } = useLocalSearchParams<{ email: string }>();
  const { resendConfirmation } = useAuth();

  const [loading,  setLoading]  = useState(false);
  const [message,  setMessage]  = useState("");
  const [isError,  setIsError]  = useState(false);
  const [cooldown, setCooldown] = useState(COOLDOWN_SECONDS);

  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    startCooldown();
    return () => { if (timer.current) clearInterval(timer.current); };
  }, []);

  function startCooldown() {
    setCooldown(COOLDOWN_SECONDS);
    timer.current = setInterval(() => {
      setCooldown((c) => {
        if (c <= 1) { clearInterval(timer.current!); return 0; }
        return c - 1;
      });
    }, 1000);
  }

  const handleResend = async () => {
    if (!email) return;
    setLoading(true);
    setMessage("");
    const { ok, message: msg } = await resendConfirmation(email);
    setLoading(false);
    setMessage(msg);
    setIsError(!ok);
    if (ok) startCooldown();
  };

  return (
    <View style={styles.container}>
      <Text style={styles.emoji}>📧</Text>
      <Text style={styles.title}>Confirma tu email</Text>
      <Text style={styles.body}>
        Hemos enviado un enlace de confirmación a{"\n"}
        <Text style={styles.email}>{email ?? "tu email"}</Text>
      </Text>
      <Text style={styles.instruction}>
        Abre el enlace del email para activar tu cuenta.
        Una vez confirmada, serás redirigido automáticamente.
      </Text>

      {message ? (
        <View style={[styles.feedback, isError ? styles.feedbackError : styles.feedbackOk]}>
          <Text style={isError ? styles.feedbackErrorText : styles.feedbackOkText}>
            {message}
          </Text>
        </View>
      ) : null}

      <AuthButton
        label={cooldown > 0 ? `Reenviar email (${cooldown}s)` : "Reenviar email de confirmación"}
        onPress={handleResend}
        loading={loading}
        disabled={cooldown > 0}
        variant="secondary"
        style={styles.resendButton}
      />

      <AuthButton
        label="Volver al inicio de sesión"
        onPress={() => router.replace("/(auth)/sign-in")}
        variant="ghost"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container:        { flex: 1, padding: 24, paddingTop: 80, alignItems: "center", backgroundColor: "#fff" },
  emoji:            { fontSize: 64, marginBottom: 20 },
  title:            { fontSize: 24, fontWeight: "700", color: "#111827", textAlign: "center", marginBottom: 12 },
  body:             { fontSize: 15, color: "#374151", textAlign: "center", lineHeight: 24, marginBottom: 12 },
  email:            { fontWeight: "700", color: "#2563eb" },
  instruction:      { fontSize: 13, color: "#6b7280", textAlign: "center", lineHeight: 20, marginBottom: 28 },
  feedback:         { width: "100%", borderRadius: 10, padding: 14, marginBottom: 16 },
  feedbackOk:       { backgroundColor: "#f0fdf4", borderWidth: 1, borderColor: "#86efac" },
  feedbackError:    { backgroundColor: "#fef2f2", borderWidth: 1, borderColor: "#fca5a5" },
  feedbackOkText:   { color: "#16a34a", fontSize: 13 },
  feedbackErrorText:{ color: "#dc2626", fontSize: 13 },
  resendButton:     { width: "100%", marginBottom: 12 },
});
