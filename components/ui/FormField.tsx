/**
 * FormField — input de texto genérico con label y error.
 * Diferente de AuthInput: sin shake, con soporte de prefix/suffix y keyboardType numérico.
 */

import { forwardRef } from "react";
import { View, Text, TextInput, TextInputProps, StyleSheet, Platform } from "react-native";

interface FormFieldProps extends TextInputProps {
  label:   string;
  error?:  string;
  prefix?: string;   // p.ej. "€"
  hint?:   string;   // texto de ayuda bajo el campo
}

export const FormField = forwardRef<TextInput, FormFieldProps>(
  ({ label, error, prefix, hint, ...rest }, ref) => (
    <View style={styles.wrapper}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.row, error ? styles.rowError : styles.rowDefault]}>
        {prefix ? <Text style={styles.prefix}>{prefix}</Text> : null}
        <TextInput
          ref={ref}
          style={styles.input}
          placeholderTextColor="#9ca3af"
          {...rest}
        />
      </View>
      {error ? <Text style={styles.errorText}>{error}</Text>
             : hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  )
);

FormField.displayName = "FormField";

const styles = StyleSheet.create({
  wrapper:   { marginBottom: 16 },
  label:     { fontSize: 13, fontWeight: "600", color: "#374151", marginBottom: 6 },
  row:       { flexDirection: "row", alignItems: "center", borderWidth: 1.5, borderRadius: 10, paddingHorizontal: 14, backgroundColor: "#fff" },
  rowDefault:{ borderColor: "#d1d5db" },
  rowError:  { borderColor: "#ef4444", backgroundColor: "#fff5f5" },
  prefix:    { fontSize: 16, color: "#6b7280", marginRight: 6 },
  input:     { flex: 1, fontSize: 16, color: "#111827", paddingVertical: Platform.OS === "ios" ? 14 : 12 },
  errorText: { marginTop: 5, fontSize: 12, color: "#ef4444" },
  hint:      { marginTop: 5, fontSize: 12, color: "#9ca3af" },
});
