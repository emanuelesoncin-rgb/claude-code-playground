/**
 * AuthHeader — cabecera compartida de todas las pantallas de auth.
 * Muestra logo, título y subtítulo opcionales.
 */

import { View, Text, StyleSheet } from "react-native";

interface AuthHeaderProps {
  title:     string;
  subtitle?: string;
  showLogo?: boolean;
}

export function AuthHeader({ title, subtitle, showLogo = true }: AuthHeaderProps) {
  return (
    <View style={styles.container}>
      {showLogo && (
        <View style={styles.logo}>
          <Text style={styles.logoText}>🛡️</Text>
        </View>
      )}
      <Text style={styles.title}>{title}</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: "center", marginBottom: 32 },
  logo:      { width: 64, height: 64, borderRadius: 16, backgroundColor: "#eff6ff", alignItems: "center", justifyContent: "center", marginBottom: 16 },
  logoText:  { fontSize: 32 },
  title:     { fontSize: 26, fontWeight: "800", color: "#111827", textAlign: "center" },
  subtitle:  { fontSize: 15, color: "#6b7280", textAlign: "center", marginTop: 6, lineHeight: 22 },
});
