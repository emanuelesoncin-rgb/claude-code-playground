/**
 * ReminderRow — fila de recordatorio pendiente con botón de cancelar.
 */

import { View, Text, TouchableOpacity, StyleSheet, Alert } from "react-native";
import type { UpcomingReminder } from "@/hooks/useDashboard";
import { useRemindersStore } from "@/store/reminders.store";

const CHANNEL_ICONS: Record<string, string> = {
  email: "📧",
  push:  "🔔",
  sms:   "💬",
};

const DAYS_COLOR: Record<string, string> = {
  "7":  "#dc2626",
  "30": "#d97706",
  "60": "#2563eb",
};

interface ReminderRowProps {
  item: UpcomingReminder;
}

export function ReminderRow({ item }: ReminderRowProps) {
  const { cancelReminder } = useRemindersStore();
  const { reminder, policyName, daysLeft } = item;
  const color = DAYS_COLOR[reminder.days_before] ?? "#6b7280";

  const handleCancel = () => {
    Alert.alert(
      "Cancelar recordatorio",
      `¿No quieres recibir este recordatorio de ${policyName}?`,
      [
        { text: "Mantener", style: "cancel" },
        { text: "Cancelar recordatorio", style: "destructive", onPress: () => cancelReminder(reminder.id) },
      ]
    );
  };

  return (
    <View style={styles.row}>
      {/* Icono canal */}
      <View style={[styles.iconBox, { backgroundColor: color + "15" }]}>
        <Text style={styles.icon}>{CHANNEL_ICONS[reminder.channel] ?? "🔔"}</Text>
      </View>

      {/* Texto */}
      <View style={styles.body}>
        <Text style={styles.policy} numberOfLines={1}>{policyName}</Text>
        <Text style={styles.meta}>
          <Text style={[styles.daysLabel, { color }]}>
            {daysLeft === 0 ? "Hoy" : `En ${daysLeft} día${daysLeft !== 1 ? "s" : ""}`}
          </Text>
          {" · "}
          {reminder.days_before}d antes del vencimiento
        </Text>
      </View>

      {/* Cancelar */}
      <TouchableOpacity style={styles.cancelBtn} onPress={handleCancel}>
        <Text style={styles.cancelText}>✕</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  row:        { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "#f3f4f6" },
  iconBox:    { width: 40, height: 40, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  icon:       { fontSize: 18 },
  body:       { flex: 1 },
  policy:     { fontSize: 14, fontWeight: "600", color: "#111827" },
  meta:       { fontSize: 12, color: "#9ca3af", marginTop: 2 },
  daysLabel:  { fontWeight: "700" },
  cancelBtn:  { padding: 6 },
  cancelText: { color: "#9ca3af", fontSize: 16 },
});
