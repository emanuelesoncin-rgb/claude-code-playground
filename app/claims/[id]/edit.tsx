/**
 * Pantalla: Editar siniestro (solo en estado draft)
 */

import { useEffect } from "react";
import { View, Text, StyleSheet, ActivityIndicator } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useClaimsStore } from "@/store/claims.store";
import { ClaimForm }      from "@/components/claims/ClaimForm";
import type { NewClaim }  from "@/types/database";

export default function EditClaimScreen() {
  const { id }  = useLocalSearchParams<{ id: string }>();
  const router  = useRouter();
  const { selectedClaim, loading, fetchClaim, updateClaim } = useClaimsStore();

  useEffect(() => { if (id) fetchClaim(id); }, [id]);

  const handleSubmit = async (data: NewClaim) => {
    await updateClaim(id!, {
      description:    data.description,
      claimed_amount: data.claimed_amount,
      currency:       data.currency,
    });
    router.back();
  };

  if (loading || !selectedClaim) {
    return <ActivityIndicator style={{ flex: 1 }} color="#2563eb" />;
  }

  const c = selectedClaim;

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.back} onPress={() => router.back()}>← Cancelar</Text>
        <Text style={styles.title}>Editar siniestro</Text>
        <View style={{ width: 70 }} />
      </View>
      <ClaimForm
        fixedPolicyId={c.policy_id}
        initialValues={{
          policy_id:      c.policy_id,
          incident_date:  c.incident_date,
          description:    c.description,
          claimed_amount: c.claimed_amount?.toString() ?? "",
          currency:       c.currency,
        }}
        onSubmit={handleSubmit}
        loading={loading}
        submitLabel="Guardar cambios"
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
