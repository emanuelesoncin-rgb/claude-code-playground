/**
 * Select — picker nativo envuelto con label y estado de error.
 * Usa ActionSheet en iOS y el Picker nativo en Android.
 */

import { useState } from "react";
import {
  View, Text, TouchableOpacity, Modal, FlatList,
  StyleSheet, Platform, SafeAreaView,
} from "react-native";

export interface SelectOption<T extends string = string> {
  label: string;
  value: T;
  icon?:  string;
}

interface SelectProps<T extends string> {
  label:     string;
  value:     T | null;
  options:   SelectOption<T>[];
  onChange:  (value: T) => void;
  placeholder?: string;
  error?:    string;
}

export function Select<T extends string>({
  label, value, options, onChange, placeholder = "Seleccionar…", error,
}: SelectProps<T>) {
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.value === value);

  return (
    <View style={styles.wrapper}>
      <Text style={styles.label}>{label}</Text>
      <TouchableOpacity
        style={[styles.trigger, error ? styles.triggerError : styles.triggerDefault]}
        onPress={() => setOpen(true)}
        activeOpacity={0.7}
      >
        <Text style={[styles.triggerText, !selected && styles.placeholder]}>
          {selected ? `${selected.icon ?? ""} ${selected.label}`.trim() : placeholder}
        </Text>
        <Text style={styles.chevron}>▾</Text>
      </TouchableOpacity>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={() => setOpen(false)} />
        <SafeAreaView style={styles.sheet}>
          <View style={styles.sheetHandle} />
          <Text style={styles.sheetLabel}>{label}</Text>
          <FlatList
            data={options}
            keyExtractor={(o) => o.value}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={[styles.option, item.value === value && styles.optionSelected]}
                onPress={() => { onChange(item.value); setOpen(false); }}
              >
                {item.icon ? <Text style={styles.optionIcon}>{item.icon}</Text> : null}
                <Text style={[styles.optionText, item.value === value && styles.optionTextSelected]}>
                  {item.label}
                </Text>
                {item.value === value && <Text style={styles.checkmark}>✓</Text>}
              </TouchableOpacity>
            )}
          />
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper:           { marginBottom: 16 },
  label:             { fontSize: 13, fontWeight: "600", color: "#374151", marginBottom: 6 },
  trigger:           { flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderWidth: 1.5, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 14, backgroundColor: "#fff" },
  triggerDefault:    { borderColor: "#d1d5db" },
  triggerError:      { borderColor: "#ef4444", backgroundColor: "#fff5f5" },
  triggerText:       { fontSize: 16, color: "#111827" },
  placeholder:       { color: "#9ca3af" },
  chevron:           { color: "#6b7280", fontSize: 12 },
  errorText:         { marginTop: 5, fontSize: 12, color: "#ef4444" },
  backdrop:          { flex: 1, backgroundColor: "rgba(0,0,0,0.4)" },
  sheet:             { backgroundColor: "#fff", borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingHorizontal: 16, paddingBottom: 16, maxHeight: "60%" },
  sheetHandle:       { width: 40, height: 4, borderRadius: 2, backgroundColor: "#d1d5db", alignSelf: "center", marginVertical: 12 },
  sheetLabel:        { fontSize: 15, fontWeight: "700", color: "#111827", marginBottom: 8, paddingLeft: 4 },
  option:            { flexDirection: "row", alignItems: "center", paddingVertical: 14, paddingHorizontal: 4, borderBottomWidth: 1, borderBottomColor: "#f3f4f6" },
  optionSelected:    { backgroundColor: "#eff6ff" },
  optionIcon:        { fontSize: 20, marginRight: 12 },
  optionText:        { flex: 1, fontSize: 16, color: "#374151" },
  optionTextSelected:{ color: "#2563eb", fontWeight: "600" },
  checkmark:         { color: "#2563eb", fontWeight: "700" },
});
