/**
 * LanguageSelector — selector de idioma con bottom sheet.
 * Muestra idiomas disponibles con bandera, nombre y check activo.
 * Al seleccionar llama a i18n.changeLanguage y guarda en AsyncStorage.
 */

import { useState } from "react";
import {
  View, Text, TouchableOpacity, Modal, StyleSheet,
  SafeAreaView, Alert,
} from "react-native";
import { useTranslation } from "react-i18next";
import {
  SUPPORTED_LANGUAGES, LANGUAGE_LABELS, LANGUAGE_FLAGS,
  saveLanguage, type SupportedLanguage,
} from "@/lib/i18n";

export function LanguageSelector() {
  const { t, i18n } = useTranslation("profile");
  const [open, setOpen] = useState(false);
  const current = i18n.language as SupportedLanguage;

  const handleSelect = async (lang: SupportedLanguage) => {
    setOpen(false);
    if (lang === current) return;
    await saveLanguage(lang);
    // Pequeño feedback al usuario
    Alert.alert(t("language.changed", { lang: LANGUAGE_LABELS[lang] }));
  };

  return (
    <View style={styles.wrapper}>
      <Text style={styles.label}>{t("language.label")}</Text>
      <TouchableOpacity style={styles.trigger} onPress={() => setOpen(true)} activeOpacity={0.7}>
        <Text style={styles.triggerFlag}>{LANGUAGE_FLAGS[current]}</Text>
        <Text style={styles.triggerText}>{LANGUAGE_LABELS[current]}</Text>
        <Text style={styles.chevron}>▾</Text>
      </TouchableOpacity>

      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={() => setOpen(false)} />
        <SafeAreaView style={styles.sheet}>
          <View style={styles.handle} />
          <Text style={styles.sheetTitle}>{t("language.label")}</Text>
          {SUPPORTED_LANGUAGES.map((lang) => (
            <TouchableOpacity
              key={lang}
              style={[styles.option, lang === current && styles.optionActive]}
              onPress={() => handleSelect(lang)}
              activeOpacity={0.75}
            >
              <Text style={styles.optionFlag}>{LANGUAGE_FLAGS[lang]}</Text>
              <Text style={[styles.optionLabel, lang === current && styles.optionLabelActive]}>
                {LANGUAGE_LABELS[lang]}
              </Text>
              {lang === current && <Text style={styles.check}>✓</Text>}
            </TouchableOpacity>
          ))}
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper:          { marginBottom: 16 },
  label:            { fontSize: 12, fontWeight: "700", color: "#9ca3af", textTransform: "uppercase", letterSpacing: 0.8, paddingHorizontal: 20, marginBottom: 8 },
  trigger:          { flexDirection: "row", alignItems: "center", backgroundColor: "#fff", marginHorizontal: 16, borderRadius: 12, padding: 14, shadowColor: "#000", shadowOpacity: 0.04, shadowRadius: 4, elevation: 1 },
  triggerFlag:      { fontSize: 22, marginRight: 10 },
  triggerText:      { flex: 1, fontSize: 15, fontWeight: "500", color: "#111827" },
  chevron:          { color: "#9ca3af", fontSize: 12 },
  backdrop:         { flex: 1, backgroundColor: "rgba(0,0,0,0.4)" },
  sheet:            { backgroundColor: "#fff", borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingHorizontal: 16, paddingBottom: 8 },
  handle:           { width: 40, height: 4, borderRadius: 2, backgroundColor: "#d1d5db", alignSelf: "center", marginVertical: 12 },
  sheetTitle:       { fontSize: 16, fontWeight: "700", color: "#111827", marginBottom: 12, paddingHorizontal: 4 },
  option:           { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 14, paddingHorizontal: 4, borderTopWidth: 1, borderTopColor: "#f3f4f6" },
  optionActive:     { backgroundColor: "#eff6ff", borderRadius: 10, paddingHorizontal: 8, marginHorizontal: -4 },
  optionFlag:       { fontSize: 26 },
  optionLabel:      { flex: 1, fontSize: 16, color: "#374151" },
  optionLabelActive:{ color: "#2563eb", fontWeight: "700" },
  check:            { color: "#2563eb", fontWeight: "800", fontSize: 16 },
});
