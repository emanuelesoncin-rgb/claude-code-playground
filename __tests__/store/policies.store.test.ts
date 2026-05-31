/**
 * Tests unitarios: policies.store
 * Cubre: fetchPolicies, fetchPolicy, createPolicy, updatePolicy, deletePolicy, analyzePolicy
 */

import { act } from "react-test-renderer";
import { mockSupabaseFrom, mockSupabaseFunction, resetSupabaseMocks } from "@/__mocks__/lib/supabase";
import { makePolicy } from "@/__mocks__/factories";
import type { PolicyCoverages } from "@/types/database";

jest.mock("@/lib/supabase");

import { usePoliciesStore } from "@/store/policies.store";

const getStore  = () => usePoliciesStore.getState();
const resetStore = () =>
  usePoliciesStore.setState({ policies: [], selectedPolicy: null, loading: false, analyzing: false, error: null });

beforeEach(() => {
  resetSupabaseMocks();
  resetStore();
  jest.clearAllMocks();
});

// ── fetchPolicies ─────────────────────────────────────────────────────────────

describe("fetchPolicies", () => {
  it("carga la lista de pólizas correctamente", async () => {
    const policies = [makePolicy(), makePolicy()];
    mockSupabaseFrom({ data: policies, error: null });

    await act(async () => { await getStore().fetchPolicies(); });

    expect(getStore().policies).toHaveLength(2);
    expect(getStore().policies[0].id).toBe(policies[0].id);
    expect(getStore().loading).toBe(false);
    expect(getStore().error).toBeNull();
  });

  it("guarda el mensaje de error si Supabase falla", async () => {
    mockSupabaseFrom({ data: null, error: { message: "Database error" } });

    await act(async () => { await getStore().fetchPolicies(); });

    expect(getStore().policies).toHaveLength(0);
    expect(getStore().error).toBe("Database error");
    expect(getStore().loading).toBe(false);
  });

  it("establece loading=false tras la llamada aunque sea con error", async () => {
    mockSupabaseFrom({ data: null, error: { message: "Error" } });
    await act(async () => { await getStore().fetchPolicies(); });
    expect(getStore().loading).toBe(false);
  });
});

// ── fetchPolicy ───────────────────────────────────────────────────────────────

describe("fetchPolicy", () => {
  it("guarda la póliza seleccionada", async () => {
    const policy = makePolicy({ id: "policy-abc" });
    mockSupabaseFrom({ data: policy, error: null });

    await act(async () => { await getStore().fetchPolicy("policy-abc"); });

    expect(getStore().selectedPolicy).toEqual(policy);
  });

  it("guarda error si no se encuentra la póliza", async () => {
    mockSupabaseFrom({ data: null, error: { message: "Not found" } });

    await act(async () => { await getStore().fetchPolicy("nonexistent"); });

    expect(getStore().selectedPolicy).toBeNull();
    expect(getStore().error).toBe("Not found");
  });
});

// ── createPolicy ──────────────────────────────────────────────────────────────

describe("createPolicy", () => {
  it("añade la nueva póliza a la lista y la devuelve", async () => {
    const policy = makePolicy();
    mockSupabaseFrom({ data: policy, error: null });

    let result: any;
    await act(async () => {
      result = await getStore().createPolicy({
        policy_type: "auto", insurer_name: "Mapfre",
        policy_number: "TEST-001", status: "active",
        start_date: "2024-01-01", end_date: "2025-01-01",
        premium_amount: 450, currency: "EUR", coverage_amount: null, notes: null,
      });
    });

    expect(result).toEqual(policy);
    expect(getStore().policies).toContainEqual(policy);
    expect(getStore().loading).toBe(false);
  });

  it("devuelve null y guarda el error si la creación falla", async () => {
    mockSupabaseFrom({ data: null, error: { message: "Insert failed" } });

    let result: any;
    await act(async () => {
      result = await getStore().createPolicy({
        policy_type: "home", insurer_name: "AXA",
        policy_number: "HOME-001", status: "active",
        start_date: "2024-01-01", end_date: "2025-01-01",
        premium_amount: null, currency: "EUR", coverage_amount: null, notes: null,
      });
    });

    expect(result).toBeNull();
    expect(getStore().error).toBe("Insert failed");
    expect(getStore().policies).toHaveLength(0);
  });
});

// ── updatePolicy ──────────────────────────────────────────────────────────────

describe("updatePolicy", () => {
  it("actualiza la póliza en la lista y en selectedPolicy", async () => {
    const original = makePolicy({ id: "policy-1", insurer_name: "Mapfre" });
    const updated  = { ...original, insurer_name: "Generali" };

    usePoliciesStore.setState({ policies: [original], selectedPolicy: original });
    mockSupabaseFrom({ data: updated, error: null });

    await act(async () => {
      await getStore().updatePolicy("policy-1", { insurer_name: "Generali" });
    });

    expect(getStore().policies[0].insurer_name).toBe("Generali");
    expect(getStore().selectedPolicy?.insurer_name).toBe("Generali");
  });

  it("no modifica otras pólizas de la lista", async () => {
    const p1 = makePolicy({ id: "policy-1" });
    const p2 = makePolicy({ id: "policy-2" });
    const p1Updated = { ...p1, notes: "actualizada" };

    usePoliciesStore.setState({ policies: [p1, p2], selectedPolicy: null });
    mockSupabaseFrom({ data: p1Updated, error: null });

    await act(async () => {
      await getStore().updatePolicy("policy-1", { notes: "actualizada" });
    });

    expect(getStore().policies.find((p) => p.id === "policy-2")).toEqual(p2);
  });
});

// ── deletePolicy ──────────────────────────────────────────────────────────────

describe("deletePolicy", () => {
  it("elimina la póliza de la lista", async () => {
    const policy = makePolicy({ id: "policy-del" });
    usePoliciesStore.setState({ policies: [policy], selectedPolicy: policy });
    mockSupabaseFrom({ data: null, error: null });

    await act(async () => { await getStore().deletePolicy("policy-del"); });

    expect(getStore().policies).toHaveLength(0);
    expect(getStore().selectedPolicy).toBeNull();
  });

  it("no elimina nada si Supabase devuelve error", async () => {
    const policy = makePolicy({ id: "policy-1" });
    usePoliciesStore.setState({ policies: [policy] });
    mockSupabaseFrom({ data: null, error: { message: "Delete failed" } });

    await act(async () => { await getStore().deletePolicy("policy-1"); });

    expect(getStore().policies).toHaveLength(1);
    expect(getStore().error).toBe("Delete failed");
  });
});

// ── analyzePolicy ─────────────────────────────────────────────────────────────

describe("analyzePolicy", () => {
  const coverages: PolicyCoverages = {
    coberturas:          [{ nombre: "Daños propios", detalle: "hasta 30.000 €" }],
    exclusiones:         ["Conducción bajo los efectos del alcohol"],
    limites_franquicias: [{ concepto: "Franquicia", valor: "300 €" }],
    fecha_vencimiento:   "2025-01-01",
    resumen:             "Póliza de automóvil a todo riesgo con franquicia.",
    analizado_en:        "2024-06-01T10:00:00Z",
    modelo:              "claude-sonnet-4-20250514",
    documento_id:        "doc-1",
  };

  it("guarda el análisis en la póliza de la lista y en selectedPolicy", async () => {
    const policy = makePolicy({ id: "policy-1" });
    usePoliciesStore.setState({ policies: [policy], selectedPolicy: policy });
    mockSupabaseFunction({ data: { policyId: "policy-1", coverages }, error: null });

    let result: any;
    await act(async () => { result = await getStore().analyzePolicy("doc-1"); });

    expect(result).toEqual(coverages);
    expect(getStore().policies[0].coverages).toEqual(coverages);
    expect(getStore().selectedPolicy?.coverages).toEqual(coverages);
    expect(getStore().analyzing).toBe(false);
  });

  it("invoca la Edge Function analyze-policy con el documentId", async () => {
    const { supabase } = require("@/lib/supabase");
    mockSupabaseFunction({ data: { policyId: "policy-1", coverages }, error: null });

    await act(async () => { await getStore().analyzePolicy("doc-42"); });

    expect(supabase.functions.invoke).toHaveBeenCalledWith("analyze-policy", {
      body: { documentId: "doc-42" },
    });
  });

  it("devuelve null y guarda el error si la función falla", async () => {
    mockSupabaseFunction({ data: null, error: { message: "Edge error" } });

    let result: any;
    await act(async () => { result = await getStore().analyzePolicy("doc-1"); });

    expect(result).toBeNull();
    expect(getStore().error).toBe("Edge error");
    expect(getStore().analyzing).toBe(false);
  });

  it("devuelve null si la respuesta no trae coberturas", async () => {
    mockSupabaseFunction({ data: { policyId: "policy-1" }, error: null });

    let result: any;
    await act(async () => { result = await getStore().analyzePolicy("doc-1"); });

    expect(result).toBeNull();
    expect(getStore().error).toBeTruthy();
  });
});

// ── selectPolicy ──────────────────────────────────────────────────────────────

describe("selectPolicy", () => {
  it("guarda la póliza seleccionada", () => {
    const policy = makePolicy();
    getStore().selectPolicy(policy);
    expect(getStore().selectedPolicy).toEqual(policy);
  });

  it("limpia la selección al pasar null", () => {
    usePoliciesStore.setState({ selectedPolicy: makePolicy() });
    getStore().selectPolicy(null);
    expect(getStore().selectedPolicy).toBeNull();
  });
});
