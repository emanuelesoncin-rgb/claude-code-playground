/**
 * Pantalla: Dashboard principal
 *
 * Secciones:
 *  1. Saludo personalizado + fecha
 *  2. Grid de métricas (4 KPIs)
 *  3. Accesos rápidos (QuickActions)
 *  4. Pólizas próximas a vencer (ExpiryWidget)
 *  5. Próximos recordatorios
 *  6. Siniestros abiertos (si hay)
 */

import { useEffect, useCallback } from "react";
import {
  View, Text, ScrollView, StyleSheet,
  RefreshControl, ActivityIndicator, TouchableOpacity,
} from "react-native";
import { useRouter } from "expo-router";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { useAuthStore }      from "@/store/auth.store";
import { usePoliciesStore }  from "@/store/policies.store";
import { useClaimsStore }    from "@/store/claims.store";
import { useRemindersStore } from "@/store/reminders.store";
import { useDashboard }      from "@/hooks/useDashboard";
import { MetricCard }        from "@/components/dashboard/MetricCard";
import { ExpiryWidget }      from "@/components/dashboard/ExpiryWidget";
import { ReminderRow }       from "@/components/dashboard/ReminderRow";
import { QuickActions }      from "@/components/dashboard/QuickActions";
import { ClaimCard }         from "@/components/claims/ClaimCard";
import { useState } from "react";

export default function DashboardScreen() {
  const router  = useRouter();
  const profile = useAuthStore((s) => s.profile);

  const { fetchPolicies,  loading: loadingP } = usePoliciesStore();
  const { fetchAllClaims, loading: loadingC } = useClaimsStore();
  const { fetchReminders, syncLocalAlarms }   = useRemindersStore();
  const { metrics, expiringPolicies, upcomingReminders } = useDashboard();

  const claims    = useClaimsStore((s) => s.claims);
  const policies  = usePoliciesStore((s) => s.policies);
  const [refreshing, setRefreshing] = useState(false);

  const loadAll = useCallback(async () => {
    await Promise.all([fetchPolicies(), fetchAllClaims(), fetchReminders()]);
    await syncLocalAlarms();
  }, []);

  useEffect(() => { loadAll(); }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadAll();
    setRefreshing(false);
  };

  const isLoading = (loadingP || loadingC) && policies.length === 0;
  const openClaims = claims.filter((c) => !["closed", "rejected"].includes(c.status)).slice(0, 3);
  const firstName  = profile?.full_name?.split(" ")[0] ?? "";
  const today      = format(new Date(), "EEEE d 'de' MMMM", { locale: es });
  // Capitaliza primera letra
  const todayLabel = today.charAt(0).toUpperCase() + today.slice(1);

  if (isLoading) {
    return (
      <View style={[styles.screen, { justifyContent: "center", alignItems: "center" }]}>
        <ActivityIndicator size="large" color="#2563eb" />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#2563eb" />}
    >
      {/* ── Saludo ─────────────────────────────────────────────────────────── */}
      <View style={styles.greeting}>
        <View>
          <Text style={styles.greetingName}>
            {firstName ? `Hola, ${firstName} 👋` : "Hola 👋"}
          </Text>
          <Text style={styles.greetingDate}>{todayLabel}</Text>
        </View>
        <TouchableOpacity style={styles.notifBtn} onPress={() => router.push("/reminders")}>
          {metrics.pendingReminders > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{metrics.pendingReminders}</Text>
            </View>
          )}
          <Text style={{ fontSize: 24 }}>🔔</Text>
        </TouchableOpacity>
      </View>

      {/* ── Métricas ───────────────────────────────────────────────────────── */}
      <View style={styles.metricsGrid}>
        <MetricCard
          icon="📋" label="Pólizas activas" value={metrics.activePolicies}
          color="#2563eb" onPress={() => router.push("/(tabs)/policies")}
        />
        <MetricCard
          icon="⏰" label="Próx. a vencer" value={expiringPolicies.length}
          color={expiringPolicies.some((e) => e.urgency === "critical") ? "#dc2626" : "#d97706"}
          highlight={expiringPolicies.some((e) => e.urgency === "critical")}
          onPress={() => router.push("/(tabs)/policies")}
        />
        <MetricCard
          icon="🗂️" label="Siniestros abiertos" value={metrics.openClaims}
          color="#7c3aed" onPress={() => router.push("/(tabs)/claims")}
        />
        <MetricCard
          icon="🔔" label="Recordatorios pendientes" value={metrics.pendingReminders}
          color="#16a34a" onPress={() => router.push("/reminders")}
        />
      </View>

      {/* ── Accesos rápidos ────────────────────────────────────────────────── */}
      <SectionHeader title="Accesos rápidos" />
      <QuickActions />

      {/* ── Vencimientos próximos ──────────────────────────────────────────── */}
      {expiringPolicies.length > 0 && (
        <>
          <SectionHeader
            title="Vencen pronto"
            action="Ver todas"
            onAction={() => router.push("/(tabs)/policies")}
          />
          <ExpiryWidget items={expiringPolicies} />
        </>
      )}

      {/* ── Próximos recordatorios ─────────────────────────────────────────── */}
      {upcomingReminders.length > 0 && (
        <>
          <SectionHeader
            title="Recordatorios"
            action="Gestionar"
            onAction={() => router.push("/reminders")}
          />
          <View style={styles.card}>
            {upcomingReminders.map((item) => (
              <ReminderRow key={item.reminder.id} item={item} />
            ))}
          </View>
        </>
      )}

      {/* ── Siniestros abiertos ────────────────────────────────────────────── */}
      {openClaims.length > 0 && (
        <>
          <SectionHeader
            title="Siniestros abiertos"
            action="Ver todos"
            onAction={() => router.push("/(tabs)/claims")}
          />
          {openClaims.map((claim) => {
            const policy = policies.find((p) => p.id === claim.policy_id);
            return (
              <ClaimCard
                key={claim.id}
                claim={claim}
                policyName={policy ? `${policy.insurer_name} · ${policy.policy_number}` : undefined}
                onPress={() => router.push(`/claims/${claim.id}`)}
              />
            );
          })}
        </>
      )}

      {/* ── Estado vacío global ────────────────────────────────────────────── */}
      {metrics.activePolicies === 0 && (
        <View style={styles.emptyState}>
          <Text style={styles.emptyIcon}>🛡️</Text>
          <Text style={styles.emptyTitle}>¡Empieza a protegerte!</Text>
          <Text style={styles.emptyBody}>
            Añade tu primera póliza para tener todos tus seguros organizados en un solo lugar.
          </Text>
          <TouchableOpacity
            style={styles.emptyBtn}
            onPress={() => router.push("/policies/new")}
          >
            <Text style={styles.emptyBtnText}>Añadir primera póliza</Text>
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
  );
}

function SectionHeader({
  title, action, onAction,
}: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {action && onAction && (
        <TouchableOpacity onPress={onAction}>
          <Text style={styles.sectionAction}>{action} →</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen:        { flex: 1, backgroundColor: "#f9fafb" },
  content:       { paddingBottom: 48 },
  greeting:      { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 20, paddingTop: 56, paddingBottom: 20 },
  greetingName:  { fontSize: 24, fontWeight: "800", color: "#111827" },
  greetingDate:  { fontSize: 13, color: "#9ca3af", marginTop: 2 },
  notifBtn:      { position: "relative", padding: 4 },
  badge:         { position: "absolute", top: 0, right: 0, backgroundColor: "#dc2626", borderRadius: 8, minWidth: 16, height: 16, alignItems: "center", justifyContent: "center", zIndex: 1 },
  badgeText:     { color: "#fff", fontSize: 10, fontWeight: "800", paddingHorizontal: 3 },
  metricsGrid:   { flexDirection: "row", flexWrap: "wrap", gap: 10, paddingHorizontal: 20, marginBottom: 8 },
  sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 20, marginTop: 24, marginBottom: 12 },
  sectionTitle:  { fontSize: 17, fontWeight: "700", color: "#111827" },
  sectionAction: { fontSize: 13, color: "#2563eb", fontWeight: "600" },
  card:          { backgroundColor: "#fff", borderRadius: 12, marginHorizontal: 20, paddingHorizontal: 16, shadowColor: "#000", shadowOpacity: 0.04, shadowRadius: 4, elevation: 1 },
  emptyState:    { alignItems: "center", paddingHorizontal: 32, paddingTop: 32 },
  emptyIcon:     { fontSize: 56, marginBottom: 16 },
  emptyTitle:    { fontSize: 20, fontWeight: "800", color: "#111827", marginBottom: 8 },
  emptyBody:     { fontSize: 14, color: "#6b7280", textAlign: "center", lineHeight: 22, marginBottom: 24 },
  emptyBtn:      { backgroundColor: "#2563eb", borderRadius: 10, paddingVertical: 13, paddingHorizontal: 24 },
  emptyBtnText:  { color: "#fff", fontWeight: "700", fontSize: 15 },
});
