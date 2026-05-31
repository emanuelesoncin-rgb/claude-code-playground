/**
 * ClaimTimeline — línea de tiempo visual del estado de un siniestro.
 *
 * Muestra el camino normal (draft → submitted → under_review → approved → closed)
 * con cada nodo coloreado según si fue alcanzado, es el estado actual,
 * o está pendiente. Si el siniestro fue rechazado, muestra un nodo terminal rojo.
 */

import { View, Text, StyleSheet } from "react-native";
import {
  CLAIM_STATUS_LABELS,
  CLAIM_STATUS_COLORS,
  CLAIM_STATUS_ICONS,
  CLAIM_STATUS_TIMELINE,
} from "@/constants/claims";
import { format, parseISO } from "date-fns";
import { es } from "date-fns/locale";
import type { Claim, ClaimStatus } from "@/types/database";

interface ClaimTimelineProps {
  claim: Claim;
}

interface TimelineStep {
  status:    ClaimStatus;
  label:     string;
  icon:      string;
  state:     "done" | "current" | "pending" | "rejected";
  timestamp: string | null;
}

function buildSteps(claim: Claim): TimelineStep[] {
  const isRejected = claim.status === "rejected";
  const steps: TimelineStep[] = [];

  for (const status of CLAIM_STATUS_TIMELINE) {
    // Si el siniestro fue rechazado, approved y closed no aparecen
    if (isRejected && (status === "approved" || status === "closed")) continue;

    const currentIndex = CLAIM_STATUS_TIMELINE.indexOf(claim.status);
    const stepIndex    = CLAIM_STATUS_TIMELINE.indexOf(status);

    let state: TimelineStep["state"];
    if (isRejected && status === "under_review") {
      state = "done";   // llegó hasta aquí antes del rechazo
    } else if (stepIndex < currentIndex) {
      state = "done";
    } else if (status === claim.status) {
      state = isRejected ? "rejected" : "current";
    } else {
      state = "pending";
    }

    // Timestamp aproximado: solo tenemos created_at, updated_at y resolved_at
    let timestamp: string | null = null;
    if (status === "draft")    timestamp = claim.created_at;
    if (status === claim.status && claim.resolved_at) timestamp = claim.resolved_at;

    steps.push({
      status,
      label:     CLAIM_STATUS_LABELS[status],
      icon:      CLAIM_STATUS_ICONS[status],
      state,
      timestamp,
    });
  }

  // Añadir nodo "Rechazado" si aplica
  if (isRejected) {
    steps.push({
      status:    "rejected",
      label:     CLAIM_STATUS_LABELS["rejected"],
      icon:      CLAIM_STATUS_ICONS["rejected"],
      state:     "rejected",
      timestamp: claim.resolved_at,
    });
  }

  return steps;
}

export function ClaimTimeline({ claim }: ClaimTimelineProps) {
  const steps = buildSteps(claim);

  return (
    <View style={styles.container}>
      {steps.map((step, i) => {
        const isLast = i === steps.length - 1;
        const color  = step.state === "pending"
          ? "#d1d5db"
          : CLAIM_STATUS_COLORS[step.status];

        return (
          <View key={step.status} style={styles.stepRow}>
            {/* Línea vertical izquierda */}
            <View style={styles.lineCol}>
              <View style={[
                styles.dot,
                { borderColor: color, backgroundColor: step.state === "pending" ? "#fff" : color },
              ]}>
                <Text style={[styles.dotIcon, step.state === "pending" && styles.dotIconPending]}>
                  {step.state === "pending" ? "" : step.icon}
                </Text>
              </View>
              {!isLast && (
                <View style={[
                  styles.connector,
                  { backgroundColor: step.state === "done" ? "#d1fae5" : "#e5e7eb" },
                ]} />
              )}
            </View>

            {/* Contenido */}
            <View style={[styles.content, !isLast && styles.contentSpaced]}>
              <View style={styles.contentHeader}>
                <Text style={[
                  styles.label,
                  step.state === "current"  && styles.labelCurrent,
                  step.state === "rejected" && styles.labelRejected,
                  step.state === "pending"  && styles.labelPending,
                ]}>
                  {step.label}
                </Text>
                {step.state === "current" && (
                  <View style={[styles.currentBadge, { backgroundColor: color + "20" }]}>
                    <Text style={[styles.currentBadgeText, { color }]}>Actual</Text>
                  </View>
                )}
              </View>

              {step.timestamp && (
                <Text style={styles.timestamp}>
                  {format(parseISO(step.timestamp), "d MMM yyyy, HH:mm", { locale: es })}
                </Text>
              )}

              {/* Notas de resolución en el paso final */}
              {step.status === claim.status && claim.resolution_notes && (
                <View style={styles.notesBox}>
                  <Text style={styles.notesText}>{claim.resolution_notes}</Text>
                </View>
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container:        { paddingVertical: 8 },
  stepRow:          { flexDirection: "row" },
  lineCol:          { alignItems: "center", width: 44 },
  dot:              { width: 36, height: 36, borderRadius: 18, borderWidth: 2, alignItems: "center", justifyContent: "center", zIndex: 1 },
  dotIcon:          { fontSize: 16 },
  dotIconPending:   { color: "transparent" },
  connector:        { width: 2, flex: 1, minHeight: 20, marginVertical: 2 },
  content:          { flex: 1, paddingBottom: 4, paddingLeft: 8 },
  contentSpaced:    { paddingBottom: 20 },
  contentHeader:    { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 36 },
  label:            { fontSize: 15, fontWeight: "600", color: "#111827" },
  labelCurrent:     { color: "#1d4ed8" },
  labelRejected:    { color: "#dc2626" },
  labelPending:     { color: "#9ca3af", fontWeight: "400" },
  currentBadge:     { borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 },
  currentBadgeText: { fontSize: 11, fontWeight: "700" },
  timestamp:        { fontSize: 12, color: "#9ca3af", marginTop: 2 },
  notesBox:         { backgroundColor: "#f9fafb", borderRadius: 8, padding: 10, marginTop: 8, borderLeftWidth: 3, borderLeftColor: "#d1d5db" },
  notesText:        { fontSize: 13, color: "#374151", lineHeight: 18 },
});
