/**
 * ClaimStatusPicker — bottom sheet para avanzar el estado de un siniestro.
 * Solo muestra las transiciones válidas desde el estado actual.
 */

import { View, Text, Modal, TouchableOpacity, StyleSheet, SafeAreaView } from "react-native";
import type { ClaimStatus } from "@/types/database";
import {
  CLAIM_STATUS_LABELS,
  CLAIM_STATUS_COLORS,
  CLAIM_STATUS_ICONS,
  CLAIM_STATUS_TRANSITIONS,
} from "@/constants/claims";

interface ClaimStatusPickerProps {
  visible:        boolean;
  currentStatus:  ClaimStatus;
  onSelect:       (status: ClaimStatus) => void;
  onClose:        () => void;
}

export function ClaimStatusPicker({
  visible, currentStatus, onSelect, onClose,
}: ClaimStatusPickerProps) {
  const options = CLAIM_STATUS_TRANSITIONS[currentStatus];

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={onClose} />
      <SafeAreaView style={styles.sheet}>
        <View style={styles.handle} />
        <Text style={styles.title}>Cambiar estado</Text>
        <Text style={styles.subtitle}>
          Estado actual:{" "}
          <Text style={{ fontWeight: "700", color: CLAIM_STATUS_COLORS[currentStatus] }}>
            {CLAIM_STATUS_ICONS[currentStatus]} {CLAIM_STATUS_LABELS[currentStatus]}
          </Text>
        </Text>

        {options.length === 0 ? (
          <View style={styles.emptyRow}>
            <Text style={styles.emptyText}>No hay transiciones disponibles desde este estado.</Text>
          </View>
        ) : (
          options.map((status) => {
            const color = CLAIM_STATUS_COLORS[status];
            return (
              <TouchableOpacity
                key={status}
                style={styles.option}
                onPress={() => { onSelect(status); onClose(); }}
                activeOpacity={0.7}
              >
                <View style={[styles.optionIcon, { backgroundColor: color + "20" }]}>
                  <Text style={{ fontSize: 20 }}>{CLAIM_STATUS_ICONS[status]}</Text>
                </View>
                <View style={styles.optionBody}>
                  <Text style={[styles.optionLabel, { color }]}>{CLAIM_STATUS_LABELS[status]}</Text>
                  <Text style={styles.optionHint}>{TRANSITION_HINTS[`${currentStatus}_${status}`] ?? ""}</Text>
                </View>
                <Text style={styles.arrow}>›</Text>
              </TouchableOpacity>
            );
          })
        )}
      </SafeAreaView>
    </Modal>
  );
}

// Textos de ayuda contextuales para cada transición
const TRANSITION_HINTS: Record<string, string> = {
  "draft_submitted":          "Envía el siniestro a la aseguradora",
  "draft_closed":             "Descarta este borrador",
  "submitted_under_review":   "La aseguradora está revisando el caso",
  "submitted_rejected":       "La aseguradora ha rechazado la reclamación",
  "submitted_closed":         "Cierra el siniestro manualmente",
  "under_review_approved":    "La aseguradora ha aprobado la indemnización",
  "under_review_rejected":    "La aseguradora ha rechazado la reclamación",
  "under_review_closed":      "Cierra el siniestro sin resolución",
  "approved_closed":          "Indemnización recibida, cerrar expediente",
  "rejected_closed":          "Archivar siniestro rechazado",
};

const styles = StyleSheet.create({
  backdrop:    { flex: 1, backgroundColor: "rgba(0,0,0,0.45)" },
  sheet:       { backgroundColor: "#fff", borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingHorizontal: 16, paddingBottom: 12 },
  handle:      { width: 40, height: 4, borderRadius: 2, backgroundColor: "#d1d5db", alignSelf: "center", marginVertical: 12 },
  title:       { fontSize: 17, fontWeight: "700", color: "#111827", marginBottom: 4 },
  subtitle:    { fontSize: 14, color: "#6b7280", marginBottom: 16 },
  emptyRow:    { paddingVertical: 20, alignItems: "center" },
  emptyText:   { color: "#9ca3af", fontSize: 14 },
  option:      { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 14, borderTopWidth: 1, borderTopColor: "#f3f4f6" },
  optionIcon:  { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  optionBody:  { flex: 1 },
  optionLabel: { fontSize: 15, fontWeight: "700" },
  optionHint:  { fontSize: 12, color: "#9ca3af", marginTop: 2 },
  arrow:       { fontSize: 20, color: "#d1d5db" },
});
