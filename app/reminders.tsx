/**
 * Pantalla: Gestión de recordatorios
 *
 * Vista completa de todos los reminders agrupados por póliza.
 * Permite cancelar reminders individualmente y ver el historial
 * de los ya enviados o fallidos.
 */

import { useEffect, useState } from "react";
import {
  View, Text, SectionList, StyleSheet, TouchableOpacity,
  ActivityIndicator, RefreshControl, Alert,
} from "react-native";
import { useRouter } from "expo-router";
import { useRemindersStore } from "@/store/reminders.store";
import { usePoliciesStore }  from "@/store/policies.store";
import { format, parseISO }  from "date-fns";
import { es }                from "date-fns/locale";
import type { Reminder }     from "@/types/database";

// ── Helpers ───────────────────────────────────────────────────────────────────

const STATUS_META: Record<Reminder["status"], { icon: string; color: string; label: string }> = {
  pending:   { icon: "⏳", color: "#d97706", label: "Pendiente" },
  sent:      { icon: "✅", color: "#16a34a", label: "Enviado"   },
  failed:    { icon: "❌", color: "#dc2626", label: "Fallido"   },
  cancelled: { icon: "🚫", color: "#9ca3af", label: "Cancelado" },
};

const CHANNEL_ICONS: Record<string, string> = { email: "📧", push: "🔔", sms: "💬" };
const DAYS_LABELS: Record<string, string>    = { "60": "60 días antes", "30": "30 días antes", "7": "7 días antes" };

// ── Tipos de sección ──────────────────────────────────────────────────────────

interface ReminderSection {
  policyName:  string;
  policyId:    string;
  data:        Reminder[];
}

// ── Componente fila ───────────────────────────────────────────────────────────

function ReminderItem({ reminder, onCancel }: { reminder: Reminder; onCancel: () => void }) {
  const meta  = STATUS_META[reminder.status];
  const isPending = reminder.status === "pending";

  return (
    <View style={styles.item}>
      <View style={[styles.itemIconBox, { backgroundColor: meta.color + "15" }]}>
        <Text style={styles.itemIcon}>{CHANNEL_ICONS[reminder.channel] ?? "🔔"}</Text>
      </View>

      <View style={styles.itemBody}>
        <Text style={styles.itemTitle}>{DAYS_LABELS[reminder.days_before] ?? `${reminder.days_before}d antes`}</Text>
        <Text style={styles.itemMeta}>
          {`${meta.icon} ${meta.label}`}
          {reminder.scheduled_at
            ? ` · ${format(parseISO(reminder.scheduled_at), "d MMM yyyy", { locale: es })}`
            : ""}
        </Text>
        {reminder.error_message && (
          <Text style={styles.itemError} numberOfLines={1}>{reminder.error_message}</Text>
        )}
      </View>

      {isPending && (
        <TouchableOpacity style={styles.cancelBtn} onPress={onCancel}>
          <Text style={styles.cancelText}>Cancelar</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

// ── Pantalla ──────────────────────────────────────────────────────────────────

export default function RemindersScreen() {
  const router  = useRouter();
  const { reminders, loading, fetchReminders, cancelReminder } = useRemindersStore();
  const { policies } = usePoliciesStore();
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => { fetchReminders(); }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchReminders();
    setRefreshing(false);
  };

  // Agrupar por póliza
  const sections: ReminderSection[] = (() => {
    const map = new Map<string, Reminder[]>();
    for (const r of reminders) {
      const arr = map.get(r.policy_id) ?? [];
      arr.push(r);
      map.set(r.policy_id, arr);
    }
    return Array.from(map.entries()).map(([policyId, data]) => {
      const policy = policies.find((p) => p.id === policyId);
      return {
        policyId,
        policyName: policy ? `${policy.insurer_name} · ${policy.policy_number}` : "Póliza eliminada",
        data: data.sort((a, b) => Number(a.days_before) - Number(b.days_before)),
      };
    });
  })();

  const handleCancel = (id: string, policyName: string) => {
    Alert.alert(
      "Cancelar recordatorio",
      `¿Seguro que no quieres recibir este aviso de "${policyName}"?`,
      [
        { text: "Mantener", style: "cancel" },
        { text: "Cancelar", style: "destructive", onPress: () => cancelReminder(id) },
      ]
    );
  };

  if (loading && reminders.length === 0) {
    return <ActivityIndicator style={{ flex: 1 }} color="#2563eb" />;
  }

  return (
    <View style={styles.screen}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={styles.back}>← Volver</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Recordatorios</Text>
        <View style={{ width: 60 }} />
      </View>

      {/* Info GDPR */}
      <View style={styles.infoBox}>
        <Text style={styles.infoText}>
          🔒 Los recordatorios se envían automáticamente a 60, 30 y 7 días antes del vencimiento de cada póliza. Puedes cancelar cualquiera individualmente.
        </Text>
      </View>

      {sections.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyIcon}>🔔</Text>
          <Text style={styles.emptyTitle}>Sin recordatorios</Text>
          <Text style={styles.emptyBody}>
            Los recordatorios se crean automáticamente al añadir pólizas activas.
          </Text>
        </View>
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(r) => r.id}
          renderItem={({ item, section }) => (
            <ReminderItem
              reminder={item}
              onCancel={() => handleCancel(item.id, section.policyName)}
            />
          )}
          renderSectionHeader={({ section }) => (
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle} numberOfLines={1}>
                {section.policyName}
              </Text>
              <TouchableOpacity onPress={() => router.push(`/policies/${section.policyId}`)}>
                <Text style={styles.sectionLink}>Ver póliza →</Text>
              </TouchableOpacity>
            </View>
          )}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          stickySectionHeadersEnabled={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#2563eb" />}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen:        { flex: 1, backgroundColor: "#f9fafb" },
  header:        { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 20, paddingTop: 56, paddingBottom: 16 },
  back:          { color: "#2563eb", fontSize: 15, width: 60 },
  title:         { fontSize: 18, fontWeight: "700", color: "#111827" },
  infoBox:       { marginHorizontal: 16, marginBottom: 8, backgroundColor: "#eff6ff", borderRadius: 10, padding: 12, borderWidth: 1, borderColor: "#bfdbfe" },
  infoText:      { fontSize: 12, color: "#1e40af", lineHeight: 18 },
  list:          { paddingHorizontal: 16, paddingBottom: 40 },
  sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 20, marginBottom: 8 },
  sectionTitle:  { fontSize: 15, fontWeight: "700", color: "#111827", flex: 1 },
  sectionLink:   { fontSize: 12, color: "#2563eb", fontWeight: "600" },
  item:          { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: "#fff", borderRadius: 10, padding: 14, marginBottom: 8, shadowColor: "#000", shadowOpacity: 0.03, shadowRadius: 3, elevation: 1 },
  itemIconBox:   { width: 40, height: 40, borderRadius: 10, alignItems: "center", justifyContent: "center", flexShrink: 0 },
  itemIcon:      { fontSize: 18 },
  itemBody:      { flex: 1 },
  itemTitle:     { fontSize: 14, fontWeight: "600", color: "#111827" },
  itemMeta:      { fontSize: 12, color: "#6b7280", marginTop: 2 },
  itemError:     { fontSize: 11, color: "#dc2626", marginTop: 3 },
  cancelBtn:     { borderWidth: 1, borderColor: "#fca5a5", borderRadius: 6, paddingHorizontal: 10, paddingVertical: 5 },
  cancelText:    { fontSize: 12, color: "#dc2626", fontWeight: "600" },
  empty:         { flex: 1, alignItems: "center", paddingTop: 80 },
  emptyIcon:     { fontSize: 40, marginBottom: 12 },
  emptyTitle:    { fontSize: 18, fontWeight: "700", color: "#374151", marginBottom: 6 },
  emptyBody:     { fontSize: 14, color: "#9ca3af", textAlign: "center", lineHeight: 20, paddingHorizontal: 32 },
});
