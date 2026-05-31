/**
 * Pantalla: Recuperación de contraseña
 *
 * Flujo:
 *  1. El usuario introduce su email
 *  2. Supabase envía un magic link a ese email
 *  3. Se muestra confirmación (independientemente de si el email existe → no enumera usuarios)
 *  4. Botón para reenviar con cooldown de 60s
 */

import { useState, useEffect, useRef } from "react";
import {
  View, Text, ScrollView, StyleSheet,
  KeyboardAvoidingView, Platform,
} from "react-native";
import { useRouter } from "expo-router";
import { useAuth } from "@/hooks/useAuth";
import { AuthHeader } from "@/components/auth/AuthHeader";
import { AuthInput } from "@/components/auth/AuthInput";
import { AuthButton } from "@/components/auth/AuthButton";
import { validateForgotPassword, hasErrors, type FieldErrors } from "@/lib/authValidators";

const COOLDOWN_SECONDS = 60;

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const { sendPasswordReset } = useAuth();

  const [email,     setEmail]     = useState("");
  const [errors,    setErrors]    = useState<FieldErrors>({});
  const [sent,      setSent]      = useState(false);
  const [loading,   setLoading]   = useState(false);
  const [apiError,  setApiError]  = useState("");
  const [cooldown,  setCooldown]  = useState(0);

  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (cooldown > 0) {
      timer.current = setInterval(() => {
        setCooldown((c) => {
          if (c <= 1) { clearInterval(timer.current!); return 0; }
          return c - 1;
        });
      }, 1000);
    }
    return () => { if (timer.current) clearInterval(timer.current); };
  }, [cooldown]);

  const handleSend = async () => {
    setApiError("");
    const fieldErrors = validateForgotPassword(email);
    setErrors(fieldErrors);
    if (hasErrors(fieldErrors)) return;

    setLoading(true);
    const { ok, message } = await sendPasswordReset(email);
    setLoading(false);

    if (!ok) { setApiError(message); return; }

    setSent(true);
    setCooldown(COOLDOWN_SECONDS);
  };

  // ── Estado: email enviado ─────────────────────────────────────────────────
  if (sent) {
    return (
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        <View style={styles.successIcon}>
          <Text style={styles.successEmoji}>📬</Text>
        </View>
        <Text style={styles.successTitle}>Revisa tu email</Text>
        <Text style={styles.successBody}>
          Si existe una cuenta con <Text style={styles.bold}>{email}</Text>,
          recibirás un enlace para restablecer tu contraseña en los próximos minutos.
        </Text>
        <Text style={styles.spamNote}>
          ¿No lo ves? Revisa la carpeta de spam o correo no deseado.
        </Text>

        <AuthButton
          label={cooldown > 0 ? `Reenviar (${cooldown}s)` : "Reenviar email"}
          onPress={handleSend}
          loading={loading}
          disabled={cooldown > 0}
          variant="secondary"
          style={{ marginBottom: 16 }}
        />

        <AuthButton
          label="Volver al inicio de sesión"
          onPress={() => router.replace("/(auth)/sign-in")}
          variant="ghost"
        />
      </ScrollView>
    );
  }

  // ── Estado: formulario ────────────────────────────────────────────────────
  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <AuthHeader
          title="¿Olvidaste tu contraseña?"
          subtitle="Introduce tu email y te enviaremos un enlace para restablecerla."
          showLogo={false}
        />

        {apiError ? (
          <View style={styles.apiError}>
            <Text style={styles.apiErrorText}>⚠️ {apiError}</Text>
          </View>
        ) : null}

        <AuthInput
          label="Email"
          value={email}
          onChangeText={(v) => { setEmail(v); setErrors({}); }}
          error={errors.email}
          shakeOnError
          placeholder="tu@email.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          returnKeyType="send"
          onSubmitEditing={handleSend}
        />

        <AuthButton
          label="Enviar enlace"
          onPress={handleSend}
          loading={loading}
          style={styles.submitButton}
        />

        <AuthButton
          label="← Volver"
          onPress={() => router.back()}
          variant="ghost"
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container:    { flexGrow: 1, padding: 24, paddingTop: 72, justifyContent: "center" },
  apiError:     { backgroundColor: "#fef2f2", borderWidth: 1, borderColor: "#fca5a5", borderRadius: 10, padding: 14, marginBottom: 20 },
  apiErrorText: { color: "#dc2626", fontSize: 14 },
  submitButton: { marginBottom: 12 },
  // Estados enviado
  successIcon:  { alignItems: "center", marginBottom: 16 },
  successEmoji: { fontSize: 56 },
  successTitle: { fontSize: 22, fontWeight: "700", color: "#111827", textAlign: "center", marginBottom: 12 },
  successBody:  { fontSize: 15, color: "#374151", textAlign: "center", lineHeight: 22, marginBottom: 12 },
  spamNote:     { fontSize: 13, color: "#9ca3af", textAlign: "center", marginBottom: 32 },
  bold:         { fontWeight: "700", color: "#111827" },
});
