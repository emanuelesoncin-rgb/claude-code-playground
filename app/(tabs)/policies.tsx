/**
 * Pantalla: Lista de pólizas
 * Filtra por estado y tipo con pills horizontales.
 */

import { useEffect, useState } from "react";
import {
  View, Text, FlatList, StyleSheet, TouchableOpacity,
  ActivityIndicator, RefreshControl, ScrollView,
} from "react-native";
import { useRouter } from "expo-router";
import { usePoliciesStore } from "@/store/policies.store";
import { PolicyCard } from "@/components/policies/PolicyCard";
import { POLICY_TYPE_LABELS, POLICY_TYPE_ICONS } from "@/constants/policies";
import type { Policy, PolicyType } from "@/types/database";

const ALL_FILTER = "all";
type Filter = typeof ALL_FILTER | PolicyType;

export default function PoliciesScreen() {
  const router = useRouter();
  const { policies, loading, fetchPolicies } = usePoliciesStore();
  const [filter,     setFilter]     = useState<Filter>(ALL_FILTER);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => { fetchPolicies(); }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchPolicies();
    setRefreshing(false);
  };

  const filtered: Policy[] = filter === ALL_FILTER
    ? policies
    : policies.filter((p) => p.policy_type === filter);

  const filterOptions: { value: Filter; label: string; icon?: string }[] = [
    { value: ALL_FILTER, label: "Todas" },
    ...Object.entries(POLICY_TYPE_LABELS).map(([value, label]) => ({
      value: value as PolicyType,
      label,
      icon:  POLICY_TYPE_ICONS[value as PolicyType],
    })),
  ];

  return (
    <View style={styles.screen}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Mis pólizas</Text>
        <TouchableOpacity style={styles.addBtn} onPress={() => router.push("/policies/new")}>
          <Text style={styles.addBtnText}>+ Nueva</Text>
        </TouchableOpacity>
      </View>

      {/* Filtros */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
      >
        {filterOptions.map((f) => (
          <TouchableOpacity
            key={f.value}
            style={[styles.filterPill, filter === f.value && styles.filterPillActive]}
            onPress={() => setFilter(f.value)}
          >
            {f.icon ? <Text style={styles.filterIcon}>{f.icon}</Text> : null}
            <Text style={[styles.filterText, filter === f.value && styles.filterTextActive]}>
              {f.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Lista */}
      {loading && policies.length === 0
        ? <ActivityIndicator color="#2563eb" style={{ marginTop: 60 }} />
        : <FlatList
            data={filtered}
            keyExtractor={(p) => p.id}
            renderItem={({ item }) => (
              <PolicyCard
                policy={item}
                onPress={() => router.push(`/policies/${item.id}`)}
              />
            )}
            contentContainerStyle={styles.list}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={
              <View style={styles.empty}>
                <Text style={styles.emptyIcon}>📋</Text>
                <Text style={styles.emptyTitle}>Sin pólizas</Text>
                <Text style={styles.emptyBody}>
                  {filter === ALL_FILTER
                    ? "Añade tu primera póliza para empezar."
                    : `No tienes pólizas de tipo ${POLICY_TYPE_LABELS[filter as PolicyType]}.`}
                </Text>
              </View>
            }
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#2563eb" />}
          />
      }
    </View>
  );
}

const styles = StyleSheet.create({
  screen:           { flex: 1, backgroundColor: "#f9fafb" },
  header:           { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 20, paddingTop: 56, paddingBottom: 12 },
  title:            { fontSize: 26, fontWeight: "800", color: "#111827" },
  addBtn:           { backgroundColor: "#2563eb", borderRadius: 8, paddingHorizontal: 14, paddingVertical: 8 },
  addBtnText:       { color: "#fff", fontWeight: "700", fontSize: 14 },
  filterRow:        { paddingHorizontal: 16, paddingBottom: 12, gap: 8 },
  filterPill:       { flexDirection: "row", alignItems: "center", gap: 4, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 7, backgroundColor: "#fff", borderWidth: 1.5, borderColor: "#e5e7eb" },
  filterPillActive: { backgroundColor: "#2563eb", borderColor: "#2563eb" },
  filterIcon:       { fontSize: 14 },
  filterText:       { fontSize: 13, color: "#6b7280", fontWeight: "500" },
  filterTextActive: { color: "#fff", fontWeight: "700" },
  list:             { paddingHorizontal: 16, paddingBottom: 24 },
  empty:            { alignItems: "center", paddingTop: 60 },
  emptyIcon:        { fontSize: 40, marginBottom: 12 },
  emptyTitle:       { fontSize: 18, fontWeight: "700", color: "#374151", marginBottom: 6 },
  emptyBody:        { fontSize: 14, color: "#9ca3af", textAlign: "center", lineHeight: 20 },
});
