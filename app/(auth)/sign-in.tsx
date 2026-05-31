/**
 * Pantalla: Inicio de sesión
 *
 * Flujo:
 *  1. Valida campos localmente antes de llamar a Supabase
 *  2. Muestra error inline por campo o error global de la API
 *  3. Redirige automáticamente via layout cuando session es != null
 */

import { useState, useRef } from "react";
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity,
  KeyboardAvoidingView, Platform, TextInput,
} from "react-native";
import { Link } from "expo-router";
import { useAuth } from "@/hooks/useAuth";
import { AuthHeader } from "@/components/auth/AuthHeader";
import { AuthInput } from "@/components/auth/AuthInput";
import { AuthButton } from "@/components/auth/AuthButton";
import { validateSignIn, hasErrors, type FieldErrors } from "@/lib/authValidators";

export default function SignInScreen() {
  const { signIn, isLoading, error, clearError } = useAuth();

  const [email,    setEmail]    = useState("");
  const [password, setPassword] = useState("");
  const [errors,   setErrors]   = useState<FieldErrors>({});

  const passwordRef = useRef<TextInput>(null);

  const handleSubmit = async () => {
    clearError();
    const fieldErrors = validateSignIn(email, password);
    setErrors(fieldErrors);
    if (hasErrors(fieldErrors)) return;

    await signIn(email.trim().toLowerCase(), password);
    // La redirección la hace el layout cuando session cambia
  };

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
          title="Bienvenido de nuevo"
          subtitle="Accede a tus pólizas y documentos"
        />

        {/* Error global de la API */}
        {error && (
          <View style={styles.apiError}>
            <Text style={styles.apiErrorText}>⚠️ {error}</Text>
          </View>
        )}

        <AuthInput
          label="Email"
          value={email}
          onChangeText={(v) => { setEmail(v); setErrors((e) => ({ ...e, email: "" })); }}
          error={errors.email}
          shakeOnError
          placeholder="tu@email.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          returnKeyType="next"
          onSubmitEditing={() => passwordRef.current?.focus()}
        />

        <AuthInput
          label="Contraseña"
          value={password}
          onChangeText={(v) => { setPassword(v); setErrors((e) => ({ ...e, password: "" })); }}
          error={errors.password}
          shakeOnError
          isPassword
          placeholder="Tu contraseña"
          autoComplete="current-password"
          returnKeyType="done"
          onSubmitEditing={handleSubmit}
          ref={passwordRef}
        />

        <Link href="/(auth)/forgot-password" style={styles.forgotLink}>
          ¿Olvidaste tu contraseña?
        </Link>

        <AuthButton
          label="Entrar"
          onPress={handleSubmit}
          loading={isLoading}
          style={styles.submitButton}
        />

        <View style={styles.footer}>
          <Text style={styles.footerText}>¿Sin cuenta? </Text>
          <Link href="/(auth)/sign-up" style={styles.footerLink}>
            Regístrate gratis
          </Link>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container:    { flexGrow: 1, padding: 24, paddingTop: 72, justifyContent: "center" },
  apiError:     { backgroundColor: "#fef2f2", borderWidth: 1, borderColor: "#fca5a5", borderRadius: 10, padding: 14, marginBottom: 20 },
  apiErrorText: { color: "#dc2626", fontSize: 14, lineHeight: 20 },
  forgotLink:   { alignSelf: "flex-end", marginBottom: 24, marginTop: -4, color: "#2563eb", fontSize: 13, fontWeight: "500" },
  submitButton: { marginBottom: 24 },
  footer:       { flexDirection: "row", justifyContent: "center" },
  footerText:   { color: "#6b7280", fontSize: 14 },
  footerLink:   { color: "#2563eb", fontSize: 14, fontWeight: "600" },
});
