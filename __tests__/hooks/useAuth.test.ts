/**
 * Tests unitarios: useAuth hook
 * Cubre: sendPasswordReset, updatePassword, resendConfirmation
 * Los campos derivados (isAuthenticated, etc.) y las acciones del store
 * ya están cubiertos en auth.store.test.ts
 */

import { renderHook, act } from "@testing-library/react-native";
import { resetSupabaseMocks, mockSupabaseAuth } from "@/__mocks__/lib/supabase";

jest.mock("@/lib/supabase");

import { useAuth } from "@/hooks/useAuth";
import { useAuthStore } from "@/store/auth.store";

beforeEach(() => {
  resetSupabaseMocks();
  useAuthStore.setState({
    session: null, authUser: null, profile: null, loading: false, error: null,
  });
  jest.clearAllMocks();
});

// ── isAuthenticated ───────────────────────────────────────────────────────────

describe("isAuthenticated", () => {
  it("devuelve false cuando no hay sesión", () => {
    const { result } = renderHook(() => useAuth());
    expect(result.current.isAuthenticated).toBe(false);
  });

  it("devuelve true cuando hay sesión activa", () => {
    useAuthStore.setState({ session: { access_token: "tok" } as any });
    const { result } = renderHook(() => useAuth());
    expect(result.current.isAuthenticated).toBe(true);
  });
});

// ── sendPasswordReset ─────────────────────────────────────────────────────────

describe("sendPasswordReset", () => {
  it("devuelve ok=true y mensaje de éxito", async () => {
    // Por defecto el mock no tiene error → ok
    const { result } = renderHook(() => useAuth());

    let response: any;
    await act(async () => {
      response = await result.current.sendPasswordReset("usuario@test.com");
    });

    expect(response.ok).toBe(true);
    expect(response.message).toContain("email");
  });

  it("devuelve ok=false con el mensaje de error de la API", async () => {
    mockSupabaseAuth({ error: { message: "Email rate limit exceeded" } });
    const { result } = renderHook(() => useAuth());

    let response: any;
    await act(async () => {
      response = await result.current.sendPasswordReset("usuario@test.com");
    });

    expect(response.ok).toBe(false);
    expect(response.message).toBeTruthy();
  });
});

// ── updatePassword ────────────────────────────────────────────────────────────

describe("updatePassword", () => {
  it("devuelve ok=true al actualizar correctamente", async () => {
    const { result } = renderHook(() => useAuth());

    let response: any;
    await act(async () => {
      response = await result.current.updatePassword("NuevaContraseña1!");
    });

    expect(response.ok).toBe(true);
    expect(response.message).toContain("actualizada");
  });

  it("devuelve ok=false si la API rechaza la nueva contraseña", async () => {
    mockSupabaseAuth({ error: { message: "Password should be at least 6 characters" } });
    const { result } = renderHook(() => useAuth());

    let response: any;
    await act(async () => {
      response = await result.current.updatePassword("abc");
    });

    expect(response.ok).toBe(false);
  });
});

// ── resendConfirmation ────────────────────────────────────────────────────────

describe("resendConfirmation", () => {
  it("devuelve ok=true al reenviar confirmación", async () => {
    const { result } = renderHook(() => useAuth());

    let response: any;
    await act(async () => {
      response = await result.current.resendConfirmation("nuevo@test.com");
    });

    expect(response.ok).toBe(true);
    expect(response.message).toContain("reenviado");
  });
});
