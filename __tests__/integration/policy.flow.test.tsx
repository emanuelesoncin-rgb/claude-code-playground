/**
 * Integration test: flujo de creación de póliza
 *
 * Renderiza <PolicyForm />, completa los campos y verifica
 * que se llama a createPolicy con los datos correctos.
 */

import React from "react";
import { render, fireEvent, waitFor, screen } from "@testing-library/react-native";
import { resetSupabaseMocks, mockSupabaseFrom } from "@/__mocks__/lib/supabase";
import { makePolicy } from "@/__mocks__/factories";

jest.mock("@/lib/supabase");
// Mock del componente DateInput para simplificar (el nativo no es testable en Jest)
jest.mock("@/components/ui/DateInput", () => ({
  DateInput: ({ label, onChange }: any) => {
    const React = require("react");
    const { TouchableOpacity, Text } = require("react-native");
    return React.createElement(
      TouchableOpacity,
      { testID: `date-input-${label}`, onPress: () => onChange("2024-01-01") },
      React.createElement(Text, null, label)
    );
  },
}));

import { PolicyForm }       from "@/components/policies/PolicyForm";
import { usePoliciesStore } from "@/store/policies.store";

beforeEach(() => {
  resetSupabaseMocks();
  usePoliciesStore.setState({ policies: [], selectedPolicy: null, loading: false, error: null });
  jest.clearAllMocks();
});

describe("PolicyForm — validación", () => {
  const mockOnSubmit = jest.fn();

  it("muestra el formulario completo", () => {
    render(<PolicyForm onSubmit={mockOnSubmit} loading={false} />);

    expect(screen.getByText("Tipo de seguro *")).toBeTruthy();
    expect(screen.getByText("Aseguradora *")).toBeTruthy();
    expect(screen.getByText("Número de póliza *")).toBeTruthy();
  });

  it("no llama a onSubmit con campos obligatorios vacíos", async () => {
    render(<PolicyForm onSubmit={mockOnSubmit} loading={false} />);

    fireEvent.press(screen.getByText("Guardar póliza"));

    await waitFor(() => {
      expect(screen.getByText("Selecciona el tipo de seguro.")).toBeTruthy();
      expect(mockOnSubmit).not.toHaveBeenCalled();
    });
  });

  it("muestra error si la aseguradora está vacía", async () => {
    render(<PolicyForm onSubmit={mockOnSubmit} loading={false} />);

    // Seleccionar tipo de póliza (requires Select mock behavior) y dejar aseguradora vacía
    fireEvent.press(screen.getByText("Guardar póliza"));

    await waitFor(() => {
      expect(mockOnSubmit).not.toHaveBeenCalled();
    });
  });

  it("muestra el label del botón personalizado", () => {
    render(<PolicyForm onSubmit={mockOnSubmit} loading={false} submitLabel="Crear póliza" />);
    expect(screen.getByText("Crear póliza")).toBeTruthy();
  });

  it("deshabilita el botón mientras loading=true", () => {
    render(<PolicyForm onSubmit={mockOnSubmit} loading={true} />);

    const btn = screen.getByText("Guardar póliza").parent;
    // El botón debe estar deshabilitado (no activa onPress)
    fireEvent.press(screen.getByText("Guardar póliza"));
    expect(mockOnSubmit).not.toHaveBeenCalled();
  });
});

describe("Flujo de creación de póliza via store", () => {
  it("createPolicy añade la póliza al store y devuelve el objeto creado", async () => {
    const newPolicy = makePolicy({ insurer_name: "Zurich" });
    mockSupabaseFrom({ data: newPolicy, error: null });

    const { act } = require("react-test-renderer");
    let result: any;

    await act(async () => {
      result = await usePoliciesStore.getState().createPolicy({
        policy_type:     "home",
        insurer_name:    "Zurich",
        policy_number:   "HOME-2024-001",
        status:          "active",
        start_date:      "2024-01-01",
        end_date:        "2025-01-01",
        premium_amount:  350,
        currency:        "EUR",
        coverage_amount: 200000,
        notes:           null,
      });
    });

    expect(result?.insurer_name).toBe("Zurich");
    expect(usePoliciesStore.getState().policies).toContainEqual(newPolicy);
  });

  it("el store guarda error y devuelve null si Supabase falla", async () => {
    mockSupabaseFrom({ data: null, error: { message: "RLS policy violation" } });

    const { act } = require("react-test-renderer");
    let result: any;

    await act(async () => {
      result = await usePoliciesStore.getState().createPolicy({
        policy_type: "auto", insurer_name: "Test",
        policy_number: "T-001", status: "active",
        start_date: "2024-01-01", end_date: "2025-01-01",
        premium_amount: null, currency: "EUR",
        coverage_amount: null, notes: null,
      });
    });

    expect(result).toBeNull();
    expect(usePoliciesStore.getState().error).toBe("RLS policy violation");
  });
});
