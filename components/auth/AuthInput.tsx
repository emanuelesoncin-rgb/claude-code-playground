/**
 * AuthInput — campo de texto reutilizable para formularios de autenticación.
 * Soporta estado de error, contraseña con toggle de visibilidad y animación de shake.
 */

import { useRef, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TextInputProps,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Platform,
} from "react-native";
import { useState } from "react";

interface AuthInputProps extends TextInputProps {
  label:          string;
  error?:         string;
  isPassword?:    boolean;
  shakeOnError?:  boolean;
}

export function AuthInput({
  label,
  error,
  isPassword = false,
  shakeOnError = false,
  ...rest
}: AuthInputProps) {
  const [showPassword, setShowPassword] = useState(false);
  const shakeAnim = useRef(new Animated.Value(0)).current;

  // Shake animation cuando hay error
  useEffect(() => {
    if (error && shakeOnError) {
      Animated.sequence([
        Animated.timing(shakeAnim, { toValue: 8,  duration: 60, useNativeDriver: true }),
        Animated.timing(shakeAnim, { toValue: -8, duration: 60, useNativeDriver: true }),
        Animated.timing(shakeAnim, { toValue: 6,  duration: 60, useNativeDriver: true }),
        Animated.timing(shakeAnim, { toValue: -6, duration: 60, useNativeDriver: true }),
        Animated.timing(shakeAnim, { toValue: 0,  duration: 60, useNativeDriver: true }),
      ]).start();
    }
  }, [error]);

  return (
    <Animated.View style={[styles.wrapper, { transform: [{ translateX: shakeAnim }] }]}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.inputRow, error ? styles.inputError : styles.inputDefault]}>
        <TextInput
          {...rest}
          style={styles.input}
          secureTextEntry={isPassword && !showPassword}
          placeholderTextColor="#9ca3af"
          autoCorrect={false}
          spellCheck={false}
        />
        {isPassword && (
          <TouchableOpacity
            onPress={() => setShowPassword((v) => !v)}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            style={styles.eyeButton}
          >
            <Text style={styles.eyeText}>{showPassword ? "Ocultar" : "Ver"}</Text>
          </TouchableOpacity>
        )}
      </View>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrapper:       { marginBottom: 16 },
  label:         { fontSize: 13, fontWeight: "600", color: "#374151", marginBottom: 6 },
  inputRow:      { flexDirection: "row", alignItems: "center", borderWidth: 1.5, borderRadius: 10, paddingHorizontal: 14, backgroundColor: "#fff" },
  inputDefault:  { borderColor: "#d1d5db" },
  inputError:    { borderColor: "#ef4444", backgroundColor: "#fff5f5" },
  input:         { flex: 1, fontSize: 16, color: "#111827", paddingVertical: Platform.OS === "ios" ? 14 : 12 },
  eyeButton:     { paddingLeft: 8 },
  eyeText:       { fontSize: 13, color: "#6b7280", fontWeight: "500" },
  errorText:     { marginTop: 5, fontSize: 12, color: "#ef4444" },
});
