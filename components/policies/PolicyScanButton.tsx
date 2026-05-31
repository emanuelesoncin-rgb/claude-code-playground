/**
 * PolicyScanButton — escanea un PDF o foto de la póliza para rellenar el alta.
 *
 * Flujo:
 *  1. El usuario pulsa "Escanear póliza" → elige cámara / galería / PDF.
 *  2. Se envía el archivo a la Edge Function `extract-policy` (Claude).
 *  3. Al terminar, llama a onExtracted con los campos extraídos para que la
 *     pantalla padre pre-rellene el formulario. El usuario revisa y corrige.
 *
 * No sube nada a Storage: es una extracción previa al guardado. El documento se
 * puede adjuntar luego desde el detalle de la póliza (DocumentUploader).
 */

import {
  View, Text, TouchableOpacity, StyleSheet, ActivityIndicator, Alert,
  ActionSheetIOS, Platform,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as DocumentPicker from "expo-document-picker";
import { usePoliciesStore } from "@/store/policies.store";
import type { ExtractedPolicyResult } from "@/types/database";

/** Archivo escaneado, para adjuntarlo a la póliza tras crearla. */
export interface ScannedFile {
  uri:      string;
  name:     string;
  mimeType: string;
}

interface PolicyScanButtonProps {
  onExtracted: (result: ExtractedPolicyResult, file: ScannedFile) => void;
}

export function PolicyScanButton({ onExtracted }: PolicyScanButtonProps) {
  const { extractPolicyFields, extracting } = usePoliciesStore();

  const pickAndExtract = async (source: "camera" | "gallery" | "files") => {
    let picked: ScannedFile | null = null;

    if (source === "camera") {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) { Alert.alert("Permiso necesario", "Activa la cámara en ajustes."); return; }
      const r = await ImagePicker.launchCameraAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.85 });
      if (r.canceled || !r.assets[0]) return;
      const a = r.assets[0];
      picked = { uri: a.uri, name: a.fileName ?? `poliza_${Date.now()}.jpg`, mimeType: a.mimeType ?? "image/jpeg" };

    } else if (source === "gallery") {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) { Alert.alert("Permiso necesario", "Activa el acceso a fotos en ajustes."); return; }
      const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.85 });
      if (r.canceled || !r.assets[0]) return;
      const a = r.assets[0];
      picked = { uri: a.uri, name: a.fileName ?? `poliza_${Date.now()}.jpg`, mimeType: a.mimeType ?? "image/jpeg" };

    } else {
      const r = await DocumentPicker.getDocumentAsync({
        type: ["application/pdf", "image/*"],
        copyToCacheDirectory: true,
      });
      if (r.canceled || !r.assets[0]) return;
      const a = r.assets[0];
      picked = { uri: a.uri, name: a.name, mimeType: a.mimeType ?? "application/pdf" };
    }

    if (!picked) return;

    const result = await extractPolicyFields({ uri: picked.uri, mimeType: picked.mimeType });
    if (result) {
      onExtracted(result, picked);
    } else {
      Alert.alert(
        "No se pudieron extraer los datos",
        usePoliciesStore.getState().error ?? "Inténtalo de nuevo o rellena el formulario a mano.",
      );
    }
  };

  const openPicker = () => {
    if (extracting) return;
    if (Platform.OS === "ios") {
      ActionSheetIOS.showActionSheetWithOptions(
        { options: ["Cancelar", "Tomar foto", "Elegir de galería", "Subir PDF / archivo"], cancelButtonIndex: 0 },
        (i) => { if (i === 1) pickAndExtract("camera"); else if (i === 2) pickAndExtract("gallery"); else if (i === 3) pickAndExtract("files"); }
      );
    } else {
      Alert.alert("Escanear póliza", "¿De dónde quieres leer el documento?", [
        { text: "Cámara",           onPress: () => pickAndExtract("camera")  },
        { text: "Galería de fotos", onPress: () => pickAndExtract("gallery") },
        { text: "Archivos / PDF",   onPress: () => pickAndExtract("files")   },
        { text: "Cancelar", style: "cancel" },
      ]);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.copy}>
        <Text style={styles.title}>✨ Rellenar desde un documento</Text>
        <Text style={styles.subtitle}>
          Sube el PDF o una foto de tu póliza y la IA completará el formulario por ti.
        </Text>
      </View>
      <TouchableOpacity
        style={[styles.button, extracting && styles.buttonDisabled]}
        onPress={openPicker}
        disabled={extracting}
        activeOpacity={0.8}
      >
        {extracting ? (
          <>
            <ActivityIndicator size="small" color="#fff" />
            <Text style={styles.buttonText}>Leyendo documento…</Text>
          </>
        ) : (
          <>
            <Text style={styles.buttonIcon}>📄</Text>
            <Text style={styles.buttonText}>Escanear póliza</Text>
          </>
        )}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container:      { backgroundColor: "#eff6ff", borderRadius: 12, padding: 16, borderWidth: 1, borderColor: "#bfdbfe", marginBottom: 20 },
  copy:           { marginBottom: 12 },
  title:          { fontSize: 15, fontWeight: "800", color: "#1e3a8a", marginBottom: 4 },
  subtitle:       { fontSize: 13, color: "#3b5b8a", lineHeight: 19 },
  button:         { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: "#2563eb", borderRadius: 10, paddingVertical: 12 },
  buttonDisabled: { opacity: 0.7 },
  buttonIcon:     { fontSize: 16 },
  buttonText:     { color: "#fff", fontSize: 15, fontWeight: "700" },
});
