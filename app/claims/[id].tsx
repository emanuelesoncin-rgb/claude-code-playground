/**
 * Pantalla: Detalle de siniestro con timeline interactivo.
 *
 * Secciones:
 *  1. Cabecera — estado actual + badge de color
 *  2. Datos del incidente
 *  3. Timeline completo de estados
 *  4. Notas de resolución (editable si el estado lo permite)
 *  5. Botón de avance de estado
 *  6. Documentos adjuntos al siniestro
 */

import { useEffect, useState } from "react";
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity,
  Alert, ActivityIndicator, TextInput,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useClaimsStore }    from "@/store/claims.store";
import { usePoliciesStore }  from "@/store/policies.store";
import { useDocumentsStore } from "@/store/documents.store";
import { ClaimTimeline }     from "@/components/claims/ClaimTimeline";
import { ClaimStatusPicker } from "@/components/claims/ClaimStatusPicker";
import { DocumentItem }      from "@/components/policies/DocumentItem";
import { DocumentUploader }  from "@/components/policies/DocumentUploader";
import {
  CLAIM_STATUS_LABELS, CLAIM_STATUS_COLORS,
  CLAIM_STATUS_ICONS, CLAIM_STATUS_TRANSITIONS,
} from "@/constants/claims";
import { format, parseISO } from "date-fns";
import { es } from "date-fns/locale";
import type { ClaimStatus, Document } from "@/types/database";

export default function ClaimDetailScreen() {
  const { id }  = useLocalSearchParams<{ id: string }>();
  const router  = useRouter();
  const { selectedClaim, loading, fetchClaim, advanceStatus, updateClaim, deleteClaim } = useClaimsStore();
  const { policies }                   = usePoliciesStore();
  const { documents, fetchDocumentsByPolicy } = useDocumentsStore();

  const [showPicker,  setShowPicker]  = useState(false);
  const [editNotes,   setEditNotes]   = useState(false);
  const [notesValue,  setNotesValue]  = useState("");
  const [docs,        setDocs]        = useState<Document[]>([]);
  const [savingNotes, setSavingNotes] = useState(false);

  useEffect(() => {
    if (!id) return;
    fetchClaim(id);
  }, [id]);

  useEffect(() => {
    if (!selectedClaim) return;
    setNotesValue(selectedClaim.resolution_notes ?? "");
    // Cargamos documentos usando policy_id del siniestro como agrupador
    fetchDocumentsByPolicy(selectedClaim.policy_id).then(() =>
      setDocs(useDocumentsStore.getState().documents)
    );
  }, [selectedClaim?.id]);

  useEffect(() => { setDocs(documents); }, [documents]);

  if (loading || !selectedClaim) {
    return <ActivityIndicator style={{ flex: 1 }} color="#2563eb" />;
  }

  const c = selectedClaim;
  const statusColor   = CLAIM_STATUS_COLORS[c.status];
  const policy        = policies.find((p) => p.id === c.policy_id);
  const canAdvance    = CLAIM_STATUS_TRANSITIONS[c.status].length > 0;
  const isClosed      = c.status === "closed" || c.status === "rejected";

  const handleAdvance = async (nextStatus: ClaimStatus) => {
    await advanceStatus(c.id, nextStatus);
  };

  const handleSaveNotes = async () => {
    setSavingNotes(true);
    await updateClaim(c.id, { resolution_notes: notesValue.trim() || null });
    setSavingNotes(false);
    setEditNotes(false);
  };

  const handleDelete = () => {
    Alert.alert(
      "Eliminar siniestro",
      "¿Seguro que quieres eliminar este siniestro? Esta acción no se puede deshacer.",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Eliminar", style: "destructive",
          onPress: async () => { await deleteClaim(c.id); router.back(); },
        },
      ]
    );
  };

  return (
    <>
      <ScrollView style={styles.screen} contentContainerStyle={{ paddingBottom: 48 }} showsVerticalScrollIndicator={false}>
        {/* Cabecera */}
        <View style={styles.hero}>
          <TouchableOpacity onPress={() => router.back()}>
            <Text style={styles.back}>← Volver</Text>
          </TouchableOpacity>
          <View style={[styles.statusRow]}>
            <View style={[styles.statusBadge, { backgroundColor: statusColor + "18" }]}>
              <Text style={styles.statusIcon}>{CLAIM_STATUS_ICONS[c.status]}</Text>
              <Text style={[styles.statusLabel, { color: statusColor }]}>
                {CLAIM_STATUS_LABELS[c.status]}
              </Text>
            </View>
            {!isClosed && canAdvance && (
              <TouchableOpacity
                style={[styles.advanceBtn, { borderColor: statusColor }]}
                onPress={() => setShowPicker(true)}
              >
                <Text style={[styles.advanceBtnText, { color: statusColor }]}>
                  Cambiar estado ›
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Datos del incidente */}
        <View style={styles.card}>
          <Row label="Fecha del incidente" value={format(parseISO(c.incident_date), "d 'de' MMMM yyyy", { locale: es })} />
          {policy && <Row label="Póliza" value={`${policy.insurer_name} · ${policy.policy_number}`} />}
          {c.claimed_amount  != null && <Row label="Importe reclamado" value={`${c.claimed_amount.toLocaleString("es-ES")} ${c.currency}`} />}
          {c.approved_amount != null && <Row label="Importe aprobado"  value={`${c.approved_amount.toLocaleString("es-ES")} ${c.currency}`} highlight />}
          {c.insurer_ref && <Row label="Ref. aseguradora" value={c.insurer_ref} />}
          {c.resolved_at && <Row label="Resuelto el" value={format(parseISO(c.resolved_at), "d MMM yyyy", { locale: es })} />}
        </View>

        {/* Descripción */}
        <View style={[styles.card, { marginTop: 12 }]}>
          <Text style={styles.cardLabel}>Descripción</Text>
          <Text style={styles.description}>{c.description}</Text>
        </View>

        {/* Timeline */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Historial del siniestro</Text>
          <View style={styles.card}>
            <View style={{ padding: 16 }}>
              <ClaimTimeline claim={c} />
            </View>
          </View>
        </View>

        {/* Notas de resolución */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Notas de resolución</Text>
            {!editNotes && (
              <TouchableOpacity onPress={() => setEditNotes(true)}>
                <Text style={styles.editLink}>✏️ Editar</Text>
              </TouchableOpacity>
            )}
          </View>
          <View style={styles.card}>
            {editNotes ? (
              <View style={{ padding: 14 }}>
                <TextInput
                  style={styles.notesInput}
                  value={notesValue}
                  onChangeText={setNotesValue}
                  multiline
                  numberOfLines={4}
                  placeholder="Añade notas sobre la resolución, compensación recibida, próximos pasos…"
                  placeholderTextColor="#9ca3af"
                  autoFocus
                />
                <View style={styles.notesActions}>
                  <TouchableOpacity style={styles.notesCancelBtn} onPress={() => { setEditNotes(false); setNotesValue(c.resolution_notes ?? ""); }}>
                    <Text style={styles.notesCancelText}>Cancelar</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.notesSaveBtn} onPress={handleSaveNotes} disabled={savingNotes}>
                    <Text style={styles.notesSaveText}>{savingNotes ? "Guardando…" : "Guardar"}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <Text style={[styles.notesDisplay, !c.resolution_notes && styles.notesPlaceholder]}>
                {c.resolution_notes ?? "Sin notas de resolución."}
              </Text>
            )}
          </View>
        </View>

        {/* Documentos */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Documentos ({docs.length})</Text>
          {docs.length > 0 && (
            <View style={styles.card}>
              {docs.map((doc) => (
                <DocumentItem
                  key={doc.id}
                  doc={doc}
                  onDeleted={(docId) => setDocs((prev) => prev.filter((d) => d.id !== docId))}
                />
              ))}
            </View>
          )}
          <View style={{ marginTop: 12 }}>
            <DocumentUploader
              policyId={c.policy_id}
              // La lista se sincroniza desde el store (efecto sobre `documents`);
              // prepender aquí volvería a añadir el doc y lo mostraría duplicado.
              onUploaded={() => {}}
            />
          </View>
        </View>

        {/* Eliminar */}
        {!isClosed && (
          <TouchableOpacity style={styles.deleteBtn} onPress={handleDelete}>
            <Text style={styles.deleteBtnText}>🗑 Eliminar siniestro</Text>
          </TouchableOpacity>
        )}
      </ScrollView>

      {/* Picker de estado */}
      <ClaimStatusPicker
        visible={showPicker}
        currentStatus={c.status}
        onSelect={handleAdvance}
        onClose={() => setShowPicker(false)}
      />
    </>
  );
}

function Row({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={[styles.rowValue, highlight && styles.rowValueHighlight]} numberOfLines={2}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen:            { flex: 1, backgroundColor: "#f9fafb" },
  hero:              { backgroundColor: "#fff", paddingHorizontal: 20, paddingTop: 56, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: "#f3f4f6" },
  back:              { color: "#2563eb", fontSize: 15, marginBottom: 12 },
  statusRow:         { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  statusBadge:       { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6 },
  statusIcon:        { fontSize: 18 },
  statusLabel:       { fontSize: 15, fontWeight: "700" },
  advanceBtn:        { borderWidth: 1.5, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6 },
  advanceBtnText:    { fontSize: 13, fontWeight: "600" },
  card:              { backgroundColor: "#fff", borderRadius: 12, marginHorizontal: 16, overflow: "hidden", shadowColor: "#000", shadowOpacity: 0.04, shadowRadius: 4, elevation: 1 },
  cardLabel:         { fontSize: 12, fontWeight: "700", color: "#6b7280", textTransform: "uppercase", letterSpacing: 0.6, padding: 14, paddingBottom: 4 },
  description:       { fontSize: 14, color: "#374151", lineHeight: 20, padding: 14, paddingTop: 6 },
  row:               { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "#f9fafb" },
  rowLabel:          { fontSize: 13, color: "#6b7280", flex: 1 },
  rowValue:          { fontSize: 14, fontWeight: "500", color: "#111827", maxWidth: "55%", textAlign: "right" },
  rowValueHighlight: { color: "#16a34a", fontWeight: "700" },
  section:           { marginHorizontal: 16, marginTop: 20 },
  sectionHeader:     { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
  sectionTitle:      { fontSize: 16, fontWeight: "700", color: "#111827" },
  editLink:          { color: "#2563eb", fontSize: 13 },
  notesInput:        { fontSize: 14, color: "#374151", minHeight: 96, textAlignVertical: "top", borderWidth: 1, borderColor: "#e5e7eb", borderRadius: 8, padding: 10, lineHeight: 20 },
  notesActions:      { flexDirection: "row", justifyContent: "flex-end", gap: 8, marginTop: 10 },
  notesCancelBtn:    { paddingHorizontal: 14, paddingVertical: 8 },
  notesCancelText:   { color: "#6b7280", fontWeight: "600" },
  notesSaveBtn:      { backgroundColor: "#2563eb", borderRadius: 8, paddingHorizontal: 14, paddingVertical: 8 },
  notesSaveText:     { color: "#fff", fontWeight: "600" },
  notesDisplay:      { fontSize: 14, color: "#374151", lineHeight: 20, padding: 14 },
  notesPlaceholder:  { color: "#9ca3af", fontStyle: "italic" },
  deleteBtn:         { marginHorizontal: 16, marginTop: 24, borderWidth: 1, borderColor: "#fca5a5", borderRadius: 10, padding: 14, alignItems: "center" },
  deleteBtnText:     { color: "#dc2626", fontWeight: "600" },
});
