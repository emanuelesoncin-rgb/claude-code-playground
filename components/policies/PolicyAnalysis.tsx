/**
 * PolicyAnalysis — análisis inteligente de la póliza con Claude.
 *
 * - Si la póliza aún no se ha analizado: muestra un CTA que envía el documento
 *   de la póliza (PDF o imagen) a la Edge Function `analyze-policy`.
 * - Si ya existe `policy.coverages`: muestra el resumen estructurado
 *   (coberturas, exclusiones, límites/franquicias y fecha de vencimiento)
 *   con opción de reanalizar.
 */

import { useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator, Alert } from "react-native";
import { useTranslation } from "react-i18next";
import { usePoliciesStore } from "@/store/policies.store";
import { format, parseISO } from "date-fns";
import { es } from "date-fns/locale";
import type { Document, Policy } from "@/types/database";

const ANALYZABLE_MIME = ["application/pdf", "image/jpeg", "image/png", "image/webp"];

interface PolicyAnalysisProps {
  policy:    Policy;
  documents: Document[];
}

/** Elige el mejor documento para analizar: contrato → primer PDF → primera imagen. */
function pickDocument(documents: Document[]): Document | null {
  const analyzable = documents.filter((d) => ANALYZABLE_MIME.includes((d.mime_type ?? "").toLowerCase()));
  return (
    analyzable.find((d) => d.document_type === "policy_contract") ??
    analyzable.find((d) => (d.mime_type ?? "").toLowerCase() === "application/pdf") ??
    analyzable[0] ??
    null
  );
}

export function PolicyAnalysis({ policy, documents }: PolicyAnalysisProps) {
  const { t } = useTranslation("policies");
  const { analyzePolicy } = usePoliciesStore();
  const [analyzing, setAnalyzing] = useState(false);

  const analysis = policy.coverages;
  const candidate = pickDocument(documents);

  const handleAnalyze = async () => {
    if (!candidate) {
      Alert.alert(t("analysis.no_document_title"), t("analysis.no_document_body"));
      return;
    }

    setAnalyzing(true);
    const result = await analyzePolicy(candidate.id);
    setAnalyzing(false);

    if (!result) {
      Alert.alert(
        t("analysis.error_title"),
        usePoliciesStore.getState().error ?? t("analysis.error_body"),
      );
    }
  };

  // ── Estado inicial: aún sin analizar ────────────────────────────────────────
  if (!analysis) {
    return (
      <View style={styles.cta}>
        <Text style={styles.ctaIcon}>✨</Text>
        <Text style={styles.ctaTitle}>{t("analysis.cta_title")}</Text>
        <Text style={styles.ctaBody}>{t("analysis.cta_body")}</Text>
        <TouchableOpacity
          style={[styles.analyzeBtn, analyzing && styles.analyzeBtnDisabled]}
          onPress={handleAnalyze}
          disabled={analyzing}
          activeOpacity={0.8}
        >
          {analyzing ? (
            <>
              <ActivityIndicator size="small" color="#fff" />
              <Text style={styles.analyzeBtnText}>{t("analysis.analyzing")}</Text>
            </>
          ) : (
            <Text style={styles.analyzeBtnText}>{t("analysis.analyze_btn")}</Text>
          )}
        </TouchableOpacity>
        {!candidate && <Text style={styles.hint}>{t("analysis.no_document_hint")}</Text>}
      </View>
    );
  }

  // ── Resultado del análisis ──────────────────────────────────────────────────
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.cardLabel}>{t("analysis.card_label")}</Text>
        <TouchableOpacity onPress={handleAnalyze} disabled={analyzing}>
          {analyzing ? (
            <ActivityIndicator size="small" color="#2563eb" />
          ) : (
            <Text style={styles.reanalyze}>{t("analysis.reanalyze")}</Text>
          )}
        </TouchableOpacity>
      </View>

      {!!analysis.resumen && <Text style={styles.summary}>{analysis.resumen}</Text>}

      {analysis.fecha_vencimiento && (
        <View style={styles.block}>
          <Text style={styles.blockTitle}>{t("analysis.due_date")}</Text>
          <Text style={styles.blockText}>{formatDate(analysis.fecha_vencimiento)}</Text>
        </View>
      )}

      {analysis.coberturas.length > 0 && (
        <View style={styles.block}>
          <Text style={styles.blockTitle}>
            {t("analysis.coverages", { count: analysis.coberturas.length })}
          </Text>
          {analysis.coberturas.map((c, i) => (
            <View key={i} style={styles.bullet}>
              <Text style={styles.bulletDotGreen}>✓</Text>
              <Text style={styles.bulletText}>
                <Text style={styles.bulletStrong}>{c.nombre}</Text>
                {c.detalle ? ` — ${c.detalle}` : ""}
              </Text>
            </View>
          ))}
        </View>
      )}

      {analysis.exclusiones.length > 0 && (
        <View style={styles.block}>
          <Text style={styles.blockTitle}>
            {t("analysis.exclusions", { count: analysis.exclusiones.length })}
          </Text>
          {analysis.exclusiones.map((e, i) => (
            <View key={i} style={styles.bullet}>
              <Text style={styles.bulletDotRed}>✕</Text>
              <Text style={styles.bulletText}>{e}</Text>
            </View>
          ))}
        </View>
      )}

      {analysis.limites_franquicias.length > 0 && (
        <View style={styles.block}>
          <Text style={styles.blockTitle}>{t("analysis.limits")}</Text>
          {analysis.limites_franquicias.map((l, i) => (
            <View key={i} style={styles.limitRow}>
              <Text style={styles.limitConcept}>{l.concepto}</Text>
              <Text style={styles.limitValue}>{l.valor}</Text>
            </View>
          ))}
        </View>
      )}

      <Text style={styles.footer}>
        {t("analysis.analyzed_on", { date: formatDate(analysis.analizado_en), model: analysis.modelo })}
      </Text>
      <Text style={styles.disclaimer}>{t("analysis.disclaimer")}</Text>
    </View>
  );
}

function formatDate(iso: string): string {
  try {
    return format(parseISO(iso), "d 'de' MMMM yyyy", { locale: es });
  } catch {
    return iso;
  }
}

const styles = StyleSheet.create({
  // CTA (sin analizar)
  cta:              { backgroundColor: "#eff6ff", borderRadius: 12, marginHorizontal: 16, marginTop: 12, padding: 18, borderWidth: 1, borderColor: "#bfdbfe", alignItems: "center" },
  ctaIcon:          { fontSize: 30, marginBottom: 6 },
  ctaTitle:         { fontSize: 16, fontWeight: "800", color: "#1e3a8a", marginBottom: 4 },
  ctaBody:          { fontSize: 13, color: "#3b5b8a", textAlign: "center", lineHeight: 19, marginBottom: 14 },
  analyzeBtn:       { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: "#2563eb", borderRadius: 10, paddingVertical: 12, paddingHorizontal: 20, alignSelf: "stretch" },
  analyzeBtnDisabled:{ opacity: 0.7 },
  analyzeBtnText:   { color: "#fff", fontSize: 15, fontWeight: "700" },
  hint:             { fontSize: 12, color: "#6b7280", marginTop: 10, textAlign: "center" },

  // Tarjeta de resultado
  card:             { backgroundColor: "#fff", borderRadius: 12, marginHorizontal: 16, marginTop: 12, padding: 16, shadowColor: "#000", shadowOpacity: 0.04, shadowRadius: 4, elevation: 1 },
  header:           { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
  cardLabel:        { fontSize: 12, fontWeight: "700", color: "#6b7280", textTransform: "uppercase", letterSpacing: 0.6 },
  reanalyze:        { fontSize: 13, color: "#2563eb", fontWeight: "600" },
  summary:          { fontSize: 14, color: "#374151", lineHeight: 20, marginBottom: 12 },
  block:            { marginTop: 8, paddingTop: 12, borderTopWidth: 1, borderTopColor: "#f3f4f6" },
  blockTitle:       { fontSize: 13, fontWeight: "700", color: "#111827", marginBottom: 8 },
  blockText:        { fontSize: 14, color: "#374151" },
  bullet:           { flexDirection: "row", alignItems: "flex-start", gap: 8, marginBottom: 6 },
  bulletDotGreen:   { fontSize: 13, color: "#16a34a", fontWeight: "800", marginTop: 1 },
  bulletDotRed:     { fontSize: 13, color: "#dc2626", fontWeight: "800", marginTop: 1 },
  bulletText:       { flex: 1, fontSize: 13, color: "#374151", lineHeight: 19 },
  bulletStrong:     { fontWeight: "600", color: "#111827" },
  limitRow:         { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 6, gap: 12 },
  limitConcept:     { flex: 1, fontSize: 13, color: "#374151" },
  limitValue:       { fontSize: 13, fontWeight: "600", color: "#111827" },
  footer:           { fontSize: 11, color: "#9ca3af", marginTop: 14 },
  disclaimer:       { fontSize: 11, color: "#9ca3af", marginTop: 4, fontStyle: "italic" },
});
