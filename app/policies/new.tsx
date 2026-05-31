/**
 * Pantalla: Nueva póliza
 *
 * Permite dar de alta una póliza a mano o escaneando el PDF/foto del contrato:
 * el botón "Escanear póliza" llama a la Edge Function extract-policy (Claude),
 * pre-rellena el formulario y el usuario revisa/corrige antes de crear.
 *
 * Las coberturas y exclusiones extraídas se guardan en policies.coverages al crear,
 * de modo que el detalle de la póliza ya las muestra (PolicyAnalysis). El análisis
 * profundo (límites/franquicias) sigue disponible re-analizando el documento adjunto.
 */

import { useState } from "react";
import { View, Text, StyleSheet, Alert } from "react-native";
import { useRouter } from "expo-router";
import { usePoliciesStore } from "@/store/policies.store";
import { useDocumentsStore } from "@/store/documents.store";
import { PolicyForm } from "@/components/policies/PolicyForm";
import { PolicyScanButton, type ScannedFile } from "@/components/policies/PolicyScanButton";
import type { NewPolicy, ExtractedPolicyResult, PolicyCoverages } from "@/types/database";

// Campos del formulario que el escaneo puede pre-rellenar (los importes son texto).
type Prefill = {
  policy_type:     NewPolicy["policy_type"] | null;
  insurer_name:    string;
  policy_number:   string;
  start_date:      string | null;
  end_date:        string | null;
  premium_amount:  string;
  currency:        string;
  coverage_amount: string;
};

export default function NewPolicyScreen() {
  const router = useRouter();
  const { createPolicy, updatePolicy, loading } = usePoliciesStore();
  const { uploadDocument } = useDocumentsStore();

  // formKey fuerza el remontado del formulario al aplicar una extracción nueva.
  const [formKey, setFormKey] = useState(0);
  const [prefill, setPrefill] = useState<Partial<Prefill>>({});
  // Coberturas/exclusiones extraídas: se persisten en coverages al crear.
  const [extracted, setExtracted] = useState<ExtractedPolicyResult | null>(null);
  // Archivo escaneado: se adjunta a la póliza automáticamente al crearla.
  const [scannedFile, setScannedFile] = useState<ScannedFile | null>(null);

  const handleExtracted = (result: ExtractedPolicyResult, file: ScannedFile) => {
    const f = result.fields;
    setPrefill({
      policy_type:     f.policy_type ?? null,
      insurer_name:    f.insurer_name ?? "",
      policy_number:   f.policy_number ?? "",
      start_date:      f.start_date,
      end_date:        f.end_date,
      // Normaliza coma decimal europea (21,08) a punto (21.08): el formulario
      // valida con Number(), que devuelve NaN ante una coma.
      premium_amount:  f.premium_amount  != null ? String(f.premium_amount).replace(",", ".")  : "",
      currency:        f.currency ?? "EUR",
      coverage_amount: f.coverage_amount != null ? String(f.coverage_amount).replace(",", ".") : "",
    });
    setExtracted(result);
    setScannedFile(file);
    setFormKey((k) => k + 1);
  };

  const handleSubmit = async (data: NewPolicy) => {
    const created = await createPolicy(data);
    if (!created) {
      Alert.alert(
        "No se pudo guardar",
        usePoliciesStore.getState().error ?? "Inténtalo de nuevo.",
      );
      return;
    }

    // Si el escaneo extrajo coberturas/exclusiones, guárdalas en el análisis
    // de la póliza para que el detalle las muestre desde el primer momento.
    const fields = extracted?.fields;
    if (fields && (fields.coberturas.length > 0 || fields.exclusiones.length > 0)) {
      const coverages: PolicyCoverages = {
        coberturas:          fields.coberturas,
        exclusiones:         fields.exclusiones,
        limites_franquicias: [],
        fecha_vencimiento:   fields.end_date ?? created.end_date ?? null,
        resumen:             fields.resumen,
        analizado_en:        new Date().toISOString(),
        modelo:              extracted!.modelo,
        documento_id:        null,
      };
      await updatePolicy(created.id, { coverages });
    }

    // Adjunta automáticamente el documento escaneado como contrato de la póliza.
    // No bloquea el alta: si el upload falla, la póliza ya está creada y el usuario
    // puede adjuntarlo a mano desde el detalle.
    if (scannedFile) {
      await uploadDocument({
        policyId:     created.id,
        localUri:     scannedFile.uri,
        fileName:     scannedFile.name,
        mimeType:     scannedFile.mimeType,
        documentType: "policy_contract",
      });
    }

    router.replace(`/policies/${created.id}`);
  };

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.back} onPress={() => router.back()}>← Cancelar</Text>
        <Text style={styles.title}>Nueva póliza</Text>
        <View style={{ width: 70 }} />
      </View>

      <PolicyForm
        key={formKey}
        initialValues={prefill}
        onSubmit={handleSubmit}
        loading={loading}
        submitLabel="Crear póliza"
        header={<PolicyScanButton onExtracted={handleExtracted} />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#fff" },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingTop: 56, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: "#f3f4f6" },
  back:   { color: "#2563eb", fontSize: 15, width: 70 },
  title:  { fontSize: 17, fontWeight: "700", color: "#111827" },
});
