/**
 * Pantalla: Registro
 *
 * Flujo:
 *  1. Validación completa de campos (nombre, email, password, confirmación, GDPR)
 *  2. Indicador visual de fortaleza de contraseña
 *  3. Checkbox de consentimiento GDPR obligatorio
 *  4. Tras registro exitoso → pantalla de verificación de email
 */

import { useState, useRef } from "react";
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity,
  KeyboardAvoidingView, Platform, TextInput,
} from "react-native";
import { Link, useRouter } from "expo-router";
import { useAuth } from "@/hooks/useAuth";
import { useAuthStore } from "@/store/auth.store";
import { AuthHeader } from "@/components/auth/AuthHeader";
import { AuthInput } from "@/components/auth/AuthInput";
import { AuthButton } from "@/components/auth/AuthButton";
import { PasswordStrength } from "@/components/auth/PasswordStrength";
import { validateSignUp, hasErrors, type FieldErrors } from "@/lib/authValidators";

export default function SignUpScreen() {
  const router = useRouter();
  const { signUp, isLoading, error, clearError } = useAuth();

  const [fullName,  setFullName]  = useState("");
  const [email,     setEmail]     = useState("");
  const [password,  setPassword]  = useState("");
  const [confirm,   setConfirm]   = useState("");
  const [gdpr,      setGdpr]      = useState(false);
  const [errors,    setErrors]    = useState<FieldErrors>({});

  const emailRef    = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);
  const confirmRef  = useRef<TextInput>(null);

  const handleSubmit = async () => {
    clearError();
    const fieldErrors = validateSignUp(fullName, email, password, confirm, gdpr);
    setErrors(fieldErrors);
    if (hasErrors(fieldErrors)) return;

    await signUp(email.trim().toLowerCase(), password, fullName.trim());
    // Leer el error FRESCO del store (el `error` del render está stale tras el await).
    // No usar useAuth() aquí: es un hook y rompería las reglas de hooks.
    if (!useAuthStore.getState().error) {
      router.replace({ pathname: "/(auth)/verify-email", params: { email: email.trim().toLowerCase() } });
    }
  };

  const clearField = (field: keyof FieldErrors) =>
    setErrors((prev) => { const e = { ...prev }; delete e[field]; return e; });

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
          title="Crea tu cuenta"
          subtitle="Empieza a gestionar tus seguros hoy"
        />

        {error && (
          <View style={styles.apiError}>
            <Text style={styles.apiErrorText}>⚠️ {error}</Text>
          </View>
        )}

        <AuthInput
          label="Nombre completo"
          value={fullName}
          onChangeText={(v) => { setFullName(v); clearField("fullName"); }}
          error={errors.fullName}
          shakeOnError
          placeholder="Ana García López"
          autoCapitalize="words"
          autoComplete="name"
          returnKeyType="next"
          onSubmitEditing={() => emailRef.current?.focus()}
        />

        <AuthInput
          label="Email"
          value={email}
          onChangeText={(v) => { setEmail(v); clearField("email"); }}
          error={errors.email}
          shakeOnError
          placeholder="tu@email.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          returnKeyType="next"
          onSubmitEditing={() => passwordRef.current?.focus()}
          ref={emailRef}
        />

        <AuthInput
          label="Contraseña"
          value={password}
          onChangeText={(v) => { setPassword(v); clearField("password"); }}
          error={errors.password}
          shakeOnError
          isPassword
          placeholder="Mínimo 8 caracteres"
          autoComplete="new-password"
          returnKeyType="next"
          onSubmitEditing={() => confirmRef.current?.focus()}
          ref={passwordRef}
        />

        <PasswordStrength password={password} />

        <AuthInput
          label="Confirmar contraseña"
          value={confirm}
          onChangeText={(v) => { setConfirm(v); clearField("confirm"); }}
          error={errors.confirm}
          shakeOnError
          isPassword
          placeholder="Repite tu contraseña"
          autoComplete="new-password"
          returnKeyType="done"
          onSubmitEditing={handleSubmit}
          ref={confirmRef}
        />

        {/* Checkbox GDPR */}
        <TouchableOpacity
          style={styles.gdprRow}
          onPress={() => { setGdpr((v) => !v); clearField("gdpr"); }}
          activeOpacity={0.7}
        >
          <View style={[styles.checkbox, gdpr && styles.checkboxChecked]}>
            {gdpr && <Text style={styles.checkmark}>✓</Text>}
          </View>
          <Text style={styles.gdprText}>
            Acepto la{" "}
            <Text style={styles.gdprLink}>política de privacidad</Text>{" "}
            y el tratamiento de mis datos conforme al RGPD.
          </Text>
        </TouchableOpacity>
        {errors.gdpr && <Text style={styles.gdprError}>{errors.gdpr}</Text>}

        <AuthButton
          label="Crear cuenta"
          onPress={handleSubmit}
          loading={isLoading}
          style={styles.submitButton}
        />

        <View style={styles.footer}>
          <Text style={styles.footerText}>¿Ya tienes cuenta? </Text>
          <Link href="/(auth)/sign-in" style={styles.footerLink}>Inicia sesión</Link>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container:       { flexGrow: 1, padding: 24, paddingTop: 60, paddingBottom: 40 },
  apiError:        { backgroundColor: "#fef2f2", borderWidth: 1, borderColor: "#fca5a5", borderRadius: 10, padding: 14, marginBottom: 20 },
  apiErrorText:    { color: "#dc2626", fontSize: 14 },
  gdprRow:         { flexDirection: "row", alignItems: "flex-start", gap: 12, marginBottom: 6 },
  checkbox:        { width: 22, height: 22, borderRadius: 5, borderWidth: 2, borderColor: "#2563eb", alignItems: "center", justifyContent: "center", marginTop: 1, flexShrink: 0 },
  checkboxChecked: { backgroundColor: "#2563eb" },
  checkmark:       { color: "#fff", fontSize: 13, fontWeight: "700" },
  gdprText:        { flex: 1, fontSize: 13, color: "#374151", lineHeight: 20 },
  gdprLink:        { color: "#2563eb", fontWeight: "500" },
  gdprError:       { color: "#ef4444", fontSize: 12, marginBottom: 12, marginLeft: 34 },
  submitButton:    { marginTop: 20, marginBottom: 24 },
  footer:          { flexDirection: "row", justifyContent: "center" },
  footerText:      { color: "#6b7280", fontSize: 14 },
  footerLink:      { color: "#2563eb", fontSize: 14, fontWeight: "600" },
});
