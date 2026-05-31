/**
 * DocumentItem — fila de documento con icono, nombre, tamaño y acciones.
 * Permite abrir (signed URL) y eliminar con confirmación.
 */

import { useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet, Alert, Linking, ActivityIndicator } from "react-native";
import { useDocumentsStore } from "@/store/documents.store";
import type { Document, DocumentType } from "@/types/database";
import { format, parseISO } from "date-fns";
import { es } from "date-fns/locale";

const DOC_TYPE_LABELS: Record<DocumentType, string> = {
  policy_contract: "Contrato",
  receipt:         "Recibo",
  certificate:     "Certificado",
  claim_form:      "Siniestro",
  id_document:     "Identidad",
  other:           "Otro",
};

const DOC_ICONS: Record<string, string> = {
  "application/pdf": "📄",
  "image/jpeg":      "🖼️",
  "image/jpg":       "🖼️",
  "image/png":       "🖼️",
  "image/webp":      "🖼️",
};

function formatBytes(bytes: number | null): string {
  if (!bytes) return "";
  if (bytes < 1024)        return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

interface DocumentItemProps {
  doc:       Document;
  onDeleted: (id: string) => void;
}

export function DocumentItem({ doc, onDeleted }: DocumentItemProps) {
  const { getSignedUrl, deleteDocument } = useDocumentsStore();
  const [opening,  setOpening]  = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleOpen = async () => {
    setOpening(true);
    const url = await getSignedUrl(doc.storage_path);
    setOpening(false);
    if (url) await Linking.openURL(url);
    else Alert.alert("Error", "No se pudo abrir el documento.");
  };

  const handleDelete = () => {
    Alert.alert(
      "Eliminar documento",
      `¿Seguro que quieres eliminar "${doc.file_name}"? Esta acción no se puede deshacer.`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Eliminar", style: "destructive",
          onPress: async () => {
            setDeleting(true);
            await deleteDocument(doc);
            setDeleting(false);
            onDeleted(doc.id);
          },
        },
      ]
    );
  };

  const icon = DOC_ICONS[doc.mime_type ?? ""] ?? "📎";

  return (
    <View style={styles.row}>
      <Text style={styles.icon}>{icon}</Text>

      <View style={styles.info}>
        <Text style={styles.name} numberOfLines={1}>{doc.file_name}</Text>
        <Text style={styles.meta}>
          {DOC_TYPE_LABELS[doc.document_type]}
          {doc.file_size_bytes ? ` · ${formatBytes(doc.file_size_bytes)}` : ""}
          {` · ${format(parseISO(doc.uploaded_at), "d MMM yyyy", { locale: es })}`}
        </Text>
      </View>

      <View style={styles.actions}>
        <TouchableOpacity style={styles.actionBtn} onPress={handleOpen} disabled={opening || deleting}>
          {opening
            ? <ActivityIndicator size="small" color="#2563eb" />
            : <Text style={styles.openText}>Abrir</Text>
          }
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionBtn} onPress={handleDelete} disabled={opening || deleting}>
          {deleting
            ? <ActivityIndicator size="small" color="#dc2626" />
            : <Text style={styles.deleteText}>🗑</Text>
          }
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row:        { flexDirection: "row", alignItems: "center", paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "#f3f4f6" },
  icon:       { fontSize: 24, marginRight: 12 },
  info:       { flex: 1 },
  name:       { fontSize: 14, fontWeight: "500", color: "#111827" },
  meta:       { fontSize: 12, color: "#9ca3af", marginTop: 2 },
  actions:    { flexDirection: "row", gap: 4 },
  actionBtn:  { padding: 8 },
  openText:   { color: "#2563eb", fontSize: 13, fontWeight: "600" },
  deleteText: { fontSize: 16 },
});
