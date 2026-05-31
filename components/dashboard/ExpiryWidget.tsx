/**
 * ExpiryWidget — lista horizontal de pólizas próximas a vencer.
 * Tarjetas deslizables con degradado de urgencia.
 */

import { ScrollView, View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { useRouter } from "expo-router";
import type { ExpiringPolicy } from "@/hooks/useDashboard";
import { POLICY_TYPE_ICONS, POLICY_TYPE_LABELS } from "@/constants/policies";

const URGENCY_PALETTE = {
  critical: { bg: "#fef2f2", border: "#fca5a5", badge: "#dc2626", text: "#991b1b" },
  warning:  { bg: "#fffbeb", border: "#fcd34d", badge: "#d97706", text: "#92400e" },
  notice:   { bg: "#eff6ff", border: "#bfdbfe", badge: "#2563eb", text: "#1e40af" },
};

interface ExpiryWidgetProps {
  items: ExpiringPolicy[];
}

export function ExpiryWidget({ items }: ExpiryWidgetProps) {
  const router = useRouter();

  if (items.length === 0) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyIcon}>🎉</Text>
        <Text style={styles.emptyText}>No hay pólizas próximas a vencer</Text>
      </View>
    );
  }

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.scroll}
    >
      {items.map(({ policy, daysLeft, urgency }) => {
        const palette = URGENCY_PALETTE[urgency];
        return (
          <TouchableOpacity
            key={policy.id}
            style={[styles.card, { backgroundColor: palette.bg, borderColor: palette.border }]}
            onPress={() => router.push(`/policies/${policy.id}`)}
            activeOpacity={0.8}
          >
            <View style={styles.cardTop}>
              <Text style={styles.typeIcon}>{POLICY_TYPE_ICONS[policy.policy_type]}</Text>
              <View style={[styles.daysBadge, { backgroundColor: palette.badge }]}>
                <Text style={styles.daysText}>
                  {daysLeft === 0 ? "Hoy" : `${daysLeft}d`}
                </Text>
              </View>
            </View>
            <Text style={styles.insurer} numberOfLines={1}>{policy.insurer_name}</Text>
            <Text style={styles.type}>{POLICY_TYPE_LABELS[policy.policy_type]}</Text>
            <Text style={[styles.urgencyLabel, { color: palette.text }]}>
              {urgency === "critical" ? "⚠️ Urgente" : urgency === "warning" ? "Atención" : "Próximamente"}
            </Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll:       { paddingHorizontal: 20, gap: 12, paddingBottom: 4 },
  card:         { width: 148, borderRadius: 14, padding: 14, borderWidth: 1.5 },
  cardTop:      { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
  typeIcon:     { fontSize: 24 },
  daysBadge:    { borderRadius: 12, paddingHorizontal: 8, paddingVertical: 3 },
  daysText:     { color: "#fff", fontSize: 12, fontWeight: "800" },
  insurer:      { fontSize: 14, fontWeight: "700", color: "#111827" },
  type:         { fontSize: 11, color: "#6b7280", marginTop: 2, textTransform: "uppercase", letterSpacing: 0.5 },
  urgencyLabel: { fontSize: 12, fontWeight: "600", marginTop: 8 },
  empty:        { alignItems: "center", paddingVertical: 20, paddingHorizontal: 20 },
  emptyIcon:    { fontSize: 28, marginBottom: 6 },
  emptyText:    { fontSize: 14, color: "#9ca3af", textAlign: "center" },
});
