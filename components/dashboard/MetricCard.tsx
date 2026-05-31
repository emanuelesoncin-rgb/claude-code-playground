/**
 * MetricCard — tarjeta de KPI para el dashboard.
 * Variante pequeña para grids de 2 columnas.
 */

import { TouchableOpacity, View, Text, StyleSheet } from "react-native";

interface MetricCardProps {
  icon:        string;
  label:       string;
  value:       number | string;
  color?:      string;
  onPress?:    () => void;
  highlight?:  boolean;   // borde de alerta
}

export function MetricCard({
  icon, label, value, color = "#2563eb", onPress, highlight = false,
}: MetricCardProps) {
  const Wrapper = onPress ? TouchableOpacity : View;
  return (
    <Wrapper
      style={[styles.card, highlight && styles.cardHighlight]}
      onPress={onPress}
      activeOpacity={0.75}
    >
      <View style={[styles.iconBox, { backgroundColor: color + "15" }]}>
        <Text style={styles.icon}>{icon}</Text>
      </View>
      <Text style={[styles.value, { color }]}>{value}</Text>
      <Text style={styles.label} numberOfLines={2}>{label}</Text>
    </Wrapper>
  );
}

const styles = StyleSheet.create({
  card:          { flex: 1, backgroundColor: "#fff", borderRadius: 14, padding: 16, alignItems: "flex-start", shadowColor: "#000", shadowOpacity: 0.05, shadowRadius: 6, elevation: 2 },
  cardHighlight: { borderWidth: 1.5, borderColor: "#fca5a5" },
  iconBox:       { width: 40, height: 40, borderRadius: 10, alignItems: "center", justifyContent: "center", marginBottom: 10 },
  icon:          { fontSize: 20 },
  value:         { fontSize: 28, fontWeight: "800", lineHeight: 32 },
  label:         { fontSize: 12, color: "#6b7280", marginTop: 4, lineHeight: 16 },
});
