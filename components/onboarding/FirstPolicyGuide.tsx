/**
 * FirstPolicyGuide — guía visual paso a paso para añadir la primera póliza.
 * Muestra 4 pasos con animación secuencial de entrada.
 */

import { useEffect } from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import Animated, {
  useSharedValue, useAnimatedStyle,
  withDelay, withSpring, withTiming,
} from "react-native-reanimated";

const STEPS = [
  { icon: "📋", title: "Elige el tipo",   body: "Auto, hogar, vida, salud… el que necesites." },
  { icon: "🏢", title: "Tu aseguradora",  body: "Introduce el nombre y el número de póliza." },
  { icon: "📅", title: "Fechas",          body: "Inicio y vencimiento. Calculamos los avisos automáticamente." },
  { icon: "📎", title: "Documentos",      body: "Sube la póliza en PDF o foto. Acceso seguro y privado." },
];

function StepRow({ step, index }: { step: typeof STEPS[0]; index: number }) {
  const opacity    = useSharedValue(0);
  const translateX = useSharedValue(-20);

  useEffect(() => {
    const delay = index * 150;
    opacity.value    = withDelay(delay, withTiming(1, { duration: 300 }));
    translateX.value = withDelay(delay, withSpring(0, { damping: 16, stiffness: 100 }));
  }, []);

  const style = useAnimatedStyle(() => ({
    opacity:   opacity.value,
    transform: [{ translateX: translateX.value }],
  }));

  return (
    <Animated.View style={[styles.stepRow, style]}>
      <View style={styles.stepLeft}>
        <View style={styles.stepIconBox}>
          <Text style={styles.stepIcon}>{step.icon}</Text>
        </View>
        {index < STEPS.length - 1 && <View style={styles.connector} />}
      </View>
      <View style={styles.stepContent}>
        <Text style={styles.stepTitle}>{step.title}</Text>
        <Text style={styles.stepBody}>{step.body}</Text>
      </View>
    </Animated.View>
  );
}

interface FirstPolicyGuideProps {
  onAddPolicy: () => void;
  onSkip:      () => void;
}

export function FirstPolicyGuide({ onAddPolicy, onSkip }: FirstPolicyGuideProps) {
  return (
    <View style={styles.container}>
      <Text style={styles.heading}>Añade tu primera póliza</Text>
      <Text style={styles.subheading}>Solo te llevará 2 minutos. Esto es lo que necesitas:</Text>

      <View style={styles.steps}>
        {STEPS.map((s, i) => (
          <StepRow key={s.title} step={s} index={i} />
        ))}
      </View>

      <TouchableOpacity style={styles.ctaBtn} onPress={onAddPolicy} activeOpacity={0.85}>
        <Text style={styles.ctaBtnText}>➕ Añadir primera póliza</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.skipBtn} onPress={onSkip}>
        <Text style={styles.skipText}>Lo haré más tarde</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container:   { flex: 1 },
  heading:     { fontSize: 26, fontWeight: "800", color: "#111827", marginBottom: 8 },
  subheading:  { fontSize: 15, color: "#6b7280", lineHeight: 24, marginBottom: 28 },
  steps:       { gap: 0, marginBottom: 32 },
  stepRow:     { flexDirection: "row", gap: 14 },
  stepLeft:    { alignItems: "center", width: 44 },
  stepIconBox: { width: 44, height: 44, borderRadius: 22, backgroundColor: "#eff6ff", alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: "#bfdbfe" },
  stepIcon:    { fontSize: 20 },
  connector:   { width: 2, flex: 1, minHeight: 20, backgroundColor: "#e5e7eb", marginVertical: 4 },
  stepContent: { flex: 1, paddingBottom: 20, paddingTop: 10 },
  stepTitle:   { fontSize: 15, fontWeight: "700", color: "#111827", marginBottom: 2 },
  stepBody:    { fontSize: 13, color: "#6b7280", lineHeight: 20 },
  ctaBtn:      { backgroundColor: "#2563eb", borderRadius: 12, paddingVertical: 16, alignItems: "center", marginBottom: 10 },
  ctaBtnText:  { color: "#fff", fontSize: 16, fontWeight: "700" },
  skipBtn:     { alignItems: "center", padding: 10 },
  skipText:    { color: "#9ca3af", fontSize: 14 },
});
