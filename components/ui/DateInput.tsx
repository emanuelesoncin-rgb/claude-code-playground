/**
 * DateInput — selector de fecha cross-platform.
 * iOS: DateTimePicker nativo en modal.
 * Android: DateTimePicker nativo (abre automáticamente).
 */

import { useState } from "react";
import { View, Text, TouchableOpacity, Modal, StyleSheet, Platform, SafeAreaView } from "react-native";
import DateTimePicker, { DateTimePickerEvent } from "@react-native-community/datetimepicker";
import { format, parseISO } from "date-fns";
import { es } from "date-fns/locale";

interface DateInputProps {
  label:        string;
  value:        string | null;   // ISO date "YYYY-MM-DD"
  onChange:     (isoDate: string) => void;
  error?:       string;
  minimumDate?: Date;
  maximumDate?: Date;
}

export function DateInput({ label, value, onChange, error, minimumDate, maximumDate }: DateInputProps) {
  const [open, setOpen] = useState(false);
  const date = value ? parseISO(value) : new Date();

  const handleChange = (_: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS === "android") setOpen(false);
    if (selected) onChange(format(selected, "yyyy-MM-dd"));
  };

  const displayValue = value
    ? format(parseISO(value), "d 'de' MMMM yyyy", { locale: es })
    : null;

  return (
    <View style={styles.wrapper}>
      <Text style={styles.label}>{label}</Text>
      <TouchableOpacity
        style={[styles.trigger, error ? styles.triggerError : styles.triggerDefault]}
        onPress={() => setOpen(true)}
        activeOpacity={0.7}
      >
        <Text style={[styles.triggerText, !displayValue && styles.placeholder]}>
          {displayValue ?? "Seleccionar fecha…"}
        </Text>
        <Text style={styles.icon}>📅</Text>
      </TouchableOpacity>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      {Platform.OS === "ios" ? (
        <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
          <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={() => setOpen(false)} />
          <SafeAreaView style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <TouchableOpacity onPress={() => setOpen(false)}>
                <Text style={styles.sheetDone}>Hecho</Text>
              </TouchableOpacity>
            </View>
            <DateTimePicker
              value={date}
              mode="date"
              display="spinner"
              locale="es-ES"
              onChange={handleChange}
              minimumDate={minimumDate}
              maximumDate={maximumDate}
              style={{ backgroundColor: "#fff" }}
            />
          </SafeAreaView>
        </Modal>
      ) : (
        open && (
          <DateTimePicker
            value={date}
            mode="date"
            display="default"
            onChange={handleChange}
            minimumDate={minimumDate}
            maximumDate={maximumDate}
          />
        )
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper:        { marginBottom: 16 },
  label:          { fontSize: 13, fontWeight: "600", color: "#374151", marginBottom: 6 },
  trigger:        { flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderWidth: 1.5, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 14, backgroundColor: "#fff" },
  triggerDefault: { borderColor: "#d1d5db" },
  triggerError:   { borderColor: "#ef4444", backgroundColor: "#fff5f5" },
  triggerText:    { fontSize: 16, color: "#111827" },
  placeholder:    { color: "#9ca3af" },
  icon:           { fontSize: 16 },
  errorText:      { marginTop: 5, fontSize: 12, color: "#ef4444" },
  backdrop:       { flex: 1, backgroundColor: "rgba(0,0,0,0.4)" },
  sheet:          { backgroundColor: "#fff", borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  sheetHeader:    { flexDirection: "row", justifyContent: "flex-end", padding: 16, borderBottomWidth: 1, borderBottomColor: "#f3f4f6" },
  sheetDone:      { color: "#2563eb", fontSize: 16, fontWeight: "700" },
});
