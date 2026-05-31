/**
 * Integration test: flujo de Login
 *
 * Renderiza <SignInScreen />, simula interacción del usuario y verifica
 * que el store de auth se actualiza correctamente.
 */

import React from "react";
import { render, fireEvent, waitFor, screen } from "@testing-library/react-native";
import { mockSupabaseAuth, resetSupabaseMocks, DEFAULT_SESSION } from "@/__mocks__/lib/supabase";
import { makeUser } from "@/__mocks__/factories";

jest.mock("@/lib/supabase");

import SignInScreen      from "@/app/(auth)/sign-in";
import { useAuthStore }  from "@/store/auth.store";

beforeEach(() => {
  resetSupabaseMocks();
  useAuthStore.setState({ session: null, authUser: null, profile: null, loading: false, error: null });
  jest.clearAllMocks();
});

describe("Flujo de Login", () => {
  it("muestra los campos de email y contraseña", () => {
    render(<SignInScreen />);

    expect(screen.getByPlaceholderText("tu@email.com")).toBeTruthy();
    expect(screen.getByPlaceholderText("Tu contraseña")).toBeTruthy();
    expect(screen.getByText("Entrar")).toBeTruthy();
  });

  it("muestra errores de validación si se pulsa Entrar con campos vacíos", async () => {
    render(<SignInScreen />);

    fireEvent.press(screen.getByText("Entrar"));

    await waitFor(() => {
      expect(screen.getByText("El email es obligatorio.")).toBeTruthy();
    });
  });

  it("muestra error de email inválido", async () => {
    render(<SignInScreen />);

    fireEvent.changeText(screen.getByPlaceholderText("tu@email.com"), "no-es-email");
    fireEvent.press(screen.getByText("Entrar"));

    await waitFor(() => {
      expect(screen.getByText("Introduce un email válido.")).toBeTruthy();
    });
  });

  it("llama a signIn con el email en minúsculas y sin espacios", async () => {
    const signInSpy = jest.spyOn(useAuthStore.getState(), "signIn");
    mockSupabaseAuth({ session: DEFAULT_SESSION });

    render(<SignInScreen />);

    fireEvent.changeText(screen.getByPlaceholderText("tu@email.com"), "  User@Test.COM  ");
    fireEvent.changeText(screen.getByPlaceholderText("Tu contraseña"), "password123");
    fireEvent.press(screen.getByText("Entrar"));

    await waitFor(() => {
      expect(signInSpy).toHaveBeenCalledWith("user@test.com", "password123");
    });
  });

  it("muestra el error de la API cuando las credenciales son incorrectas", async () => {
    mockSupabaseAuth({ error: { message: "Invalid login credentials" } });

    render(<SignInScreen />);

    fireEvent.changeText(screen.getByPlaceholderText("tu@email.com"), "wrong@email.com");
    fireEvent.changeText(screen.getByPlaceholderText("Tu contraseña"), "wrongpass");
    fireEvent.press(screen.getByText("Entrar"));

    await waitFor(() => {
      expect(screen.getByText("⚠️ Email o contraseña incorrectos.")).toBeTruthy();
    });
  });

  it("muestra el link a forgot-password", () => {
    render(<SignInScreen />);
    expect(screen.getByText("¿Olvidaste tu contraseña?")).toBeTruthy();
  });

  it("muestra el link al registro", () => {
    render(<SignInScreen />);
    expect(screen.getByText("Regístrate gratis")).toBeTruthy();
  });
});
