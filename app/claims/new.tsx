/**
 * Pantalla: Nuevo siniestro
 * Acepta ?policyId= para prellenar y bloquear el selector de póliza.
 */

import { useState } from "react";
import { View, Text, StyleSheet } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useClaimsStore } from "@/store/claims.store";
import { ClaimForm }      from "@/components/claims/ClaimForm";
import { ClaimRouter }    from "@/components/claims/ClaimRouter";
import type { NewClaim }  from "@/types/database";

export default function NewClaimScreen() {
  const router    = useRouter();
  const { policyId } = useLocalSearchParams<{ policyId?: string }>();
  const { createClaim, loading } = useClaimsStore();

  // Prerelleno desde el Claim Router; el `key` remonta el formulario al aplicarlo.
  const [prefill, setPrefill] = useState<{ policy_id?: string; description?: string }>({});
  const [formKey, setFormKey] = useState(0);

  const handleUseRecommendation = (recommendedPolicyId: string, description: string) => {
    setPrefill({ policy_id: recommendedPolicyId, description });
    setFormKey((k) => k + 1);
  };

  const handleSubmit = async (data: NewClaim) => {
    const created = await createClaim(data);
    if (created) router.replace(`/claims/${created.id}`);
  };

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.back} onPress={() => router.back()}>← Cancelar</Text>
        <Text style={styles.title}>Nuevo siniestro</Text>
        <View style={{ width: 70 }} />
      </View>
      <ClaimForm
        key={formKey}
        fixedPolicyId={policyId}
        initialValues={prefill}
        // El asistente solo aparece en el flujo general (sin póliza prefijada).
        header={!policyId ? <ClaimRouter onUseRecommendation={handleUseRecommendation} /> : undefined}
        onSubmit={handleSubmit}
        loading={loading}
        submitLabel="Abrir siniestro"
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
