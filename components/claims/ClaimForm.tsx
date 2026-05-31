/**
 * ClaimForm — formulario para crear y editar siniestros.
 * Si se pasa policyId como prop, el selector de póliza aparece prefijado y bloqueado.
 */

import { useState, useEffect } from "react";
import type { ReactNode } from "react";
import { View, Text, ScrollView, StyleSheet } from "react-native";
import { FormField }  from "@/components/ui/FormField";
import { Select }     from "@/components/ui/Select";
import { DateInput }  from "@/components/ui/DateInput";
import { AuthButton } from "@/components/auth/AuthButton";
import { usePoliciesStore } from "@/store/policies.store";
import { POLICY_TYPE_ICONS } from "@/constants/policies";
import type { NewClaim, ClaimStatus } from "@/types/database";

interface FieldErrors { [k: string]: string }

type FormValues = {
  policy_id:      string | null;
  incident_date:  string | null;
  description:    string;
  claimed_amount: string;
  currency:       string;
};

interface ClaimFormProps {
  initialValues?: Partial<FormValues>;
  fixedPolicyId?: string;   // bloquea el selector de póliza
  header?:        ReactNode; // contenido opcional sobre el formulario (p.ej. ClaimRouter)
  onSubmit:       (data: NewClaim) => void;
  loading:        boolean;
  submitLabel?:   string;
}

const CURRENCIES = [
  { value: "EUR", label: "EUR" },
  { value: "USD", label: "USD" },
  { value: "GBP", label: "GBP" },
];

const DEFAULT: FormValues = {
  policy_id:      null,
  incident_date:  null,
  description:    "",
  claimed_amount: "",
  currency:       "EUR",
};

function validate(f: FormValues): FieldErrors {
  const e: FieldErrors = {};
  if (!f.policy_id)                         e.policy_id      = "Selecciona la póliza afectada.";
  if (!f.incident_date)                     e.incident_date  = "Indica la fecha del incidente.";
  if (f.description.trim().length < 10)     e.description    = "Describe el siniestro (mínimo 10 caracteres).";
  if (f.claimed_amount && isNaN(Number(f.claimed_amount)))
                                            e.claimed_amount = "Introduce un importe válido.";
  return e;
}

export function ClaimForm({
  initialValues, fixedPolicyId, header, onSubmit, loading, submitLabel = "Crear siniestro",
}: ClaimFormProps) {
  const { policies, fetchPolicies } = usePoliciesStore();
  const [form,   setForm]   = useState<FormValues>({
    ...DEFAULT,
    ...initialValues,
    ...(fixedPolicyId ? { policy_id: fixedPolicyId } : {}),
  });
  const [errors, setErrors] = useState<FieldErrors>({});

  useEffect(() => { if (policies.length === 0) fetchPolicies(); }, []);

  const set = <K extends keyof FormValues>(key: K, value: FormValues[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => { const e = { ...prev }; delete e[key]; return e; });
  };

  const policyOptions = policies.map((p) => ({
    value: p.id,
    label: `${p.insurer_name} · ${p.policy_number}`,
    icon:  POLICY_TYPE_ICONS[p.policy_type],
  }));

  const handleSubmit = () => {
    const fieldErrors = validate(form);
    setErrors(fieldErrors);
    if (Object.keys(fieldErrors).length > 0) return;

    const payload: NewClaim = {
      policy_id:      form.policy_id!,
      incident_date:  form.incident_date!,
      description:    form.description.trim(),
      claimed_amount: form.claimed_amount ? Number(form.claimed_amount) : null,
      currency:       form.currency,
      status:         "draft" as ClaimStatus,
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

      {/* Póliza */}
      <Select
        label="Póliza afectada *"
        value={form.policy_id}
        options={policyOptions}
        onChange={(v) => set("policy_id", v)}
        error={errors.policy_id}
        placeholder="Selecciona la póliza…"
      />
      {fixedPolicyId && (
        <Text style={styles.hint}>Póliza fijada desde el detalle de la póliza.</Text>
      )}

      {/* Fecha del incidente */}
      <DateInput
        label="Fecha del incidente *"
        value={form.incident_date}
        onChange={(v) => set("incident_date", v)}
        error={errors.incident_date}
        maximumDate={new Date()}
      />

      {/* Descripción */}
      <Text style={styles.sectionTitle}>Descripción del siniestro</Text>
      <FormField
        label="¿Qué ocurrió? *"
        value={form.description}
        onChangeText={(v) => set("description", v)}
        error={errors.description}
        placeholder="Describe con detalle qué sucedió, circunstancias, daños…"
        multiline
        numberOfLines={5}
        style={{ height: 120, textAlignVertical: "top", paddingTop: 12 }}
      />

      {/* Importe reclamado */}
      <Text style={styles.sectionTitle}>Importe (opcional)</Text>
      <View style={styles.row}>
        <View style={{ flex: 1, marginRight: 8 }}>
          <FormField
            label="Importe reclamado"
            value={form.claimed_amount}
            onChangeText={(v) => set("claimed_amount", v)}
            error={errors.claimed_amount}
            prefix={form.currency}
            placeholder="0.00"
            keyboardType="decimal-pad"
          />
        </View>
        <View style={{ width: 90 }}>
          <Select
            label="Moneda"
            value={form.currency}
            options={CURRENCIES}
            onChange={(v) => set("currency", v)}
          />
        </View>
      </View>

      <AuthButton
        label={submitLabel}
        onPress={handleSubmit}
        loading={loading}
        style={styles.submitBtn}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container:    { padding: 20, paddingBottom: 48 },
  sectionTitle: { fontSize: 13, fontWeight: "700", color: "#6b7280", letterSpacing: 0.8, textTransform: "uppercase", marginBottom: 12, marginTop: 4 },
  hint:         { fontSize: 12, color: "#9ca3af", marginTop: -12, marginBottom: 12 },
  row:          { flexDirection: "row", alignItems: "flex-start" },
  submitBtn:    { marginTop: 8 },
});
