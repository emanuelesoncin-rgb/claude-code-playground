/**
 * PolicyCard — tarjeta visual de una póliza para listas y grids.
 * Muestra badge de urgencia si la póliza está activa y vence en ≤ 60 días.
 */

import { TouchableOpacity, View, Text, StyleSheet } from "react-native";
import { differenceInDays, parseISO, format } from "date-fns";
import { es } from "date-fns/locale";
import type { Policy } from "@/types/database";
import {
  POLICY_TYPE_ICONS, POLICY_TYPE_LABELS,
  POLICY_STATUS_COLORS, POLICY_STATUS_LABELS,
} from "@/constants/policies";

interface PolicyCardProps {
  policy:   Policy;
  onPress:  () => void;
  compact?: boolean;
}

function urgencyBadge(policy: Policy): { label: string; color: string } | null {
  if (policy.status !== "active") return null;
  const days = differenceInDays(parseISO(policy.end_date), new Date());
  if (days < 0)   return { label: "Vencida",    color: "#9ca3af" };
  if (days <= 7)  return { label: `${days}d ⚠️`, color: "#dc2626" };
  if (days <= 30) return { label: `${days}d`,    color: "#d97706" };
  if (days <= 60) return { label: `${days}d`,    color: "#2563eb" };
  return null;
}

export function PolicyCard({ policy, onPress, compact = false }: PolicyCardProps) {
  const badge      = urgencyBadge(policy);
  const statusColor = POLICY_STATUS_COLORS[policy.status];

  return (
    <TouchableOpacity style={[styles.card, compact && styles.cardCompact]} onPress={onPress} activeOpacity={0.75}>
      {/* Banda de color izquierda según estado */}
      <View style={[styles.stripe, { backgroundColor: statusColor }]} />

      <View style={styles.body}>
        {/* Cabecera */}
        <View style={styles.header}>
          <View style={styles.typeRow}>
            <Text style={styles.typeIcon}>{POLICY_TYPE_ICONS[policy.policy_type]}</Text>
            <Text style={styles.typeLabel}>{POLICY_TYPE_LABELS[policy.policy_type]}</Text>
          </View>
          {badge && (
            <View style={[styles.badge, { backgroundColor: badge.color + "18" }]}>
              <Text style={[styles.badgeText, { color: badge.color }]}>{badge.label}</Text>
            </View>
          )}
        </View>

        {/* Nombre y número */}
        <Text style={styles.insurer} numberOfLines={1}>{policy.insurer_name}</Text>
        <Text style={styles.number}>{policy.policy_number}</Text>

        {!compact && (
          <View style={styles.footer}>
            <Text style={styles.dates}>
              {format(parseISO(policy.start_date), "MMM yyyy", { locale: es })}
              {" → "}
              {format(parseISO(policy.end_date), "d MMM yyyy", { locale: es })}
            </Text>
            <View style={[styles.statusPill, { backgroundColor: statusColor + "18" }]}>
              <Text style={[styles.statusText, { color: statusColor }]}>
                {POLICY_STATUS_LABELS[policy.status]}
              </Text>
            </View>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card:        { flexDirection: "row", backgroundColor: "#fff", borderRadius: 14, marginBottom: 12, shadowColor: "#000", shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2, overflow: "hidden" },
  cardCompact: { marginBottom: 8 },
  stripe:      { width: 4 },
  body:        { flex: 1, padding: 14 },
  header:      { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 },
  typeRow:     { flexDirection: "row", alignItems: "center", gap: 6 },
  typeIcon:    { fontSize: 16 },
  typeLabel:   { fontSize: 12, color: "#6b7280", fontWeight: "500", textTransform: "uppercase", letterSpacing: 0.5 },
  badge:       { borderRadius: 20, paddingHorizontal: 10, paddingVertical: 3 },
  badgeText:   { fontSize: 12, fontWeight: "700" },
  insurer:     { fontSize: 16, fontWeight: "700", color: "#111827" },
  number:      { fontSize: 13, color: "#6b7280", marginTop: 2 },
  footer:      { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 10 },
  dates:       { fontSize: 12, color: "#9ca3af" },
  statusPill:  { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  statusText:  { fontSize: 11, fontWeight: "600" },
});
