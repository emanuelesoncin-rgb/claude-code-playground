import { create } from "zustand";
import { supabase } from "@/lib/supabase";
import type { Document, DocumentType } from "@/types/database";

// La RLS de Storage solo admite estas extensiones. Derivamos la extensión del
// MIME (fiable) en vez de fiarnos del nombre del archivo (que puede venir sin
// extensión o como .HEIC desde la cámara de iOS).
const ALLOWED_EXT = ["pdf", "jpg", "jpeg", "png", "webp"] as const;
const EXT_BY_MIME: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg":      "jpg",
  "image/jpg":       "jpg",
  "image/png":       "png",
  "image/webp":      "webp",
};

interface UploadParams {
  policyId:     string | null;
  localUri:     string;
  fileName:     string;
  mimeType:     string;
  documentType: DocumentType;
}

interface DocumentsState {
  documents:  Document[];
  loading:    boolean;
  uploading:  boolean;
  error:      string | null;

  fetchDocumentsByPolicy: (policyId: string) => Promise<void>;
  uploadDocument:         (params: UploadParams) => Promise<Document | null>;
  deleteDocument:         (doc: Document) => Promise<void>;
  getSignedUrl:           (storagePath: string) => Promise<string | null>;
  clearError:             () => void;
}

export const useDocumentsStore = create<DocumentsState>((set, get) => ({
  documents: [],
  loading:   false,
  uploading: false,
  error:     null,

  fetchDocumentsByPolicy: async (policyId) => {
    set({ loading: true, error: null });
    const { data, error } = await supabase
      .from("documents")
      .select("*")
      .eq("policy_id", policyId)
      .order("uploaded_at", { ascending: false });

    if (error) set({ error: error.message });
    else set({ documents: data ?? [] });
    set({ loading: false });
  },

  uploadDocument: async ({ policyId, localUri, fileName, mimeType, documentType }) => {
    // Guard de reentrada: si ya hay una subida en curso, ignora la segunda
    // llamada. Evita documentos duplicados (dos objetos en Storage + dos filas)
    // cuando el picker/botón dispara el upload dos veces.
    if (get().uploading) return null;
    set({ uploading: true, error: null });

    // try/finally: garantiza que `uploading` SIEMPRE vuelve a false, incluso si
    // algo lanza (fetch/blob). Sin esto, el guard de reentrada deja el flag
    // pegado en true y bloquea todos los uploads posteriores.
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { set({ error: "No autenticado" }); return null; }

      // Extensión fiable desde el MIME; si no, desde el nombre del archivo.
      const ext = EXT_BY_MIME[mimeType.toLowerCase()] ?? (fileName.split(".").pop() ?? "").toLowerCase();

      // Pre-valida contra lo que admite la RLS de Storage, con un mensaje claro
      // (evita el críptico "new row violates row-level security policy").
      if (!(ALLOWED_EXT as readonly string[]).includes(ext)) {
        set({ error: `Formato no admitido (.${ext || "desconocido"}). Adjunta PDF, JPG, PNG o WEBP.` });
        return null;
      }

      // Convertir URI local a Blob para el upload
      const response = await fetch(localUri);
      const blob = await response.blob();
      const storagePath = `${user.id}/${policyId ?? "general"}/${Date.now()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from("policy-documents")
        .upload(storagePath, blob, { contentType: mimeType, upsert: false });

      if (uploadError) {
        set({ error: uploadError.message });
        return null;
      }

      const { data: doc, error: dbError } = await supabase
        .from("documents")
        .insert({
          user_id:         user.id,   // RLS: WITH CHECK (auth.uid() = user_id); columna NOT NULL
          policy_id:       policyId,
          document_type:   documentType,
          file_name:       fileName,
          storage_path:    storagePath,
          mime_type:       mimeType,
          file_size_bytes: blob.size,
        })
        .select()
        .single();

      if (dbError) {
        // Limpiar objeto huérfano si falla el insert
        await supabase.storage.from("policy-documents").remove([storagePath]);
        set({ error: dbError.message });
        return null;
      }

      set((state) => ({ documents: [doc, ...state.documents] }));
      return doc;
    } catch (err) {
      set({ error: err instanceof Error ? err.message : "Error al subir el documento" });
      return null;
    } finally {
      set({ uploading: false });
    }
  },

  deleteDocument: async (doc) => {
    set({ loading: true, error: null });

    const [{ error: storageErr }, { error: dbErr }] = await Promise.all([
      supabase.storage.from("policy-documents").remove([doc.storage_path]),
      supabase.from("documents").delete().eq("id", doc.id),
    ]);

    if (storageErr || dbErr) {
      set({ error: (storageErr ?? dbErr)!.message, loading: false });
      return;
    }

    set((state) => ({ documents: state.documents.filter((d) => d.id !== doc.id) }));
    set({ loading: false });
  },

  getSignedUrl: async (storagePath) => {
    const { data, error } = await supabase.storage
      .from("policy-documents")
      .createSignedUrl(storagePath, 60 * 60); // válida 1 hora

    if (error) { set({ error: error.message }); return null; }
    return data.signedUrl;
  },

  clearError: () => set({ error: null }),
}));
