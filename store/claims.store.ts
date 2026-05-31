/**
 * Claims Store — Zustand
 * CRUD completo + cambio de estado con transiciones validadas.
 */

import { create } from "zustand";
import { supabase } from "@/lib/supabase";
import type { Claim, NewClaim, UpdateClaim, ClaimRouteResult } from "@/types/database";
import { CLAIM_STATUS_TRANSITIONS } from "@/constants/claims";

interface ClaimsState {
  claims:        Claim[];
  selectedClaim: Claim | null;
  loading:       boolean;
  routing:       boolean;
  error:         string | null;

  fetchClaimsByPolicy: (policyId: string) => Promise<void>;
  fetchAllClaims:      () => Promise<void>;
  fetchClaim:          (id: string) => Promise<void>;
  createClaim:         (data: NewClaim) => Promise<Claim | null>;
  updateClaim:         (id: string, data: UpdateClaim) => Promise<void>;
  advanceStatus:       (id: string, nextStatus: Claim["status"]) => Promise<void>;
  deleteClaim:         (id: string) => Promise<void>;
  routeClaim:          (description: string) => Promise<ClaimRouteResult | null>;
  selectClaim:         (claim: Claim | null) => void;
  clearError:          () => void;
}

export const useClaimsStore = create<ClaimsState>((set, get) => ({
  claims:        [],
  selectedClaim: null,
  loading:       false,
  routing:       false,
  error:         null,

  fetchClaimsByPolicy: async (policyId) => {
    set({ loading: true, error: null });
    const { data, error } = await supabase
      .from("claims")
      .select("*")
      .eq("policy_id", policyId)
      .order("created_at", { ascending: false });

    if (error) set({ error: error.message });
    else set({ claims: data ?? [] });
    set({ loading: false });
  },

  fetchAllClaims: async () => {
    set({ loading: true, error: null });
    const { data, error } = await supabase
      .from("claims")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) set({ error: error.message });
    else set({ claims: data ?? [] });
    set({ loading: false });
  },

  fetchClaim: async (id) => {
    set({ loading: true, error: null });
    const { data, error } = await supabase
      .from("claims")
      .select("*")
      .eq("id", id)
      .single();

    if (error) set({ error: error.message });
    else set({ selectedClaim: data });
    set({ loading: false });
  },

  createClaim: async (data) => {
    set({ loading: true, error: null });

    // RLS exige user_id = auth.uid() y la columna es NOT NULL sin default.
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { set({ error: "No autenticado", loading: false }); return null; }

    const { data: created, error } = await supabase
      .from("claims")
      .insert({ ...data, user_id: user.id })
      .select()
      .single();

    if (error) { set({ error: error.message, loading: false }); return null; }

    set((s) => ({ claims: [created, ...s.claims] }));
    set({ loading: false });
    return created;
  },

  updateClaim: async (id, data) => {
    set({ loading: true, error: null });
    const { data: updated, error } = await supabase
      .from("claims")
      .update(data)
      .eq("id", id)
      .select()
      .single();

    if (error) { set({ error: error.message, loading: false }); return; }

    set((s) => ({
      claims:        s.claims.map((c) => (c.id === id ? updated : c)),
      selectedClaim: s.selectedClaim?.id === id ? updated : s.selectedClaim,
    }));
    set({ loading: false });
  },

  advanceStatus: async (id, nextStatus) => {
    const current = get().claims.find((c) => c.id === id) ?? get().selectedClaim;
    if (!current) return;

    const allowed = CLAIM_STATUS_TRANSITIONS[current.status];
    if (!allowed.includes(nextStatus)) {
      set({ error: `No se puede pasar de "${current.status}" a "${nextStatus}".` });
      return;
    }

    const extra: Partial<Claim> = {};
    if (nextStatus === "closed" || nextStatus === "approved" || nextStatus === "rejected") {
      extra.resolved_at = new Date().toISOString();
    }

    await get().updateClaim(id, { status: nextStatus, ...extra });
  },

  deleteClaim: async (id) => {
    set({ loading: true, error: null });
    const { error } = await supabase.from("claims").delete().eq("id", id);

    if (error) { set({ error: error.message, loading: false }); return; }

    set((s) => ({
      claims:        s.claims.filter((c) => c.id !== id),
      selectedClaim: s.selectedClaim?.id === id ? null : s.selectedClaim,
    }));
    set({ loading: false });
  },

  // Claim Router: invoca la Edge Function route-claim, que recomienda con Claude
  // qué póliza activa cubre mejor el siniestro descrito.
  routeClaim: async (description) => {
    set({ routing: true, error: null });

    const { data, error } = await supabase.functions.invoke("route-claim", {
      body: { description },
    });

    if (error) { set({ error: error.message, routing: false }); return null; }

    const result = data as ClaimRouteResult | null;
    if (!result?.recommendation?.policy_id || !result.policy) {
      set({ error: "Respuesta de recomendación inválida", routing: false });
      return null;
    }

    set({ routing: false });
    return result;
  },

  selectClaim: (claim) => set({ selectedClaim: claim }),
  clearError:  () => set({ error: null }),
}));
