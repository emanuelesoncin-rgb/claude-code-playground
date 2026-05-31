/**
 * ClaimRouter — asistente IA que recomienda qué póliza usar para un siniestro.
 *
 * Flujo:
 *  1. El usuario describe el siniestro en lenguaje natural.
 *  2. Se envía la descripción a la Edge Function `route-claim`, que recupera las
 *     pólizas activas del usuario y consulta a Claude.
 *  3. Se muestra la recomendación (póliza, motivo, pasos) como sugerencia.
 *  4. "Usar esta póliza" prerellena el formulario de siniestro con la póliza y la
 *     descripción ya escrita.
 */

import { useEffect, useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator, Alert } from "react-native";
import { useTranslation } from "react-i18next";
import { FormField } from "@/components/ui/FormField";
import { useClaimsStore }   from "@/store/claims.store";
import { usePoliciesStore } from "@/store/policies.store";
import { POLICY_TYPE_ICONS } from "@/constants/policies";
import type { ClaimRouteResult, ClaimRouteConfidence } from "@/types/database";

const MIN_CHARS = 15;

const CONFIDENCE_COLORS: Record<ClaimRouteConfidence, string> = {
  alta:  "#16a34a",
  media: "#d97706",
  baja:  "#dc2626",
};

interface ClaimRouterProps {
  /** Prerellena el formulario con la póliza recomendada y la descripción. */
  onUseRecommendation: (policyId: string, description: string) => void;
}

export function ClaimRouter({ onUseRecommendation }: ClaimRouterProps) {
  const { t } = useTranslation("claims");
  const { routeClaim } = useClaimsStore();
  const { policies, fetchPolicies } = usePoliciesStore();

  const [description, setDescription] = useState("");
  const [routing,     setRouting]     = useState(false);
  const [result,      setResult]      = useState<ClaimRouteResult | null>(null);
  const [error,       setError]       = useState<string | null>(null);

  useEffect(() => { if (policies.length === 0) fetchPolicies(); }, []);

  const hasActivePolicies = policies.some((p) => p.status === "active");

  const handleAnalyze = async () => {
    if (description.trim().length < MIN_CHARS) {
      setError(t("router.min_chars"));
      return;
    }
    setError(null);
    setRouting(true);
    const res = await routeClaim(description.trim());
    setRouting(false);

    if (res) setResult(res);
    else {
      Alert.alert(
        t("router.error_title"),
        useClaimsStore.getState().error ?? t("router.error_body"),
      );
    }
  };

  const confidenceLabel = (c: ClaimRouteConfidence) =>
    t(`router.confidence_${c}` as "router.confidence_alta");

  return (
    <View style={styles.container}>
      <View style={styles.head}>
        <Text style={styles.headIcon}>✨</Text>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{t("router.title")}</Text>
          <Text style={styles.subtitle}>{t("router.subtitle")}</Text>
        </View>
      </View>

      {!hasActivePolicies ? (
        <Text style={styles.noPolicies}>{t("router.no_policies")}</Text>
      ) : (
        <>
          <FormField
            label={t("router.description_label")}
            value={description}
            onChangeText={(v) => { setDescription(v); setError(null); }}
            error={error ?? undefined}
            placeholder={t("router.description_placeholder")}
            multiline
            numberOfLines={4}
            style={{ height: 100, textAlignVertical: "top", paddingTop: 12 }}
          />

          <TouchableOpacity
            style={[styles.analyzeBtn, routing && styles.analyzeBtnDisabled]}
            onPress={handleAnalyze}
            disabled={routing}
            activeOpacity={0.8}
          >
            {routing ? (
              <>
                <ActivityIndicator size="small" color="#fff" />
                <Text style={styles.analyzeBtnText}>{t("router.analyzing")}</Text>
              </>
            ) : (
              <Text style={styles.analyzeBtnText}>{t("router.analyze_btn")}</Text>
            )}
          </TouchableOpacity>

          {/* Recomendación */}
          {result && (
            <View style={styles.result}>
              <View style={styles.recHeader}>
                <Text style={styles.recLabel}>{t("router.recommended_label")}</Text>
                <View style={[styles.badge, { backgroundColor: CONFIDENCE_COLORS[result.recommendation.confianza] + "20" }]}>
                  <Text style={[styles.badgeText, { color: CONFIDENCE_COLORS[result.recommendation.confianza] }]}>
                    {t("router.confidence_label")}: {confidenceLabel(result.recommendation.confianza)}
                  </Text>
                </View>
              </View>

              <View style={styles.policyRow}>
                <Text style={styles.policyIcon}>{POLICY_TYPE_ICONS[result.policy.policy_type]}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.policyInsurer}>{result.policy.insurer_name}</Text>
                  <Text style={styles.policyNumber}>{result.policy.policy_number}</Text>
                </View>
              </View>

              <Text style={styles.blockTitle}>{t("router.why_label")}</Text>
              <Text style={styles.blockText}>{result.recommendation.motivo}</Text>

              {result.recommendation.advertencia ? (
                <View style={styles.warning}>
                  <Text style={styles.warningText}>⚠️ {result.recommendation.advertencia}</Text>
                </View>
              ) : null}

              {result.recommendation.pasos.length > 0 && (
                <>
                  <Text style={styles.blockTitle}>{t("router.steps_label")}</Text>
                  {result.recommendation.pasos.map((paso, i) => (
                    <View key={i} style={styles.step}>
                      <Text style={styles.stepNum}>{i + 1}</Text>
                      <Text style={styles.stepText}>{paso}</Text>
                    </View>
                  ))}
                </>
              )}

              <TouchableOpacity
                style={styles.useBtn}
                onPress={() => onUseRecommendation(result.policy.id, description.trim())}
                activeOpacity={0.8}
              >
                <Text style={styles.useBtnText}>{t("router.use_btn")}</Text>
              </TouchableOpacity>

              <Text style={styles.disclaimer}>{t("router.disclaimer")}</Text>
            </View>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container:        { backgroundColor: "#eff6ff", borderRadius: 12, padding: 16, marginBottom: 20, borderWidth: 1, borderColor: "#bfdbfe" },
  head:             { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 14 },
  headIcon:         { fontSize: 24 },
  title:            { fontSize: 15, fontWeight: "800", color: "#1e3a8a" },
  subtitle:         { fontSize: 12, color: "#3b5b8a", marginTop: 2, lineHeight: 17 },
  noPolicies:       { fontSize: 13, color: "#3b5b8a", lineHeight: 19 },
  analyzeBtn:       { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: "#2563eb", borderRadius: 10, paddingVertical: 12 },
  analyzeBtnDisabled:{ opacity: 0.7 },
  analyzeBtnText:   { color: "#fff", fontSize: 15, fontWeight: "700" },

  result:           { backgroundColor: "#fff", borderRadius: 10, padding: 14, marginTop: 14, borderWidth: 1, borderColor: "#e5e7eb" },
  recHeader:        { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
  recLabel:         { fontSize: 12, fontWeight: "700", color: "#6b7280", textTransform: "uppercase", letterSpacing: 0.6 },
  badge:            { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  badgeText:        { fontSize: 11, fontWeight: "700" },
  policyRow:        { flexDirection: "row", alignItems: "center", gap: 10, paddingBottom: 12, marginBottom: 8, borderBottomWidth: 1, borderBottomColor: "#f3f4f6" },
  policyIcon:       { fontSize: 26 },
  policyInsurer:    { fontSize: 16, fontWeight: "700", color: "#111827" },
  policyNumber:     { fontSize: 12, color: "#6b7280", marginTop: 2 },
  blockTitle:       { fontSize: 13, fontWeight: "700", color: "#111827", marginTop: 10, marginBottom: 6 },
  blockText:        { fontSize: 14, color: "#374151", lineHeight: 20 },
  warning:          { backgroundColor: "#fffbeb", borderWidth: 1, borderColor: "#fcd34d", borderRadius: 8, padding: 10, marginTop: 10 },
  warningText:      { fontSize: 13, color: "#92400e", lineHeight: 18 },
  step:             { flexDirection: "row", alignItems: "flex-start", gap: 10, marginBottom: 8 },
  stepNum:          { width: 22, height: 22, borderRadius: 11, backgroundColor: "#2563eb", color: "#fff", fontSize: 12, fontWeight: "700", textAlign: "center", lineHeight: 22, overflow: "hidden" },
  stepText:         { flex: 1, fontSize: 13, color: "#374151", lineHeight: 19 },
  useBtn:           { backgroundColor: "#1e3a8a", borderRadius: 10, paddingVertical: 12, alignItems: "center", marginTop: 14 },
  useBtnText:       { color: "#fff", fontSize: 15, fontWeight: "700" },
  disclaimer:       { fontSize: 11, color: "#9ca3af", marginTop: 10, fontStyle: "italic", textAlign: "center" },
});
