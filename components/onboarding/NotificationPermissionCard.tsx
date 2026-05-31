/**
 * NotificationPermissionCard — tarjeta para solicitar permisos push.
 * Muestra una preview de cómo se verá el recordatorio antes de pedir.
 * Usa Reanimated para la animación de entrada de la preview.
 */

import { useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, Platform } from "react-native";
import Animated, {
  useSharedValue, useAnimatedStyle,
  withDelay, withTiming, withSpring, Easing,
} from "react-native-reanimated";
import * as Notifications from "expo-notifications";

interface NotificationPermissionCardProps {
  onGranted: () => void;
  onSkipped: () => void;
}

// Preview de notificación nativa
function NotificationPreview() {
  const translateY = useSharedValue(-20);
  const opacity    = useSharedValue(0);

  // Entrada con delay para el efecto "aparece desde arriba"
  translateY.value = withDelay(300, withSpring(0, { damping: 14, stiffness: 100 }));
  opacity.value    = withDelay(300, withTiming(1, { duration: 300 }));

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
    opacity:   opacity.value,
  }));

  return (
    <Animated.View style={[styles.preview, animStyle]}>
      {/* Barra superior del sistema */}
      <View style={styles.previewBar}>
        <Text style={styles.previewBarText}>ahora</Text>
      </View>
      <View style={styles.previewContent}>
        <View style={styles.previewIcon}>
          <Text style={{ fontSize: 20 }}>🛡️</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.previewTitle}>Tu seguro vence en 30 días</Text>
          <Text style={styles.previewBody}>La póliza de Mapfre AUTO-2024-001 vence el 1 ene 2026.</Text>
        </View>
      </View>
    </Animated.View>
  );
}

export function NotificationPermissionCard({ onGranted, onSkipped }: NotificationPermissionCardProps) {
  const [loading,  setLoading]  = useState(false);
  const [granted,  setGranted]  = useState(false);
  const [denied,   setDenied]   = useState(false);

  const handleRequestPermission = async () => {
    setLoading(true);
    try {
      const { status } = await Notifications.requestPermissionsAsync();
      if (status === "granted") {
        setGranted(true);
        setTimeout(onGranted, 800); // breve pausa para mostrar el estado
      } else {
        setDenied(true);
      }
    } finally {
      setLoading(false);
    }
  };

  if (granted) {
    return (
      <View style={styles.successBox}>
        <Text style={styles.successIcon}>🎉</Text>
        <Text style={styles.successTitle}>¡Notificaciones activadas!</Text>
        <Text style={styles.successBody}>Te avisaremos antes de que venza cada póliza.</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.heading}>Nunca olvides renovar</Text>
      <Text style={styles.subheading}>
        Activa las notificaciones y te avisaremos a los{" "}
        <Text style={styles.bold}>60, 30 y 7 días</Text> antes de cada vencimiento.
      </Text>

      <NotificationPreview />

      <View style={styles.bullets}>
        {["Sin spam — solo avisos relevantes", "Cancelable en cualquier momento", "Gratis, siempre"].map((b) => (
          <View key={b} style={styles.bulletRow}>
            <Text style={styles.bulletCheck}>✓</Text>
            <Text style={styles.bulletText}>{b}</Text>
          </View>
        ))}
      </View>

      {denied && (
        <View style={styles.deniedBox}>
          <Text style={styles.deniedText}>
            Puedes activarlas después en Ajustes {">"} SeguroSmart {">"} Notificaciones.
          </Text>
        </View>
      )}

      {!denied ? (
        <TouchableOpacity
          style={[styles.allowBtn, loading && styles.allowBtnDisabled]}
          onPress={handleRequestPermission}
          disabled={loading}
          activeOpacity={0.85}
        >
          <Text style={styles.allowBtnText}>
            {loading ? "Solicitando…" : "🔔 Activar notificaciones"}
          </Text>
        </TouchableOpacity>
      ) : (
        <TouchableOpacity style={styles.allowBtn} onPress={onGranted}>
          <Text style={styles.allowBtnText}>Continuar</Text>
        </TouchableOpacity>
      )}

      <TouchableOpacity style={styles.skipBtn} onPress={onSkipped}>
        <Text style={styles.skipText}>Ahora no</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container:        { flex: 1 },
  heading:          { fontSize: 26, fontWeight: "800", color: "#111827", marginBottom: 8 },
  subheading:       { fontSize: 15, color: "#6b7280", lineHeight: 24, marginBottom: 24 },
  bold:             { fontWeight: "700", color: "#111827" },
  preview:          { backgroundColor: Platform.OS === "ios" ? "rgba(255,255,255,0.95)" : "#fff", borderRadius: 14, overflow: "hidden", marginBottom: 24, shadowColor: "#000", shadowOpacity: 0.1, shadowRadius: 12, elevation: 4, borderWidth: 1, borderColor: "#e5e7eb" },
  previewBar:       { backgroundColor: "#f3f4f6", paddingHorizontal: 14, paddingVertical: 4 },
  previewBarText:   { fontSize: 11, color: "#9ca3af", textAlign: "right" },
  previewContent:   { flexDirection: "row", alignItems: "center", gap: 12, padding: 14 },
  previewIcon:      { width: 40, height: 40, borderRadius: 10, backgroundColor: "#eff6ff", alignItems: "center", justifyContent: "center" },
  previewTitle:     { fontSize: 14, fontWeight: "700", color: "#111827", marginBottom: 2 },
  previewBody:      { fontSize: 12, color: "#6b7280", lineHeight: 16 },
  bullets:          { gap: 10, marginBottom: 28 },
  bulletRow:        { flexDirection: "row", alignItems: "center", gap: 10 },
  bulletCheck:      { color: "#16a34a", fontWeight: "800", fontSize: 15 },
  bulletText:       { fontSize: 14, color: "#374151" },
  deniedBox:        { backgroundColor: "#fef3c7", borderRadius: 8, padding: 12, marginBottom: 16 },
  deniedText:       { fontSize: 13, color: "#92400e", lineHeight: 18 },
  allowBtn:         { backgroundColor: "#2563eb", borderRadius: 12, paddingVertical: 16, alignItems: "center", marginBottom: 10 },
  allowBtnDisabled: { opacity: 0.6 },
  allowBtnText:     { color: "#fff", fontSize: 16, fontWeight: "700" },
  skipBtn:          { alignItems: "center", padding: 10 },
  skipText:         { color: "#9ca3af", fontSize: 14 },
  successBox:       { flex: 1, alignItems: "center", justifyContent: "center" },
  successIcon:      { fontSize: 56, marginBottom: 16 },
  successTitle:     { fontSize: 22, fontWeight: "700", color: "#111827", marginBottom: 8 },
  successBody:      { fontSize: 15, color: "#6b7280", textAlign: "center" },
});
