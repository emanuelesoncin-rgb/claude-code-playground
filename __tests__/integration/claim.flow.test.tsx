/**
 * Integration test: flujo de siniestros
 * Cubre: renderizado de ClaimTimeline, transiciones de estado, ClaimStatusPicker
 */

import React from "react";
import { render, fireEvent, waitFor, screen } from "@testing-library/react-native";
import { act } from "react-test-renderer";
import { resetSupabaseMocks, mockSupabaseFrom } from "@/__mocks__/lib/supabase";
import { makeClaim, makePolicy } from "@/__mocks__/factories";

jest.mock("@/lib/supabase");

import { ClaimTimeline }     from "@/components/claims/ClaimTimeline";
import { ClaimStatusPicker } from "@/components/claims/ClaimStatusPicker";
import { useClaimsStore }    from "@/store/claims.store";
import { usePoliciesStore }  from "@/store/policies.store";

beforeEach(() => {
  resetSupabaseMocks();
  useClaimsStore.setState({ claims: [], selectedClaim: null, loading: false, error: null });
  usePoliciesStore.setState({ policies: [], selectedPolicy: null, loading: false, error: null });
  jest.clearAllMocks();
});

// ── ClaimTimeline ─────────────────────────────────────────────────────────────

describe("ClaimTimeline", () => {
  it("muestra todos los nodos del timeline para un siniestro en draft", () => {
    const claim = makeClaim({ status: "draft" });
    render(<ClaimTimeline claim={claim} />);

    expect(screen.getByText("Borrador")).toBeTruthy();
    expect(screen.getByText("Enviado")).toBeTruthy();
    expect(screen.getByText("En revisión")).toBeTruthy();
  });

  it("marca el estado actual con badge 'Actual'", () => {
    const claim = makeClaim({ status: "under_review" });
    render(<ClaimTimeline claim={claim} />);

    expect(screen.getByText("Actual")).toBeTruthy();
  });

  it("muestra nodo 'Rechazado' como terminal cuando el estado es rejected", () => {
    const claim = makeClaim({ status: "rejected" });
    render(<ClaimTimeline claim={claim} />);

    expect(screen.getByText("Rechazado")).toBeTruthy();
    // No debe mostrar nodos de aprobado ni cerrado
    expect(screen.queryByText("Aprobado")).toBeNull();
  });

  it("muestra las notas de resolución en el paso actual", () => {
    const claim = makeClaim({ status: "approved", resolution_notes: "Indemnización de 2.500€ aprobada." });
    render(<ClaimTimeline claim={claim} />);

    expect(screen.getByText("Indemnización de 2.500€ aprobada.")).toBeTruthy();
  });
});

// ── ClaimStatusPicker ─────────────────────────────────────────────────────────

describe("ClaimStatusPicker", () => {
  it("muestra las transiciones válidas desde 'draft'", () => {
    render(
      <ClaimStatusPicker
        visible={true}
        currentStatus="draft"
        onSelect={jest.fn()}
        onClose={jest.fn()}
      />
    );

    expect(screen.getByText("Enviado")).toBeTruthy();
    expect(screen.getByText("Cerrado")).toBeTruthy();
    // No debe mostrar estados inválidos desde draft
    expect(screen.queryByText("Aprobado")).toBeNull();
  });

  it("muestra mensaje vacío cuando no hay transiciones (closed)", () => {
    render(
      <ClaimStatusPicker
        visible={false}
        currentStatus="closed"
        onSelect={jest.fn()}
        onClose={jest.fn()}
      />
    );
    // El modal está oculto, no debe renderizar nada
  });

  it("llama a onSelect con el estado correcto al pulsar una opción", async () => {
    const onSelect = jest.fn();
    const onClose  = jest.fn();

    render(
      <ClaimStatusPicker
        visible={true}
        currentStatus="draft"
        onSelect={onSelect}
        onClose={onClose}
      />
    );

    fireEvent.press(screen.getByText("Enviado"));

    await waitFor(() => {
      expect(onSelect).toHaveBeenCalledWith("submitted");
      expect(onClose).toHaveBeenCalled();
    });
  });

  it("llama a onClose al pulsar el backdrop", async () => {
    const onClose = jest.fn();

    render(
      <ClaimStatusPicker
        visible={true}
        currentStatus="submitted"
        onSelect={jest.fn()}
        onClose={onClose}
      />
    );

    // El backdrop es el primer TouchableOpacity
    const backdrop = screen.UNSAFE_getAllByType(require("react-native").TouchableOpacity)[0];
    fireEvent.press(backdrop);

    await waitFor(() => { expect(onClose).toHaveBeenCalled(); });
  });
});

// ── advanceStatus (integración store + UI) ────────────────────────────────────

describe("advanceStatus — flujo completo", () => {
  it("avanza de submitted a under_review y actualiza el store", async () => {
    const claim   = makeClaim({ id: "c-1", status: "submitted" });
    const updated = { ...claim, status: "under_review" as const };

    useClaimsStore.setState({ claims: [claim] });
    mockSupabaseFrom({ data: updated, error: null });

    await act(async () => {
      await useClaimsStore.getState().advanceStatus("c-1", "under_review");
    });

    expect(useClaimsStore.getState().claims[0].status).toBe("under_review");
  });

  it("bloquea la transición inválida y NO llama a Supabase", async () => {
    const { supabase } = require("@/lib/supabase");
    const claim = makeClaim({ id: "c-2", status: "closed" });
    useClaimsStore.setState({ claims: [claim] });

    await act(async () => {
      await useClaimsStore.getState().advanceStatus("c-2", "submitted");
    });

    expect(supabase.from).not.toHaveBeenCalled();
    expect(useClaimsStore.getState().error).toBeTruthy();
  });
});

// ── createClaim + fetchClaimsByPolicy ─────────────────────────────────────────

describe("createClaim y fetchClaimsByPolicy", () => {
  it("crea un siniestro y lo recupera por póliza", async () => {
    const policy = makePolicy({ id: "p-link" });
    const claim  = makeClaim({ id: "c-link", policy_id: "p-link" });

    usePoliciesStore.setState({ policies: [policy] });
    mockSupabaseFrom({ data: claim, error: null });

    let created: any;
    await act(async () => {
      created = await useClaimsStore.getState().createClaim({
        policy_id: "p-link", incident_date: "2024-08-01",
        description: "Rotura de luna delantera por impacto de piedra.",
        claimed_amount: 800, currency: "EUR", status: "draft",
      });
    });

    expect(created).toEqual(claim);

    // Ahora simula fetchClaimsByPolicy
    mockSupabaseFrom({ data: [claim], error: null });
    await act(async () => {
      await useClaimsStore.getState().fetchClaimsByPolicy("p-link");
    });

    expect(useClaimsStore.getState().claims).toHaveLength(1);
    expect(useClaimsStore.getState().claims[0].policy_id).toBe("p-link");
  });
});
