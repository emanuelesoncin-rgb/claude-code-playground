/**
 * ClaimCard — tarjeta resumen de un siniestro para listas.
 */

import { TouchableOpacity, View, Text, StyleSheet } from "react-native";
import { format, parseISO } from "date-fns";
import { es } from "date-fns/locale";
import type { Claim } from "@/types/database";
import {
  CLAIM_STATUS_LABELS,
  CLAIM_STATUS_COLORS,
  CLAIM_STATUS_ICONS,
} from "@/constants/claims";

interface ClaimCardProps {
  claim:   Claim;
  onPress: () => void;
  /** Nombre de la póliza asociada (opcional, si lo pasamos desde el join) */
  policyName?: string;
}

export function ClaimCard({ claim, onPress, policyName }: ClaimCardProps) {
  const color = CLAIM_STATUS_COLORS[claim.status];

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.75}>
      {/* Banda izquierda */}
      <View style={[styles.stripe, { backgroundColor: color }]} />

      <View style={styles.body}>
        {/* Cabecera: estado + fecha */}
        <View style={styles.header}>
          <View style={[styles.statusBadge, { backgroundColor: color + "18" }]}>
            <Text style={styles.statusIcon}>{CLAIM_STATUS_ICONS[claim.status]}</Text>
            <Text style={[styles.statusLabel, { color }]}>{CLAIM_STATUS_LABELS[claim.status]}</Text>
          </View>
          <Text style={styles.date}>
            {format(parseISO(claim.incident_date), "d MMM yyyy", { locale: es })}
          </Text>
        </View>

        {/* Descripción */}
        <Text style={styles.description} numberOfLines={2}>{claim.description}</Text>

        {/* Footer: póliza + importe */}
        <View style={styles.footer}>
          {policyName && <Text style={styles.policy} numberOfLines={1}>{policyName}</Text>}
          {claim.claimed_amount != null && (
            <Text style={styles.amount}>
              {claim.claimed_amount.toLocaleString("es-ES")} {claim.currency}
            </Text>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card:        { flexDirection: "row", backgroundColor: "#fff", borderRadius: 14, marginBottom: 12, shadowColor: "#000", shadowOpacity: 0.05, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 2, overflow: "hidden" },
  stripe:      { width: 4 },
  body:        { flex: 1, padding: 14 },
  header:      { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  statusBadge: { flexDirection: "row", alignItems: "center", gap: 5, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 },
  statusIcon:  { fontSize: 14 },
  statusLabel: { fontSize: 12, fontWeight: "700" },
  date:        { fontSize: 12, color: "#9ca3af" },
  description: { fontSize: 14, color: "#374151", lineHeight: 20, marginBottom: 8 },
  footer:      { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  policy:      { fontSize: 12, color: "#6b7280", flex: 1 },
  amount:      { fontSize: 13, fontWeight: "700", color: "#374151" },
});
