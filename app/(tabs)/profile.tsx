/**
 * Perfil — versión i18n completa.
 */

import { useState } from "react";
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity,
  Alert, TextInput, Switch,
} from "react-native";
import { useTranslation } from "react-i18next";
import { useRouter }          from "expo-router";
import { useAuthStore }       from "@/store/auth.store";
import { AuthButton }         from "@/components/auth/AuthButton";
import { LanguageSelector }   from "@/components/profile/LanguageSelector";
import { format, parseISO }   from "date-fns";
import { es, enUS, it }       from "date-fns/locale";
import { useTranslation as useT } from "react-i18next";

// Mapa idioma → locale de date-fns
const DATE_LOCALES: Record<string, any> = { es, en: enUS, it };

export default function ProfileScreen() {
  const { t, i18n }  = useTranslation("profile");
  const router        = useRouter();
  const dateLocale    = DATE_LOCALES[i18n.language] ?? es;

  const { profile, authUser, signOut, updateProfile, loading } = useAuthStore();
  const [editMode,   setEditMode]   = useState(false);
  const [fullName,   setFullName]   = useState(profile?.full_name ?? "");
  const [phone,      setPhone]      = useState(profile?.phone ?? "");
  const [notifPush,  setNotifPush]  = useState(true);
  const [notifEmail, setNotifEmail] = useState(true);

  const handleSave = async () => {
    await updateProfile({ full_name: fullName.trim(), phone: phone.trim() || null });
    setEditMode(false);
  };

  const handleSignOut = () => {
    Alert.alert(t("sign_out.title"), t("sign_out.body"), [
      { text: t("common:actions.cancel", { ns: "common" }), style: "cancel" },
      { text: t("sign_out.confirm"), style: "destructive", onPress: signOut },
    ]);
  };

  const initials = profile?.full_name
    ?.split(" ").slice(0, 2).map((n) => n[0]).join("").toUpperCase() ?? "?";

  const gdprDate = profile?.gdpr_consent_at
    ? format(parseISO(profile.gdpr_consent_at), "MMM yyyy", { locale: dateLocale })
    : null;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      {/* Avatar */}
      <View style={styles.avatarSection}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initials}</Text>
        </View>
        <Text style={styles.name}>{profile?.full_name ?? "—"}</Text>
        <Text style={styles.email}>{profile?.email ?? authUser?.email ?? "—"}</Text>
        {gdprDate && (
          <Text style={styles.gdprBadge}>{t("avatar.gdpr_badge", { date: gdprDate })}</Text>
        )}
      </View>

      {/* Datos personales */}
      <SectionHeader label={t("sections.personal")} />
      <View style={styles.card}>
        {editMode ? (
          <View style={styles.editForm}>
            <Text style={styles.inputLabel}>{t("edit.name_label")}</Text>
            <TextInput style={styles.input} value={fullName} onChangeText={setFullName} autoCapitalize="words" />
            <Text style={styles.inputLabel}>{t("edit.phone_label")}</Text>
            <TextInput style={styles.input} value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder={t("edit.phone_placeholder")} placeholderTextColor="#9ca3af" />
            <View style={styles.editActions}>
              <TouchableOpacity style={styles.cancelEditBtn} onPress={() => { setEditMode(false); setFullName(profile?.full_name ?? ""); setPhone(profile?.phone ?? ""); }}>
                <Text style={styles.cancelEditText}>{t("edit.cancel")}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveEditBtn} onPress={handleSave} disabled={loading}>
                <Text style={styles.saveEditText}>{loading ? t("edit.saving") : t("edit.save")}</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <>
            <Row label={t("fields.name")}  value={profile?.full_name ?? "—"} />
            <Row label={t("fields.email")} value={profile?.email ?? "—"} />
            <Row label={t("fields.phone")} value={profile?.phone ?? t("fields.phone_missing")} last />
            <TouchableOpacity style={styles.editBtn} onPress={() => setEditMode(true)}>
              <Text style={styles.editBtnText}>{t("edit.edit_btn")}</Text>
            </TouchableOpacity>
          </>
        )}
      </View>

      {/* Idioma */}
      <SectionHeader label={t("sections.language")} />
      <LanguageSelector />

      {/* Notificaciones */}
      <SectionHeader label={t("sections.notifications")} />
      <View style={styles.card}>
        <SwitchRow label={t("notifications.push")} sublabel={t("notifications.push_sub")} value={notifPush} onValueChange={setNotifPush} />
        <SwitchRow label={t("notifications.email")} sublabel={t("notifications.email_sub")} value={notifEmail} onValueChange={setNotifEmail} last />
      </View>

      {/* Privacidad */}
      <SectionHeader label={t("sections.privacy")} />
      <View style={styles.card}>
        <TouchableOpacity style={[styles.linkRow, styles.linkRowLast]} onPress={() => router.push("/privacy")}>
          <Text style={styles.linkRowText}>{t("privacy.manage_link")}</Text>
        </TouchableOpacity>
      </View>

      {/* Cerrar sesión */}
      <View style={styles.signOutSection}>
        <AuthButton label={t("sign_out.button")} onPress={handleSignOut} variant="secondary" />
        <Text style={styles.version}>{t("version", { version: "1.0.0" })}</Text>
      </View>
    </ScrollView>
  );
}

function SectionHeader({ label }: { label: string }) {
  return <Text style={styles.sectionHeader}>{label}</Text>;
}

function Row({ label, value, last }: { label: string; value: string; last?: boolean }) {
  return (
    <View style={[styles.row, !last && styles.rowBorder]}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue} numberOfLines={1}>{value}</Text>
    </View>
  );
}

function SwitchRow({ label, sublabel, value, onValueChange, last }: {
  label: string; sublabel: string; value: boolean; onValueChange: (v: boolean) => void; last?: boolean;
}) {
  return (
    <View style={[styles.switchRow, !last && styles.rowBorder]}>
      <View style={{ flex: 1 }}>
        <Text style={styles.switchLabel}>{label}</Text>
        <Text style={styles.switchSublabel}>{sublabel}</Text>
      </View>
      <Switch value={value} onValueChange={onValueChange} trackColor={{ false: "#e5e7eb", true: "#93c5fd" }} thumbColor={value ? "#2563eb" : "#9ca3af"} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen:          { flex: 1, backgroundColor: "#f9fafb" },
  content:         { paddingBottom: 48 },
  avatarSection:   { alignItems: "center", paddingTop: 56, paddingBottom: 24, backgroundColor: "#fff", borderBottomWidth: 1, borderBottomColor: "#f3f4f6" },
  avatar:          { width: 72, height: 72, borderRadius: 36, backgroundColor: "#2563eb", alignItems: "center", justifyContent: "center", marginBottom: 12 },
  avatarText:      { color: "#fff", fontSize: 26, fontWeight: "800" },
  name:            { fontSize: 20, fontWeight: "700", color: "#111827" },
  email:           { fontSize: 14, color: "#6b7280", marginTop: 2 },
  gdprBadge:       { marginTop: 8, fontSize: 12, color: "#2563eb", backgroundColor: "#eff6ff", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  sectionHeader:   { fontSize: 12, fontWeight: "700", color: "#9ca3af", textTransform: "uppercase", letterSpacing: 0.8, paddingHorizontal: 20, marginTop: 24, marginBottom: 8 },
  card:            { backgroundColor: "#fff", borderRadius: 12, marginHorizontal: 16, overflow: "hidden", shadowColor: "#000", shadowOpacity: 0.04, shadowRadius: 4, elevation: 1 },
  row:             { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 16, paddingVertical: 13 },
  rowBorder:       { borderBottomWidth: 1, borderBottomColor: "#f3f4f6" },
  rowLabel:        { fontSize: 14, color: "#6b7280" },
  rowValue:        { fontSize: 14, fontWeight: "500", color: "#111827", maxWidth: "55%", textAlign: "right" },
  editBtn:         { padding: 14, alignItems: "center" },
  editBtnText:     { color: "#2563eb", fontWeight: "600", fontSize: 14 },
  editForm:        { padding: 14 },
  inputLabel:      { fontSize: 12, fontWeight: "600", color: "#374151", marginBottom: 4, marginTop: 8 },
  input:           { borderWidth: 1.5, borderColor: "#d1d5db", borderRadius: 8, padding: 12, fontSize: 15, color: "#111827" },
  editActions:     { flexDirection: "row", justifyContent: "flex-end", gap: 8, marginTop: 14 },
  cancelEditBtn:   { paddingHorizontal: 14, paddingVertical: 8 },
  cancelEditText:  { color: "#6b7280", fontWeight: "600" },
  saveEditBtn:     { backgroundColor: "#2563eb", borderRadius: 8, paddingHorizontal: 16, paddingVertical: 8 },
  saveEditText:    { color: "#fff", fontWeight: "700" },
  switchRow:       { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 13 },
  switchLabel:     { fontSize: 14, fontWeight: "500", color: "#111827" },
  switchSublabel:  { fontSize: 12, color: "#9ca3af", marginTop: 1 },
  linkRow:         { paddingHorizontal: 16, paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: "#f3f4f6" },
  linkRowLast:     { borderBottomWidth: 0 },
  linkRowText:     { fontSize: 14, color: "#374151", fontWeight: "500" },
  signOutSection:  { marginHorizontal: 16, marginTop: 24, gap: 12 },
  version:         { textAlign: "center", fontSize: 12, color: "#d1d5db" },
});
