/**
 * OnboardingProgress — indicador de progreso con dots animados.
 * El dot activo se expande con una animación de spring.
 */

import { useEffect, useRef } from "react";
import { View, StyleSheet, Animated } from "react-native";

interface OnboardingProgressProps {
  total:   number;
  current: number;   // 0-indexed
  color?:  string;
}

function Dot({ active, color }: { active: boolean; color: string }) {
  const width = useRef(new Animated.Value(active ? 24 : 8)).current;
  const opacity = useRef(new Animated.Value(active ? 1 : 0.35)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(width, {
        toValue:         active ? 24 : 8,
        useNativeDriver: false,
        tension:         80,
        friction:        8,
      }),
      Animated.timing(opacity, {
        toValue:         active ? 1 : 0.35,
        duration:        200,
        useNativeDriver: false,
      }),
    ]).start();
  }, [active]);

  return (
    <Animated.View
      style={[
        styles.dot,
        { width, backgroundColor: color, opacity },
      ]}
    />
  );
}

export function OnboardingProgress({ total, current, color = "#2563eb" }: OnboardingProgressProps) {
  return (
    <View style={styles.row}>
      {Array.from({ length: total }, (_, i) => (
        <Dot key={i} active={i === current} color={color} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 6 },
  dot: { height: 8, borderRadius: 4 },
});
