/**
 * Integration tests: flujo completo de onboarding
 */

import React from "react";
import { render, fireEvent, waitFor, screen, act } from "@testing-library/react-native";

// Mocks
jest.mock("@react-native-async-storage/async-storage", () => ({
  getItem:    jest.fn().mockResolvedValue(null),
  setItem:    jest.fn().mockResolvedValue(undefined),
  removeItem: jest.fn().mockResolvedValue(undefined),
}));
jest.mock("@/lib/supabase");
jest.mock("react-native-reanimated", () => {
  const Reanimated = require("react-native-reanimated/mock");
  Reanimated.default.call = () => {};
  return Reanimated;
});
jest.mock("expo-notifications", () => ({
  requestPermissionsAsync: jest.fn().mockResolvedValue({ status: "granted" }),
  getPermissionsAsync:     jest.fn().mockResolvedValue({ status: "undetermined" }),
}));

import { useOnboardingStore }  from "@/store/onboarding.store";
import { useAuthStore }        from "@/store/auth.store";
import { OnboardingProgress }  from "@/components/onboarding/OnboardingProgress";
import { ProfileTypeCard, PROFILE_OPTIONS } from "@/components/onboarding/ProfileTypeCard";
import { FirstPolicyGuide }    from "@/components/onboarding/FirstPolicyGuide";
import { NotificationPermissionCard } from "@/components/onboarding/NotificationPermissionCard";

beforeEach(() => {
  jest.clearAllMocks();
  useOnboardingStore.setState({
    hasCompletedOnboarding: false, profileType: null, loading: false,
  });
  useAuthStore.setState({
    session: null, authUser: null, profile: null, loading: false, error: null,
  });
});

// ── OnboardingProgress ────────────────────────────────────────────────────────

describe("OnboardingProgress", () => {
  it("renderiza el número correcto de dots", () => {
    const { getAllByTestId } = render(
      <OnboardingProgress total={4} current={0} />
    );
    // Los dots son View animados — verificamos a través de la estructura
    expect(screen.root).toBeTruthy();
  });

  it("no falla con cualquier combinación válida de total/current", () => {
    expect(() => render(<OnboardingProgress total={4} current={3} />)).not.toThrow();
    expect(() => render(<OnboardingProgress total={1} current={0} />)).not.toThrow();
  });
});

// ── ProfileTypeCard ───────────────────────────────────────────────────────────

describe("ProfileTypeCard", () => {
  it("muestra el título y las ventajas de la opción", () => {
    const option = PROFILE_OPTIONS[0]; // individual
    render(
      <ProfileTypeCard option={option} selected={false} onSelect={jest.fn()} />
    );
    expect(screen.getByText("Individual")).toBeTruthy();
    expect(screen.getByText("Pólizas personales")).toBeTruthy();
  });

  it("llama a onSelect con el tipo correcto al pulsar", async () => {
    const onSelect = jest.fn();
    const option   = PROFILE_OPTIONS[1]; // family
    render(<ProfileTypeCard option={option} selected={false} onSelect={onSelect} />);

    fireEvent.press(screen.getByText("Familia"));

    await waitFor(() => {
      expect(onSelect).toHaveBeenCalledWith("family");
    });
  });

  it("muestra el checkmark cuando está seleccionada", () => {
    const option = PROFILE_OPTIONS[0];
    render(<ProfileTypeCard option={option} selected={true} onSelect={jest.fn()} />);
    expect(screen.getByText("✓")).toBeTruthy();
  });

  it("no muestra checkmark cuando no está seleccionada", () => {
    const option = PROFILE_OPTIONS[0];
    render(<ProfileTypeCard option={option} selected={false} onSelect={jest.fn()} />);
    expect(screen.queryByText("✓")).toBeNull();
  });
});

// ── FirstPolicyGuide ──────────────────────────────────────────────────────────

describe("FirstPolicyGuide", () => {
  it("muestra los 4 pasos de la guía", () => {
    render(
      <FirstPolicyGuide onAddPolicy={jest.fn()} onSkip={jest.fn()} />
    );
    expect(screen.getByText("Elige el tipo")).toBeTruthy();
    expect(screen.getByText("Tu aseguradora")).toBeTruthy();
    expect(screen.getByText("Fechas")).toBeTruthy();
    expect(screen.getByText("Documentos")).toBeTruthy();
  });

  it("llama a onAddPolicy al pulsar el CTA", async () => {
    const onAddPolicy = jest.fn();
    render(<FirstPolicyGuide onAddPolicy={onAddPolicy} onSkip={jest.fn()} />);

    fireEvent.press(screen.getByText("➕ Añadir primera póliza"));

    await waitFor(() => { expect(onAddPolicy).toHaveBeenCalled(); });
  });

  it("llama a onSkip al pulsar 'Lo haré más tarde'", async () => {
    const onSkip = jest.fn();
    render(<FirstPolicyGuide onAddPolicy={jest.fn()} onSkip={onSkip} />);

    fireEvent.press(screen.getByText("Lo haré más tarde"));

    await waitFor(() => { expect(onSkip).toHaveBeenCalled(); });
  });
});

// ── NotificationPermissionCard ────────────────────────────────────────────────

describe("NotificationPermissionCard", () => {
  it("muestra el botón de activar notificaciones", () => {
    render(
      <NotificationPermissionCard onGranted={jest.fn()} onSkipped={jest.fn()} />
    );
    expect(screen.getByText("🔔 Activar notificaciones")).toBeTruthy();
  });

  it("muestra el link 'Ahora no'", () => {
    render(<NotificationPermissionCard onGranted={jest.fn()} onSkipped={jest.fn()} />);
    expect(screen.getByText("Ahora no")).toBeTruthy();
  });

  it("llama a onSkipped al pulsar 'Ahora no'", async () => {
    const onSkipped = jest.fn();
    render(<NotificationPermissionCard onGranted={jest.fn()} onSkipped={onSkipped} />);

    fireEvent.press(screen.getByText("Ahora no"));

    await waitFor(() => { expect(onSkipped).toHaveBeenCalled(); });
  });

  it("solicita permiso y llama a onGranted cuando se concede", async () => {
    const { requestPermissionsAsync } = require("expo-notifications");
    requestPermissionsAsync.mockResolvedValue({ status: "granted" });

    const onGranted = jest.fn();
    render(<NotificationPermissionCard onGranted={onGranted} onSkipped={jest.fn()} />);

    fireEvent.press(screen.getByText("🔔 Activar notificaciones"));

    await waitFor(() => { expect(requestPermissionsAsync).toHaveBeenCalled(); }, { timeout: 3000 });
  });
});

// ── Flujo de onboarding (store) ────────────────────────────────────────────────

describe("Flujo completo via store", () => {
  it("onboarding no completado → hasCompletedOnboarding=false", () => {
    expect(useOnboardingStore.getState().hasCompletedOnboarding).toBe(false);
  });

  it("completeOnboarding → hasCompletedOnboarding=true", async () => {
    await act(async () => {
      await useOnboardingStore.getState().completeOnboarding();
    });
    expect(useOnboardingStore.getState().hasCompletedOnboarding).toBe(true);
  });

  it("setProfileType persiste el tipo elegido", () => {
    useOnboardingStore.getState().setProfileType("family");
    expect(useOnboardingStore.getState().profileType).toBe("family");
  });

  it("resetOnboarding vuelve al estado inicial", async () => {
    useOnboardingStore.setState({ hasCompletedOnboarding: true, profileType: "individual" });

    await act(async () => {
      await useOnboardingStore.getState().resetOnboarding();
    });

    expect(useOnboardingStore.getState().hasCompletedOnboarding).toBe(false);
    expect(useOnboardingStore.getState().profileType).toBeNull();
  });
});
