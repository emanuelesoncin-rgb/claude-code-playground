/**
 * Pantalla: Editar póliza
 */

import { useEffect } from "react";
import { View, Text, StyleSheet, ActivityIndicator } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { usePoliciesStore } from "@/store/policies.store";
import { PolicyForm }       from "@/components/policies/PolicyForm";
import type { NewPolicy }   from "@/types/database";

export default function EditPolicyScreen() {
  const { id }  = useLocalSearchParams<{ id: string }>();
  const router  = useRouter();
  const { selectedPolicy, loading, fetchPolicy, updatePolicy } = usePoliciesStore();

  useEffect(() => { if (id) fetchPolicy(id); }, [id]);

  const handleSubmit = async (data: NewPolicy) => {
    await updatePolicy(id!, data);
    router.back();
  };

  if (loading || !selectedPolicy) {
    return <ActivityIndicator style={{ flex: 1 }} color="#2563eb" />;
  }

  const p = selectedPolicy;

  // Prepara valores iniciales del formulario
  const initialValues = {
    policy_type:     p.policy_type,
    insurer_name:    p.insurer_name,
    policy_number:   p.policy_number,
    status:          p.status,
    start_date:      p.start_date,
    end_date:        p.end_date,
    premium_amount:  p.premium_amount?.toString()  ?? "",
    currency:        p.currency,
    coverage_amount: p.coverage_amount?.toString() ?? "",
    notes:           p.notes ?? "",
  };

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.back} onPress={() => router.back()}>← Cancelar</Text>
        <Text style={styles.title}>Editar póliza</Text>
        <View style={{ width: 70 }} />
      </View>
      <PolicyForm
        initialValues={initialValues}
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
