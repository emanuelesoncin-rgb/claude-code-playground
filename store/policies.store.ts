import { create } from "zustand";
import { supabase } from "@/lib/supabase";
import type {
  Policy, NewPolicy, UpdatePolicy, PolicyCoverages, ExtractedPolicyResult,
} from "@/types/database";

interface ExtractParams {
  uri:      string;
  mimeType: string;
}

interface PoliciesState {
  policies:        Policy[];
  selectedPolicy:  Policy | null;
  loading:         boolean;
  analyzing:       boolean;
  extracting:      boolean;
  error:           string | null;

  // Actions
  fetchPolicies:      () => Promise<void>;
  fetchPolicy:        (id: string) => Promise<void>;
  createPolicy:       (data: NewPolicy) => Promise<Policy | null>;
  updatePolicy:       (id: string, data: UpdatePolicy) => Promise<void>;
  deletePolicy:       (id: string) => Promise<void>;
  analyzePolicy:      (documentId: string) => Promise<PolicyCoverages | null>;
  extractPolicyFields:(params: ExtractParams) => Promise<ExtractedPolicyResult | null>;
  selectPolicy:       (policy: Policy | null) => void;
  clearError:         () => void;
}

// Lee un archivo local (file://, content://) y lo codifica a base64 sin el
// prefijo data:. Mismo enfoque fetch→blob que usa documents.store para subir.
async function fileToBase64(uri: string): Promise<string> {
  const blob = await (await fetch(uri)).blob();
  const dataUrl: string = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("No se pudo leer el archivo"));
    reader.onload  = () => resolve(reader.result as string);
    reader.readAsDataURL(blob);
  });
  return dataUrl.split(",")[1] ?? "";
}

export const usePoliciesStore = create<PoliciesState>((set, get) => ({
  policies:       [],
  selectedPolicy: null,
  loading:        false,
  analyzing:      false,
  extracting:     false,
  error:          null,

  fetchPolicies: async () => {
    set({ loading: true, error: null });
    const { data, error } = await supabase
      .from("policies")
      .select("*")
      .order("end_date", { ascending: true });

    if (error) set({ error: error.message });
    else set({ policies: data ?? [] });
    set({ loading: false });
  },

  fetchPolicy: async (id) => {
    set({ loading: true, error: null });
    const { data, error } = await supabase
      .from("policies")
      .select("*")
      .eq("id", id)
      .single();

    if (error) set({ error: error.message });
    else set({ selectedPolicy: data });
    set({ loading: false });
  },

  createPolicy: async (data) => {
    set({ loading: true, error: null });

    // RLS exige user_id = auth.uid() y la columna es NOT NULL sin default:
    // hay que adjuntar el id del usuario autenticado al INSERT.
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { set({ error: "No autenticado", loading: false }); return null; }

    const { data: created, error } = await supabase
      .from("policies")
      .insert({ ...data, user_id: user.id })
      .select()
      .single();

    if (error) { set({ error: error.message, loading: false }); return null; }

    set((state) => ({ policies: [...state.policies, created] }));
    set({ loading: false });
    return created;
  },

  updatePolicy: async (id, data) => {
    set({ loading: true, error: null });
    const { data: updated, error } = await supabase
      .from("policies")
      .update(data)
      .eq("id", id)
      .select()
      .single();

    if (error) { set({ error: error.message, loading: false }); return; }

    set((state) => ({
      policies: state.policies.map((p) => (p.id === id ? updated : p)),
      selectedPolicy: state.selectedPolicy?.id === id ? updated : state.selectedPolicy,
    }));
    set({ loading: false });
  },

  deletePolicy: async (id) => {
    set({ loading: true, error: null });
    const { error } = await supabase.from("policies").delete().eq("id", id);

    if (error) { set({ error: error.message, loading: false }); return; }

    set((state) => ({
      policies: state.policies.filter((p) => p.id !== id),
      selectedPolicy: state.selectedPolicy?.id === id ? null : state.selectedPolicy,
    }));
    set({ loading: false });
  },

  // Análisis IA: invoca la Edge Function analyze-policy, que extrae las coberturas
  // del documento con Claude y las guarda en policies.coverages.
  analyzePolicy: async (documentId) => {
    set({ analyzing: true, error: null });

    const { data, error } = await supabase.functions.invoke("analyze-policy", {
      body: { documentId },
    });

    if (error) { set({ error: error.message, analyzing: false }); return null; }

    const { policyId, coverages } = (data ?? {}) as {
      policyId?: string;
      coverages?: PolicyCoverages;
    };

    if (!policyId || !coverages) {
      set({ error: "Respuesta de análisis inválida", analyzing: false });
      return null;
    }

    set((state) => ({
      policies: state.policies.map((p) => (p.id === policyId ? { ...p, coverages } : p)),
      selectedPolicy:
        state.selectedPolicy?.id === policyId
          ? { ...state.selectedPolicy, coverages }
          : state.selectedPolicy,
      analyzing: false,
    }));

    return coverages;
  },

  // Extracción al alta: invoca la Edge Function extract-policy, que lee el PDF/foto
  // con Claude y devuelve los campos para pre-rellenar el formulario. No persiste nada.
  extractPolicyFields: async ({ uri, mimeType }) => {
    set({ extracting: true, error: null });

    let fileBase64: string;
    try {
      fileBase64 = await fileToBase64(uri);
    } catch (err) {
      const m = err instanceof Error ? err.message : "No se pudo leer el archivo";
      set({ error: m, extracting: false });
      return null;
    }

    const { data, error } = await supabase.functions.invoke("extract-policy", {
      body: { fileBase64, mimeType },
    });

    if (error) { set({ error: error.message, extracting: false }); return null; }

    const result = (data ?? {}) as Partial<ExtractedPolicyResult>;
    if (!result.fields) {
      set({ error: "Respuesta de extracción inválida", extracting: false });
      return null;
    }

    set({ extracting: false });
    return result as ExtractedPolicyResult;
  },

  selectPolicy: (policy) => set({ selectedPolicy: policy }),
  clearError:   () => set({ error: null }),
}));
