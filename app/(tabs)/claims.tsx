/**
 * Pantalla: Lista de siniestros
 * Filtra por estado con pills + swipe to refresh.
 */

import { useEffect, useState } from "react";
import {
  View, Text, FlatList, StyleSheet, TouchableOpacity,
  ScrollView, RefreshControl, ActivityIndicator,
} from "react-native";
import { useRouter } from "expo-router";
import { useClaimsStore } from "@/store/claims.store";
import { ClaimCard }      from "@/components/claims/ClaimCard";
import { usePoliciesStore } from "@/store/policies.store";
import {
  CLAIM_STATUS_LABELS, CLAIM_STATUS_COLORS, CLAIM_STATUS_ICONS,
} from "@/constants/claims";
import type { Claim, ClaimStatus } from "@/types/database";

const ALL = "all";
type Filter = typeof ALL | ClaimStatus;

export default function ClaimsScreen() {
  const router = useRouter();
  const { claims, loading, fetchAllClaims } = useClaimsStore();
  const { policies, fetchPolicies }         = usePoliciesStore();
  const [filter,     setFilter]     = useState<Filter>(ALL);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    fetchAllClaims();
    fetchPolicies();
  }, []);

  const policyMap = Object.fromEntries(
    policies.map((p) => [p.id, `${p.insurer_name} · ${p.policy_number}`])
  );

  const filtered: Claim[] = filter === ALL
    ? claims
    : claims.filter((c) => c.status === filter);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchAllClaims();
    setRefreshing(false);
  };

  const statusFilters: { value: Filter; label: string }[] = [
    { value: ALL, label: "Todos" },
    ...Object.entries(CLAIM_STATUS_LABELS).map(([v, l]) => ({ value: v as ClaimStatus, label: l })),
  ];

  return (
    <View style={styles.screen}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Siniestros</Text>
        <TouchableOpacity style={styles.addBtn} onPress={() => router.push("/claims/new")}>
          <Text style={styles.addBtnText}>+ Nuevo</Text>
        </TouchableOpacity>
      </View>

      {/* Filtros de estado */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
        {statusFilters.map((f) => {
          const isActive = filter === f.value;
          const color    = f.value === ALL ? "#2563eb" : CLAIM_STATUS_COLORS[f.value as ClaimStatus];
          return (
            <TouchableOpacity
              key={f.value}
              style={[styles.pill, isActive && { backgroundColor: color, borderColor: color }]}
              onPress={() => setFilter(f.value)}
            >
              {f.value !== ALL && (
                <Text style={styles.pillIcon}>{CLAIM_STATUS_ICONS[f.value as ClaimStatus]}</Text>
              )}
              <Text style={[styles.pillText, isActive && styles.pillTextActive]}>
                {f.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Lista */}
      {loading && claims.length === 0
        ? <ActivityIndicator color="#2563eb" style={{ marginTop: 60 }} />
        : <FlatList
            data={filtered}
            keyExtractor={(c) => c.id}
            renderItem={({ item }) => (
              <ClaimCard
                claim={item}
                policyName={policyMap[item.policy_id]}
                onPress={() => router.push(`/claims/${item.id}`)}
              />
            )}
            contentContainerStyle={styles.list}
            showsVerticalScrollIndicator={false}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#2563eb" />}
            ListEmptyComponent={
              <View style={styles.empty}>
                <Text style={styles.emptyIcon}>🗂️</Text>
                <Text style={styles.emptyTitle}>Sin siniestros</Text>
                <Text style={styles.emptyBody}>
                  {filter === ALL
                    ? "Cuando tengas algún siniestro, aparecerá aquí."
                    : `No tienes siniestros con estado "${CLAIM_STATUS_LABELS[filter as ClaimStatus]}".`}
                </Text>
              </View>
            }
          />
      }
    </View>
  );
}

const styles = StyleSheet.create({
  screen:        { flex: 1, backgroundColor: "#f9fafb" },
  header:        { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 20, paddingTop: 56, paddingBottom: 12 },
  title:         { fontSize: 26, fontWeight: "800", color: "#111827" },
  addBtn:        { backgroundColor: "#2563eb", borderRadius: 8, paddingHorizontal: 14, paddingVertical: 8 },
  addBtnText:    { color: "#fff", fontWeight: "700", fontSize: 14 },
  filters:       { paddingHorizontal: 16, paddingBottom: 12, gap: 8 },
  pill:          { flexDirection: "row", alignItems: "center", gap: 4, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 7, backgroundColor: "#fff", borderWidth: 1.5, borderColor: "#e5e7eb" },
  pillIcon:      { fontSize: 13 },
  pillText:      { fontSize: 13, color: "#6b7280", fontWeight: "500" },
  pillTextActive:{ color: "#fff", fontWeight: "700" },
  list:          { paddingHorizontal: 16, paddingBottom: 24 },
  empty:         { alignItems: "center", paddingTop: 60 },
  emptyIcon:     { fontSize: 40, marginBottom: 12 },
  emptyTitle:    { fontSize: 18, fontWeight: "700", color: "#374151", marginBottom: 6 },
  emptyBody:     { fontSize: 14, color: "#9ca3af", textAlign: "center", lineHeight: 20 },
});
