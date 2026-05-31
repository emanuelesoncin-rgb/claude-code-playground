/**
 * DocumentUploader — selección y subida de documentos con barra de progreso.
 *
 * Flujo:
 *  1. El usuario pulsa el botón → ActionSheet con opciones (cámara / galería / PDF)
 *  2. Se muestra la barra de progreso mientras sube
 *  3. Al terminar llama a onUploaded con el documento creado
 *
 * Nota: expo-file-system no tiene progreso real de upload hacia Supabase Storage.
 * Simulamos progreso parcial hasta 90% y completamos al terminar.
 */

import { useState, useRef } from "react";
import {
  View, Text, TouchableOpacity, StyleSheet, Alert,
  Animated, ActionSheetIOS, Platform,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as DocumentPicker from "expo-document-picker";
import { useDocumentsStore } from "@/store/documents.store";
import type { Document, DocumentType } from "@/types/database";

const DOCUMENT_TYPES: { label: string; value: DocumentType }[] = [
  { label: "Póliza / Contrato",   value: "policy_contract" },
  { label: "Recibo / Factura",    value: "receipt" },
  { label: "Certificado",         value: "certificate" },
  { label: "Formulario siniestro",value: "claim_form" },
  { label: "Documento de identidad", value: "id_document" },
  { label: "Otro",                value: "other" },
];

interface DocumentUploaderProps {
  policyId:    string;
  onUploaded:  (doc: Document) => void;
}

export function DocumentUploader({ policyId, onUploaded }: DocumentUploaderProps) {
  const { uploadDocument } = useDocumentsStore();
  const [uploading,    setUploading]    = useState(false);
  const [docType,      setDocType]      = useState<DocumentType>("policy_contract");
  const [showTypePicker, setShowTypePicker] = useState(false);
  const progress = useRef(new Animated.Value(0)).current;
  // Guard síncrono: bloquea reentradas desde el momento del tap, antes de que el
  // picker resuelva (el estado `uploading` se activa demasiado tarde para eso).
  const busyRef = useRef(false);

  // ── Progreso simulado ─────────────────────────────────────────────────────
  const startFakeProgress = () => {
    progress.setValue(0);
    Animated.timing(progress, {
      toValue: 0.85,
      duration: 2500,
      useNativeDriver: false,
    }).start();
  };

  const completeProgress = () => {
    Animated.timing(progress, {
      toValue: 1,
      duration: 300,
      useNativeDriver: false,
    }).start();
  };

  // ── Picker ────────────────────────────────────────────────────────────────
  const pickAndUpload = async (source: "camera" | "gallery" | "files") => {
    if (busyRef.current) return;   // ya hay un flujo de adjuntar en curso
    busyRef.current = true;
    try {
      await doPickAndUpload(source);
    } finally {
      busyRef.current = false;
    }
  };

  const doPickAndUpload = async (source: "camera" | "gallery" | "files") => {
    let result: { uri: string; name: string; mimeType: string } | null = null;

    if (source === "camera") {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) { Alert.alert("Permiso necesario", "Activa la cámara en ajustes."); return; }
      const picked = await ImagePicker.launchCameraAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.85 });
      if (picked.canceled || !picked.assets[0]) return;
      const asset = picked.assets[0];
      result = { uri: asset.uri, name: asset.fileName ?? `foto_${Date.now()}.jpg`, mimeType: asset.mimeType ?? "image/jpeg" };

    } else if (source === "gallery") {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) { Alert.alert("Permiso necesario", "Activa el acceso a fotos en ajustes."); return; }
      const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.85 });
      if (picked.canceled || !picked.assets[0]) return;
      const asset = picked.assets[0];
      result = { uri: asset.uri, name: asset.fileName ?? `imagen_${Date.now()}.jpg`, mimeType: asset.mimeType ?? "image/jpeg" };

    } else {
      const picked = await DocumentPicker.getDocumentAsync({
        type: ["application/pdf", "image/*"],
        copyToCacheDirectory: true,
      });
      if (picked.canceled || !picked.assets[0]) return;
      const asset = picked.assets[0];
      result = { uri: asset.uri, name: asset.name, mimeType: asset.mimeType ?? "application/pdf" };
    }

    if (!result) return;

    setUploading(true);
    startFakeProgress();

    const doc = await uploadDocument({
      policyId,
      localUri:     result.uri,
      fileName:     result.name,
      mimeType:     result.mimeType,
      documentType: docType,
    });

    completeProgress();
    // Pequeña pausa para que el usuario vea la barra completa
    await new Promise((r) => setTimeout(r, 400));

    setUploading(false);
    progress.setValue(0);

    if (doc) onUploaded(doc);
    else Alert.alert(
      "Error al subir",
      useDocumentsStore.getState().error ?? "No se pudo subir el documento. Inténtalo de nuevo.",
    );
  };

  const openPicker = () => {
    if (Platform.OS === "ios") {
      ActionSheetIOS.showActionSheetWithOptions(
        { options: ["Cancelar", "Tomar foto", "Elegir de galería", "Subir PDF / archivo"], cancelButtonIndex: 0 },
        (i) => { if (i === 1) pickAndUpload("camera"); else if (i === 2) pickAndUpload("gallery"); else if (i === 3) pickAndUpload("files"); }
      );
    } else {
      Alert.alert("Adjuntar documento", "¿De dónde quieres subir el archivo?", [
        { text: "Cámara",           onPress: () => pickAndUpload("camera")  },
        { text: "Galería de fotos", onPress: () => pickAndUpload("gallery") },
        { text: "Archivos / PDF",   onPress: () => pickAndUpload("files")   },
        { text: "Cancelar", style: "cancel" },
      ]);
    }
  };

  const progressWidth = progress.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] });

  return (
    <View style={styles.container}>
      {/* Selector de tipo de documento */}
      <Text style={styles.sectionLabel}>Tipo de documento</Text>
      <View style={styles.typeGrid}>
        {DOCUMENT_TYPES.map((dt) => (
          <TouchableOpacity
            key={dt.value}
            style={[styles.typeChip, docType === dt.value && styles.typeChipSelected]}
            onPress={() => setDocType(dt.value)}
          >
            <Text style={[styles.typeChipText, docType === dt.value && styles.typeChipTextSelected]}>
              {dt.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Barra de progreso */}
      {uploading && (
        <View style={styles.progressContainer}>
          <View style={styles.progressTrack}>
            <Animated.View style={[styles.progressFill, { width: progressWidth }]} />
          </View>
          <Text style={styles.progressLabel}>Subiendo documento…</Text>
        </View>
      )}

      {/* Botón */}
      <TouchableOpacity
        style={[styles.uploadButton, uploading && styles.uploadButtonDisabled]}
        onPress={openPicker}
        disabled={uploading}
        activeOpacity={0.8}
      >
        <Text style={styles.uploadIcon}>📎</Text>
        <Text style={styles.uploadText}>{uploading ? "Subiendo…" : "Adjuntar documento"}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container:             { backgroundColor: "#f9fafb", borderRadius: 12, padding: 16, borderWidth: 1, borderColor: "#e5e7eb", borderStyle: "dashed" },
  sectionLabel:          { fontSize: 12, fontWeight: "700", color: "#6b7280", textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 10 },
  typeGrid:              { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 16 },
  typeChip:              { borderWidth: 1.5, borderColor: "#d1d5db", borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: "#fff" },
  typeChipSelected:      { borderColor: "#2563eb", backgroundColor: "#eff6ff" },
  typeChipText:          { fontSize: 12, color: "#6b7280" },
  typeChipTextSelected:  { color: "#2563eb", fontWeight: "600" },
  progressContainer:     { marginBottom: 12 },
  progressTrack:         { height: 6, backgroundColor: "#e5e7eb", borderRadius: 3, overflow: "hidden", marginBottom: 6 },
  progressFill:          { height: "100%", backgroundColor: "#2563eb", borderRadius: 3 },
  progressLabel:         { fontSize: 12, color: "#6b7280", textAlign: "center" },
  uploadButton:          { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: "#2563eb", borderRadius: 10, paddingVertical: 13 },
  uploadButtonDisabled:  { opacity: 0.6 },
  uploadIcon:            { fontSize: 18 },
  uploadText:            { color: "#fff", fontSize: 15, fontWeight: "600" },
});
