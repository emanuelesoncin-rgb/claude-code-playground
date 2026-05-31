/**
 * Pantalla: Detalle de póliza
 * Muestra todos los datos + accesos a documentos, siniestros y edición.
 */

import { useEffect, useState } from "react";
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity,
  ActivityIndicator, Alert,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { usePoliciesStore }  from "@/store/policies.store";
import { useDocumentsStore } from "@/store/documents.store";
import { DocumentItem }      from "@/components/policies/DocumentItem";
import { DocumentUploader }  from "@/components/policies/DocumentUploader";
import { PolicyAnalysis }    from "@/components/policies/PolicyAnalysis";
import {
  POLICY_TYPE_LABELS, POLICY_TYPE_ICONS,
  POLICY_STATUS_LABELS, POLICY_STATUS_COLORS,
} from "@/constants/policies";
import { format, parseISO, differenceInDays } from "date-fns";
import { es } from "date-fns/locale";
import type { Document } from "@/types/database";

export default function PolicyDetailScreen() {
  const { id }    = useLocalSearchParams<{ id: string }>();
  const router    = useRouter();
  const { selectedPolicy, loading, fetchPolicy, deletePolicy } = usePoliciesStore();
  const { documents, fetchDocumentsByPolicy } = useDocumentsStore();
  const [docs, setDocs] = useState<Document[]>([]);

  useEffect(() => {
    if (!id) return;
    fetchPolicy(id);
    fetchDocumentsByPolicy(id).then(() => setDocs(useDocumentsStore.getState().documents));
  }, [id]);

  // Sincroniza docs locales con el store
  useEffect(() => { setDocs(documents); }, [documents]);

  const handleDelete = () => {
    Alert.alert(
      "Eliminar póliza",
      "Se eliminarán también todos sus documentos. ¿Continuar?",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Eliminar", style: "destructive",
          onPress: async () => { await deletePolicy(id!); router.back(); },
        },
      ]
    );
  };

  if (loading || !selectedPolicy) {
    return <ActivityIndicator style={{ flex: 1 }} color="#2563eb" />;
  }

  const p          = selectedPolicy;
  const daysLeft   = differenceInDays(parseISO(p.end_date), new Date());
  const statusColor = POLICY_STATUS_COLORS[p.status];

  return (
    <ScrollView style={styles.screen} contentContainerStyle={{ paddingBottom: 48 }} showsVerticalScrollIndicator={false}>
      {/* Cabecera */}
      <View style={styles.hero}>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={styles.back}>← Volver</Text>
        </TouchableOpacity>
        <View style={styles.heroContent}>
          <Text style={styles.heroIcon}>{POLICY_TYPE_ICONS[p.policy_type]}</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.insurer}>{p.insurer_name}</Text>
            <Text style={styles.number}>{p.policy_number}</Text>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: statusColor + "20" }]}>
            <Text style={[styles.statusText, { color: statusColor }]}>
              {POLICY_STATUS_LABELS[p.status]}
            </Text>
          </View>
        </View>
      </View>

      {/* Alerta de vencimiento */}
      {p.status === "active" && daysLeft <= 60 && (
        <View style={[styles.alert, daysLeft <= 7 ? styles.alertRed : daysLeft <= 30 ? styles.alertAmber : styles.alertBlue]}>
          <Text style={styles.alertText}>
            {daysLeft <= 0
              ? "⚠️ Esta póliza ha vencido."
              : `⏰ Vence en ${daysLeft} días (${format(parseISO(p.end_date), "d MMM yyyy", { locale: es })})`}
          </Text>
        </View>
      )}

      {/* Datos principales */}
      <View style={styles.card}>
        <Row label="Tipo"          value={`${POLICY_TYPE_ICONS[p.policy_type]} ${POLICY_TYPE_LABELS[p.policy_type]}`} />
        <Row label="Inicio"        value={format(parseISO(p.start_date), "d 'de' MMMM yyyy", { locale: es })} />
        <Row label="Vencimiento"   value={format(parseISO(p.end_date),   "d 'de' MMMM yyyy", { locale: es })} highlight={p.status === "active" && daysLeft <= 30} />
        {p.premium_amount  != null && <Row label="Prima anual"     value={`${p.premium_amount.toLocaleString("es-ES")} ${p.currency}`} />}
        {p.coverage_amount != null && <Row label="Capital aseg."   value={`${p.coverage_amount.toLocaleString("es-ES")} ${p.currency}`} />}
      </View>

      {p.notes && (
        <View style={styles.card}>
          <Text style={styles.cardLabel}>Notas</Text>
          <Text style={styles.notes}>{p.notes}</Text>
        </View>
      )}

      {/* Análisis inteligente (IA) */}
      <PolicyAnalysis policy={p} documents={docs} />

      {/* Acciones */}
      <View style={styles.actions}>
        <TouchableOpacity style={styles.actionBtn} onPress={() => router.push(`/policies/${p.id}/edit`)}>
          <Text style={styles.actionBtnText}>✏️ Editar</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionBtn} onPress={() => router.push(`/claims/new?policyId=${p.id}`)}>
          <Text style={styles.actionBtnText}>📝 Siniestro</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.actionBtn, styles.actionBtnDanger]} onPress={handleDelete}>
          <Text style={styles.actionBtnDangerText}>🗑 Eliminar</Text>
        </TouchableOpacity>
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

        <DocumentUploader
          policyId={p.id}
          onUploaded={(doc) => setDocs((prev) => [doc, ...prev])}
        />
      </View>
    </ScrollView>
  );
}

function Row({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={[styles.rowValue, highlight && styles.rowValueHighlight]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen:              { flex: 1, backgroundColor: "#f9fafb" },
  hero:                { backgroundColor: "#fff", paddingHorizontal: 20, paddingTop: 56, paddingBottom: 20, borderBottomWidth: 1, borderBottomColor: "#f3f4f6" },
  back:                { color: "#2563eb", fontSize: 15, marginBottom: 16 },
  heroContent:         { flexDirection: "row", alignItems: "center", gap: 12 },
  heroIcon:            { fontSize: 32 },
  insurer:             { fontSize: 20, fontWeight: "800", color: "#111827" },
  number:              { fontSize: 13, color: "#6b7280", marginTop: 2 },
  statusBadge:         { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 },
  statusText:          { fontSize: 12, fontWeight: "700" },
  alert:               { marginHorizontal: 16, marginTop: 12, borderRadius: 10, padding: 12 },
  alertRed:            { backgroundColor: "#fef2f2", borderWidth: 1, borderColor: "#fca5a5" },
  alertAmber:          { backgroundColor: "#fffbeb", borderWidth: 1, borderColor: "#fcd34d" },
  alertBlue:           { backgroundColor: "#eff6ff", borderWidth: 1, borderColor: "#bfdbfe" },
  alertText:           { fontSize: 13, color: "#374151", fontWeight: "500" },
  card:                { backgroundColor: "#fff", borderRadius: 12, marginHorizontal: 16, marginTop: 12, overflow: "hidden", shadowColor: "#000", shadowOpacity: 0.04, shadowRadius: 4, elevation: 1 },
  cardLabel:           { fontSize: 12, fontWeight: "700", color: "#6b7280", textTransform: "uppercase", letterSpacing: 0.6, padding: 14, paddingBottom: 4 },
  notes:               { fontSize: 14, color: "#374151", lineHeight: 20, padding: 14, paddingTop: 6 },
  row:                 { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "#f9fafb" },
  rowLabel:            { fontSize: 13, color: "#6b7280" },
  rowValue:            { fontSize: 14, fontWeight: "500", color: "#111827", maxWidth: "60%", textAlign: "right" },
  rowValueHighlight:   { color: "#dc2626", fontWeight: "700" },
  actions:             { flexDirection: "row", gap: 8, marginHorizontal: 16, marginTop: 12 },
  actionBtn:           { flex: 1, backgroundColor: "#fff", borderRadius: 10, paddingVertical: 12, alignItems: "center", borderWidth: 1, borderColor: "#e5e7eb" },
  actionBtnText:       { fontSize: 13, fontWeight: "600", color: "#374151" },
  actionBtnDanger:     { borderColor: "#fca5a5" },
  actionBtnDangerText: { fontSize: 13, fontWeight: "600", color: "#dc2626" },
  section:             { marginHorizontal: 16, marginTop: 20 },
  sectionTitle:        { fontSize: 16, fontWeight: "700", color: "#111827", marginBottom: 10 },
});
