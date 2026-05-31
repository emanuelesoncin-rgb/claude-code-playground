/**
 * AuthButton — botón principal con estado de carga y variante secundaria.
 */

import { TouchableOpacity, Text, ActivityIndicator, StyleSheet, ViewStyle } from "react-native";

interface AuthButtonProps {
  label:     string;
  onPress:   () => void;
  loading?:  boolean;
  disabled?: boolean;
  variant?:  "primary" | "secondary" | "ghost";
  style?:    ViewStyle;
}

export function AuthButton({
  label,
  onPress,
  loading   = false,
  disabled  = false,
  variant   = "primary",
  style,
}: AuthButtonProps) {
  const isDisabled = disabled || loading;
  return (
    <TouchableOpacity
      style={[
        styles.base,
        variant === "primary"   && styles.primary,
        variant === "secondary" && styles.secondary,
        variant === "ghost"     && styles.ghost,
        isDisabled              && styles.disabled,
        style,
      ]}
      onPress={onPress}
      disabled={isDisabled}
      activeOpacity={0.8}
    >
      {loading
        ? <ActivityIndicator color={variant === "primary" ? "#fff" : "#2563eb"} />
        : <Text style={[styles.text, variant !== "primary" && styles.textAlt]}>{label}</Text>
      }
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  base:      { borderRadius: 10, paddingVertical: 15, alignItems: "center", justifyContent: "center", minHeight: 52 },
  primary:   { backgroundColor: "#2563eb" },
  secondary: { backgroundColor: "#eff6ff", borderWidth: 1.5, borderColor: "#2563eb" },
  ghost:     { backgroundColor: "transparent" },
  disabled:  { opacity: 0.55 },
  text:      { fontSize: 16, fontWeight: "700", color: "#fff", letterSpacing: 0.2 },
  textAlt:   { color: "#2563eb" },
});
