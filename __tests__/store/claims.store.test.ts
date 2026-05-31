/**
 * Tests unitarios: claims.store
 * Cubre: CRUD + advanceStatus con validación de transiciones
 */

import { act } from "react-test-renderer";
import { mockSupabaseFrom, mockSupabaseFunction, resetSupabaseMocks } from "@/__mocks__/lib/supabase";
import { makeClaim } from "@/__mocks__/factories";
import type { ClaimRouteResult } from "@/types/database";

jest.mock("@/lib/supabase");

import { useClaimsStore } from "@/store/claims.store";

const getStore  = () => useClaimsStore.getState();
const resetStore = () =>
  useClaimsStore.setState({ claims: [], selectedClaim: null, loading: false, routing: false, error: null });

beforeEach(() => {
  resetSupabaseMocks();
  resetStore();
  jest.clearAllMocks();
});

// ── fetchAllClaims ────────────────────────────────────────────────────────────

describe("fetchAllClaims", () => {
  it("carga todos los siniestros del usuario", async () => {
    const claims = [makeClaim(), makeClaim({ status: "submitted" })];
    mockSupabaseFrom({ data: claims, error: null });

    await act(async () => { await getStore().fetchAllClaims(); });

    expect(getStore().claims).toHaveLength(2);
    expect(getStore().loading).toBe(false);
  });

  it("devuelve array vacío (no error) si no hay siniestros", async () => {
    mockSupabaseFrom({ data: [], error: null });

    await act(async () => { await getStore().fetchAllClaims(); });

    expect(getStore().claims).toHaveLength(0);
    expect(getStore().error).toBeNull();
  });
});

// ── fetchClaimsByPolicy ───────────────────────────────────────────────────────

describe("fetchClaimsByPolicy", () => {
  it("carga siniestros filtrados por póliza", async () => {
    const claims = [makeClaim({ policy_id: "p-1" })];
    mockSupabaseFrom({ data: claims, error: null });

    await act(async () => { await getStore().fetchClaimsByPolicy("p-1"); });

    expect(getStore().claims).toHaveLength(1);
    expect(getStore().claims[0].policy_id).toBe("p-1");
  });
});

// ── createClaim ───────────────────────────────────────────────────────────────

describe("createClaim", () => {
  it("añade el nuevo siniestro al principio de la lista", async () => {
    const existing = makeClaim({ id: "old" });
    const newClaim = makeClaim({ id: "new" });
    useClaimsStore.setState({ claims: [existing] });
    mockSupabaseFrom({ data: newClaim, error: null });

    let result: any;
    await act(async () => {
      result = await getStore().createClaim({
        policy_id: "p-1", incident_date: "2024-07-01",
        description: "Robo de vehículo en parking público.",
        claimed_amount: 15000, currency: "EUR", status: "draft",
      });
    });

    expect(result).toEqual(newClaim);
    expect(getStore().claims[0].id).toBe("new");
    expect(getStore().claims).toHaveLength(2);
  });

  it("devuelve null si la creación falla", async () => {
    mockSupabaseFrom({ data: null, error: { message: "RLS violation" } });

    let result: any;
    await act(async () => {
      result = await getStore().createClaim({
        policy_id: "p-1", incident_date: "2024-07-01",
        description: "Descripción.", claimed_amount: null, currency: "EUR", status: "draft",
      });
    });

    expect(result).toBeNull();
    expect(getStore().error).toBe("RLS violation");
  });
});

// ── advanceStatus ─────────────────────────────────────────────────────────────

describe("advanceStatus", () => {
  it("avanza de draft a submitted correctamente", async () => {
    const claim   = makeClaim({ id: "c-1", status: "draft" });
    const updated = { ...claim, status: "submitted" as const };
    useClaimsStore.setState({ claims: [claim] });
    mockSupabaseFrom({ data: updated, error: null });

    await act(async () => { await getStore().advanceStatus("c-1", "submitted"); });

    expect(getStore().claims[0].status).toBe("submitted");
  });

  it("rechaza una transición inválida (draft → approved)", async () => {
    const claim = makeClaim({ id: "c-1", status: "draft" });
    useClaimsStore.setState({ claims: [claim] });

    await act(async () => { await getStore().advanceStatus("c-1", "approved"); });

    // No debe haber llamado a Supabase — el store setea error localmente
    expect(getStore().error).toContain("No se puede pasar");
    expect(getStore().claims[0].status).toBe("draft");
  });

  it("rechaza una transición desde estado terminal (closed → submitted)", async () => {
    const claim = makeClaim({ id: "c-1", status: "closed" });
    useClaimsStore.setState({ claims: [claim] });

    await act(async () => { await getStore().advanceStatus("c-1", "submitted"); });

    expect(getStore().error).toContain("No se puede pasar");
  });

  it("fija resolved_at al pasar a approved", async () => {
    const claim   = makeClaim({ id: "c-1", status: "under_review" });
    const updated = { ...claim, status: "approved" as const, resolved_at: new Date().toISOString() };
    useClaimsStore.setState({ claims: [claim] });
    mockSupabaseFrom({ data: updated, error: null });

    await act(async () => { await getStore().advanceStatus("c-1", "approved"); });

    expect(getStore().claims[0].resolved_at).not.toBeNull();
  });

  it("permite la secuencia completa: draft→submitted→under_review→approved→closed", async () => {
    const statuses: Array<import("@/types/database").ClaimStatus> =
      ["submitted", "under_review", "approved", "closed"];

    let claim = makeClaim({ id: "c-seq", status: "draft" });
    useClaimsStore.setState({ claims: [claim] });

    for (const nextStatus of statuses) {
      const updated = { ...claim, status: nextStatus };
      mockSupabaseFrom({ data: updated, error: null });

      await act(async () => { await getStore().advanceStatus("c-seq", nextStatus); });

      claim = getStore().claims[0];
      expect(claim.status).toBe(nextStatus);
    }
  });
});

// ── deleteClaim ───────────────────────────────────────────────────────────────

describe("deleteClaim", () => {
  it("elimina el siniestro del store", async () => {
    const claim = makeClaim({ id: "c-del" });
    useClaimsStore.setState({ claims: [claim], selectedClaim: claim });
    mockSupabaseFrom({ data: null, error: null });

    await act(async () => { await getStore().deleteClaim("c-del"); });

    expect(getStore().claims).toHaveLength(0);
    expect(getStore().selectedClaim).toBeNull();
  });
});

// ── updateClaim ───────────────────────────────────────────────────────────────

describe("updateClaim", () => {
  it("actualiza descripción correctamente", async () => {
    const claim   = makeClaim({ id: "c-upd", description: "Original" });
    const updated = { ...claim, description: "Actualizada" };
    useClaimsStore.setState({ claims: [claim] });
    mockSupabaseFrom({ data: updated, error: null });

    await act(async () => {
      await getStore().updateClaim("c-upd", { description: "Actualizada" });
    });

    expect(getStore().claims[0].description).toBe("Actualizada");
  });
});

// ── routeClaim (Claim Router) ─────────────────────────────────────────────────

describe("routeClaim", () => {
  const result: ClaimRouteResult = {
    recommendation: {
      policy_id:  "policy-1",
      motivo:     "El siniestro encaja con la cobertura de daños por agua del hogar.",
      confianza:  "alta",
      pasos:      ["Reúne fotos de los daños", "Contacta con la aseguradora"],
      advertencia: undefined,
    },
    policy: {
      id:            "policy-1",
      insurer_name:  "Mapfre",
      policy_number: "HOME-2024-001",
      policy_type:   "home",
    },
  };

  it("devuelve la recomendación de la Edge Function", async () => {
    mockSupabaseFunction({ data: result, error: null });

    let out: any;
    await act(async () => { out = await getStore().routeClaim("Se ha roto una tubería en casa"); });

    expect(out).toEqual(result);
    expect(getStore().routing).toBe(false);
  });

  it("invoca route-claim con la descripción", async () => {
    const { supabase } = require("@/lib/supabase");
    mockSupabaseFunction({ data: result, error: null });

    await act(async () => { await getStore().routeClaim("Granizo en el coche"); });

    expect(supabase.functions.invoke).toHaveBeenCalledWith("route-claim", {
      body: { description: "Granizo en el coche" },
    });
  });

  it("devuelve null y guarda el error si la función falla", async () => {
    mockSupabaseFunction({ data: null, error: { message: "Sin pólizas activas" } });

    let out: any;
    await act(async () => { out = await getStore().routeClaim("algo ha pasado"); });

    expect(out).toBeNull();
    expect(getStore().error).toBe("Sin pólizas activas");
    expect(getStore().routing).toBe(false);
  });

  it("devuelve null si la respuesta es inválida", async () => {
    mockSupabaseFunction({ data: { policy: null }, error: null });

    let out: any;
    await act(async () => { out = await getStore().routeClaim("algo ha pasado"); });

    expect(out).toBeNull();
    expect(getStore().error).toBeTruthy();
  });
});
