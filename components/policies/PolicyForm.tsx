/**
 * PolicyForm — formulario reutilizable para crear y editar pólizas.
 *
 * Props:
 *   initialValues  datos iniciales (para edición)
 *   onSubmit       callback con los datos validados
 *   loading        deshabilita el botón mientras guarda
 *   submitLabel    texto del botón principal
 */

import { useState, type ReactNode } from "react";
import { View, Text, ScrollView, StyleSheet } from "react-native";
import { FormField }  from "@/components/ui/FormField";
import { Select }     from "@/components/ui/Select";
import { DateInput }  from "@/components/ui/DateInput";
import { AuthButton } from "@/components/auth/AuthButton";
import {
  POLICY_TYPE_LABELS, POLICY_TYPE_ICONS,
  POLICY_STATUS_LABELS, CURRENCIES,
} from "@/constants/policies";
import type { PolicyType, PolicyStatus, NewPolicy } from "@/types/database";

// ── Tipos internos ────────────────────────────────────────────────────────────

interface FieldErrors { [k: string]: string }

type FormValues = {
  policy_type:     PolicyType | null;
  insurer_name:    string;
  policy_number:   string;
  status:          PolicyStatus;
  start_date:      string | null;
  end_date:        string | null;
  premium_amount:  string;
  currency:        string;
  coverage_amount: string;
  notes:           string;
};

interface PolicyFormProps {
  initialValues?: Partial<FormValues>;
  onSubmit:       (data: NewPolicy) => void;
  loading:        boolean;
  submitLabel?:   string;
  header?:        ReactNode;   // contenido opcional encima del formulario (p. ej. escaneo)
}

// ── Opciones de selects ───────────────────────────────────────────────────────

const TYPE_OPTIONS = Object.entries(POLICY_TYPE_LABELS).map(([value, label]) => ({
  value: value as PolicyType,
  label,
  icon:  POLICY_TYPE_ICONS[value as PolicyType],
}));

const STATUS_OPTIONS = Object.entries(POLICY_STATUS_LABELS).map(([value, label]) => ({
  value: value as PolicyStatus,
  label,
}));

const CURRENCY_OPTIONS = CURRENCIES.map((c) => ({ value: c, label: c }));

// ── Validación ────────────────────────────────────────────────────────────────

function validate(f: FormValues): FieldErrors {
  const e: FieldErrors = {};
  if (!f.policy_type)                        e.policy_type    = "Selecciona el tipo de seguro.";
  if (!f.insurer_name.trim())                e.insurer_name   = "Nombre de aseguradora obligatorio.";
  if (!f.policy_number.trim())               e.policy_number  = "Número de póliza obligatorio.";
  if (!f.start_date)                         e.start_date     = "Fecha de inicio obligatoria.";
  if (!f.end_date)                           e.end_date       = "Fecha de vencimiento obligatoria.";
  if (f.start_date && f.end_date && f.end_date <= f.start_date)
                                             e.end_date       = "El vencimiento debe ser posterior al inicio.";
  if (f.premium_amount && isNaN(Number(f.premium_amount)))
                                             e.premium_amount = "Introduce un número válido.";
  if (f.coverage_amount && isNaN(Number(f.coverage_amount)))
                                             e.coverage_amount = "Introduce un número válido.";
  return e;
}

// ── Componente ────────────────────────────────────────────────────────────────

const DEFAULT_VALUES: FormValues = {
  policy_type:     null,
  insurer_name:    "",
  policy_number:   "",
  status:          "active",
  start_date:      null,
  end_date:        null,
  premium_amount:  "",
  currency:        "EUR",
  coverage_amount: "",
  notes:           "",
};

export function PolicyForm({ initialValues, onSubmit, loading, submitLabel = "Guardar póliza", header }: PolicyFormProps) {
  const [form,   setForm]   = useState<FormValues>({ ...DEFAULT_VALUES, ...initialValues });
  const [errors, setErrors] = useState<FieldErrors>({});

  const set = <K extends keyof FormValues>(key: K, value: FormValues[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => { const e = { ...prev }; delete e[key]; return e; });
  };

  const handleSubmit = () => {
    const fieldErrors = validate(form);
    setErrors(fieldErrors);
    if (Object.keys(fieldErrors).length > 0) return;

    const payload: NewPolicy = {
      policy_type:     form.policy_type!,
      insurer_name:    form.insurer_name.trim(),
      policy_number:   form.policy_number.trim(),
      status:          form.status,
      start_date:      form.start_date!,
      end_date:        form.end_date!,
      premium_amount:  form.premium_amount  ? Number(form.premium_amount)  : null,
      currency:        form.currency,
      coverage_amount: form.coverage_amount ? Number(form.coverage_amount) : null,
      notes:           form.notes.trim() || null,
    };
    onSubmit(payload);
  };

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      {header}

      {/* Tipo de seguro */}
      <Select
        label="Tipo de seguro *"
        value={form.policy_type}
        options={TYPE_OPTIONS}
        onChange={(v) => set("policy_type", v)}
        error={errors.policy_type}
      />

      {/* Estado */}
      <Select
        label="Estado"
        value={form.status}
        options={STATUS_OPTIONS}
        onChange={(v) => set("status", v)}
      />

      <Text style={styles.sectionTitle}>Datos de la póliza</Text>

      <FormField
        label="Aseguradora *"
        value={form.insurer_name}
        onChangeText={(v) => set("insurer_name", v)}
        error={errors.insurer_name}
        placeholder="Mapfre, Axa, Generali…"
        autoCapitalize="words"
        returnKeyType="next"
      />

      <FormField
        label="Número de póliza *"
        value={form.policy_number}
        onChangeText={(v) => set("policy_number", v)}
        error={errors.policy_number}
        placeholder="AUTO-2024-001234"
        autoCapitalize="characters"
        returnKeyType="next"
      />

      <Text style={styles.sectionTitle}>Vigencia</Text>

      <DateInput
        label="Fecha de inicio *"
        value={form.start_date}
        onChange={(v) => set("start_date", v)}
        error={errors.start_date}
        maximumDate={form.end_date ? new Date(form.end_date) : undefined}
      />

      <DateInput
        label="Fecha de vencimiento *"
        value={form.end_date}
        onChange={(v) => set("end_date", v)}
        error={errors.end_date}
        minimumDate={form.start_date ? new Date(form.start_date) : new Date()}
      />

      <Text style={styles.sectionTitle}>Importes (opcional)</Text>

      <View style={styles.row}>
        <View style={{ flex: 1, marginRight: 8 }}>
          <FormField
            label="Prima anual"
            value={form.premium_amount}
            onChangeText={(v) => set("premium_amount", v)}
            error={errors.premium_amount}
            prefix={form.currency}
            placeholder="0.00"
            keyboardType="decimal-pad"
          />
        </View>
        <View style={{ width: 90 }}>
          <Select
            label="Moneda"
            value={form.currency}
            options={CURRENCY_OPTIONS}
            onChange={(v) => set("currency", v)}
          />
        </View>
      </View>

      <FormField
        label="Capital asegurado"
        value={form.coverage_amount}
        onChangeText={(v) => set("coverage_amount", v)}
        error={errors.coverage_amount}
        prefix={form.currency}
        placeholder="0.00"
        keyboardType="decimal-pad"
      />

      <Text style={styles.sectionTitle}>Notas (opcional)</Text>

      <FormField
        label="Observaciones"
        value={form.notes}
        onChangeText={(v) => set("notes", v)}
        placeholder="Agente, teléfono de atención, condiciones especiales…"
        multiline
        numberOfLines={4}
        style={{ height: 96, textAlignVertical: "top", paddingTop: 12 }}
        returnKeyType="default"
      />

      <AuthButton
        label={submitLabel}
        onPress={handleSubmit}
        loading={loading}
        style={styles.submitButton}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container:    { padding: 20, paddingBottom: 48 },
  sectionTitle: { fontSize: 13, fontWeight: "700", color: "#6b7280", letterSpacing: 0.8, textTransform: "uppercase", marginBottom: 12, marginTop: 4 },
  row:          { flexDirection: "row", alignItems: "flex-start" },
  submitButton: { marginTop: 8 },
});
