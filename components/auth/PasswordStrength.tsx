/**
 * PasswordStrength — indicador visual de la fortaleza de contraseña.
 * Muestra 4 barras de color + etiqueta textual.
 */

import { View, Text, StyleSheet } from "react-native";

interface PasswordStrengthProps {
  password: string;
}

type Level = 0 | 1 | 2 | 3 | 4;

function calcStrength(password: string): Level {
  if (password.length === 0) return 0;
  let score = 0;
  if (password.length >= 8)                    score++;
  if (password.length >= 12)                   score++;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
  if (/[0-9]/.test(password))                  score++;
  if (/[^A-Za-z0-9]/.test(password))           score++;
  return Math.min(4, score) as Level;
}

const LABELS: Record<Level, string> = {
  0: "",
  1: "Muy débil",
  2: "Débil",
  3: "Buena",
  4: "Fuerte",
};

const COLORS: Record<Level, string> = {
  0: "#e5e7eb",
  1: "#ef4444",
  2: "#f59e0b",
  3: "#3b82f6",
  4: "#16a34a",
};

export function PasswordStrength({ password }: PasswordStrengthProps) {
  const level = calcStrength(password);
  if (!password) return null;

  return (
    <View style={styles.container}>
      <View style={styles.bars}>
        {([1, 2, 3, 4] as Level[]).map((i) => (
          <View
            key={i}
            style={[styles.bar, { backgroundColor: i <= level ? COLORS[level] : "#e5e7eb" }]}
          />
        ))}
      </View>
      <Text style={[styles.label, { color: COLORS[level] }]}>{LABELS[level]}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: -8, marginBottom: 12 },
  bars:      { flexDirection: "row", gap: 4, flex: 1 },
  bar:       { flex: 1, height: 4, borderRadius: 2 },
  label:     { fontSize: 12, fontWeight: "600", minWidth: 64, textAlign: "right" },
});
