/**
 * Pantalla: Nueva contraseña
 *
 * Supabase envía al usuario un deep link del tipo:
 *   segurosmart://reset-password#access_token=...&type=recovery
 *
 * Expo Router expone los parámetros de hash como query params en Web;
 * en React Native el token llega via onAuthStateChange (evento PASSWORD_RECOVERY).
 * Aquí esperamos que el store haya capturado la sesión de recovery antes de llegar.
 */

import { useState } from "react";
import {
  View, Text, ScrollView, StyleSheet,
  KeyboardAvoidingView, Platform,
} from "react-native";
import { useRouter } from "expo-router";
import { useAuth } from "@/hooks/useAuth";
import { AuthHeader } from "@/components/auth/AuthHeader";
import { AuthInput } from "@/components/auth/AuthInput";
import { AuthButton } from "@/components/auth/AuthButton";
import { PasswordStrength } from "@/components/auth/PasswordStrength";
import { validateResetPassword, hasErrors, type FieldErrors } from "@/lib/authValidators";

export default function ResetPasswordScreen() {
  const router = useRouter();
  const { updatePassword } = useAuth();

  const [password, setPassword] = useState("");
  const [confirm,  setConfirm]  = useState("");
  const [errors,   setErrors]   = useState<FieldErrors>({});
  const [loading,  setLoading]  = useState(false);
  const [done,     setDone]     = useState(false);
  const [apiError, setApiError] = useState("");

  const handleSubmit = async () => {
    setApiError("");
    const fieldErrors = validateResetPassword(password, confirm);
    setErrors(fieldErrors);
    if (hasErrors(fieldErrors)) return;

    setLoading(true);
    const { ok, message } = await updatePassword(password);
    setLoading(false);

    if (!ok) { setApiError(message); return; }
    setDone(true);
  };

  // ── Estado: éxito ─────────────────────────────────────────────────────────
  if (done) {
    return (
      <View style={[styles.container, styles.center]}>
        <Text style={styles.doneEmoji}>🎉</Text>
        <Text style={styles.doneTitle}>¡Contraseña actualizada!</Text>
        <Text style={styles.doneBody}>Ya puedes iniciar sesión con tu nueva contraseña.</Text>
        <AuthButton
          label="Ir al inicio de sesión"
          onPress={() => router.replace("/(auth)/sign-in")}
          style={{ marginTop: 24 }}
        />
      </View>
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
          title="Nueva contraseña"
          subtitle="Elige una contraseña segura para tu cuenta."
          showLogo={false}
        />

        {apiError ? (
          <View style={styles.apiError}>
            <Text style={styles.apiErrorText}>⚠️ {apiError}</Text>
          </View>
        ) : null}

        <AuthInput
          label="Nueva contraseña"
          value={password}
          onChangeText={(v) => { setPassword(v); setErrors((e) => ({ ...e, password: "" })); }}
          error={errors.password}
          shakeOnError
          isPassword
          placeholder="Mínimo 8 caracteres"
          returnKeyType="next"
        />

        <PasswordStrength password={password} />

        <AuthInput
          label="Confirmar contraseña"
          value={confirm}
          onChangeText={(v) => { setConfirm(v); setErrors((e) => ({ ...e, confirm: "" })); }}
          error={errors.confirm}
          shakeOnError
          isPassword
          placeholder="Repite tu contraseña"
          returnKeyType="done"
          onSubmitEditing={handleSubmit}
        />

        <AuthButton
          label="Guardar contraseña"
          onPress={handleSubmit}
          loading={loading}
          style={{ marginTop: 8 }}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container:  { flexGrow: 1, padding: 24, paddingTop: 72, justifyContent: "center" },
  center:     { flex: 1, alignItems: "center" },
  apiError:   { backgroundColor: "#fef2f2", borderWidth: 1, borderColor: "#fca5a5", borderRadius: 10, padding: 14, marginBottom: 20 },
  apiErrorText: { color: "#dc2626", fontSize: 14 },
  doneEmoji:  { fontSize: 56, marginBottom: 16 },
  doneTitle:  { fontSize: 22, fontWeight: "700", color: "#111827", textAlign: "center" },
  doneBody:   { fontSize: 15, color: "#6b7280", textAlign: "center", marginTop: 10, lineHeight: 22 },
});
