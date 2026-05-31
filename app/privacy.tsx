/**
 * Pantalla: Privacidad y datos (RGPD)
 *
 * Centraliza los derechos del usuario sobre sus datos:
 *  - Consentimiento (fecha)
 *  - Política de privacidad y términos
 *  - Portabilidad: exportar mis datos (JSON)
 *  - Derecho al olvido: eliminar mi cuenta
 */

import { useState } from "react";
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity, Alert, Linking, ActivityIndicator,
} from "react-native";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { useAuthStore } from "@/store/auth.store";
import { exportAndShareUserData } from "@/lib/gdpr";
import { format, parseISO } from "date-fns";
import { es, enUS, it } from "date-fns/locale";

const DATE_LOCALES: Record<string, Locale> = { es, en: enUS, it };
type Locale = typeof es;

export default function PrivacyScreen() {
  const router = useRouter();
  const { t, i18n } = useTranslation("profile");
  const dateLocale = DATE_LOCALES[i18n.language] ?? es;

  const { profile, deleteAccount } = useAuthStore();
  const [exporting, setExporting] = useState(false);
  const [deleting,  setDeleting]  = useState(false);

  const consentDate = profile?.gdpr_consent_at
    ? format(parseISO(profile.gdpr_consent_at), "d MMM yyyy", { locale: dateLocale })
    : null;

  const handleExport = async () => {
    setExporting(true);
    try {
      const shared = await exportAndShareUserData();
      if (!shared) Alert.alert(t("privacy_screen.export_error"), t("privacy_screen.export_unavailable"));
    } catch (e) {
      Alert.alert(t("privacy_screen.export_error"), e instanceof Error ? e.message : String(e));
    } finally {
      setExporting(false);
    }
  };

  const handleDelete = () => {
    Alert.alert(t("privacy.delete_title"), t("privacy.delete_body"), [
      { text: t("edit.cancel"), style: "cancel" },
      {
        text: t("privacy.delete_confirm"),
        style: "destructive",
        onPress: async () => {
          setDeleting(true);
          const ok = await deleteAccount();
          setDeleting(false);
          if (ok) {
            Alert.alert(t("privacy_screen.deleted_title"), t("privacy_screen.deleted_body"));
            router.replace("/(auth)/sign-in");
          } else {
            Alert.alert(
              t("privacy_screen.delete_error"),
              useAuthStore.getState().error ?? t("privacy_screen.delete_error_body"),
            );
          }
        },
      },
    ]);
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={{ paddingBottom: 48 }} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={styles.back}>← {t("edit.cancel")}</Text>
        </TouchableOpacity>
        <Text style={styles.title}>{t("privacy_screen.title")}</Text>
      </View>

      {/* Consentimiento */}
      {consentDate && (
        <View style={styles.consentCard}>
          <Text style={styles.consentText}>{t("privacy_screen.consent_on", { date: consentDate })}</Text>
        </View>
      )}

      {/* Documentos legales */}
      <Text style={styles.sectionHeader}>{t("privacy_screen.legal_section")}</Text>
      <View style={styles.card}>
        <TouchableOpacity style={[styles.linkRow, styles.rowBorder]} onPress={() => Linking.openURL("https://segurosmart.app/privacy")}>
          <Text style={styles.linkRowText}>{t("privacy.policy_link")}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.linkRow} onPress={() => Linking.openURL("https://segurosmart.app/terms")}>
          <Text style={styles.linkRowText}>{t("privacy.terms_link")}</Text>
        </TouchableOpacity>
      </View>

      {/* Mis datos */}
      <Text style={styles.sectionHeader}>{t("privacy_screen.data_section")}</Text>
      <View style={styles.card}>
        <Text style={styles.cardBody}>{t("privacy_screen.export_desc")}</Text>
        <TouchableOpacity style={styles.exportBtn} onPress={handleExport} disabled={exporting} activeOpacity={0.8}>
          {exporting ? (
            <ActivityIndicator size="small" color="#2563eb" />
          ) : (
            <Text style={styles.exportBtnText}>{t("privacy_screen.export_btn")}</Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Eliminar cuenta */}
      <Text style={styles.sectionHeader}>{t("privacy_screen.danger_section")}</Text>
      <View style={styles.card}>
        <Text style={styles.cardBody}>{t("privacy_screen.delete_desc")}</Text>
        <TouchableOpacity style={styles.deleteBtn} onPress={handleDelete} disabled={deleting} activeOpacity={0.8}>
          {deleting ? (
            <ActivityIndicator size="small" color="#dc2626" />
          ) : (
            <Text style={styles.deleteBtnText}>{t("privacy_screen.delete_btn")}</Text>
          )}
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen:        { flex: 1, backgroundColor: "#f9fafb" },
  header:        { backgroundColor: "#fff", paddingHorizontal: 20, paddingTop: 56, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: "#f3f4f6" },
  back:          { color: "#2563eb", fontSize: 15, marginBottom: 12 },
  title:         { fontSize: 22, fontWeight: "800", color: "#111827" },
  consentCard:   { backgroundColor: "#eff6ff", borderRadius: 12, marginHorizontal: 16, marginTop: 16, padding: 14, borderWidth: 1, borderColor: "#bfdbfe" },
  consentText:   { fontSize: 13, color: "#1e3a8a" },
  sectionHeader: { fontSize: 12, fontWeight: "700", color: "#9ca3af", textTransform: "uppercase", letterSpacing: 0.8, paddingHorizontal: 20, marginTop: 24, marginBottom: 8 },
  card:          { backgroundColor: "#fff", borderRadius: 12, marginHorizontal: 16, overflow: "hidden", padding: 4, shadowColor: "#000", shadowOpacity: 0.04, shadowRadius: 4, elevation: 1 },
  cardBody:      { fontSize: 13, color: "#6b7280", lineHeight: 19, padding: 12 },
  linkRow:       { paddingHorizontal: 12, paddingVertical: 14 },
  rowBorder:     { borderBottomWidth: 1, borderBottomColor: "#f3f4f6" },
  linkRowText:   { fontSize: 14, color: "#374151", fontWeight: "500" },
  exportBtn:     { margin: 8, marginTop: 0, backgroundColor: "#eff6ff", borderRadius: 10, paddingVertical: 13, alignItems: "center", borderWidth: 1, borderColor: "#bfdbfe" },
  exportBtnText: { color: "#2563eb", fontSize: 15, fontWeight: "700" },
  deleteBtn:     { margin: 8, marginTop: 0, backgroundColor: "#fef2f2", borderRadius: 10, paddingVertical: 13, alignItems: "center", borderWidth: 1, borderColor: "#fca5a5" },
  deleteBtnText: { color: "#dc2626", fontSize: 15, fontWeight: "700" },
});
