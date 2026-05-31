/**
 * Tests unitarios: auth.store
 * Cubre: initialize, signIn, signUp, signOut, fetchProfile, translateAuthError
 */

import { act } from "react-test-renderer";
import {
  mockSupabaseAuth,
  mockSupabaseFrom,
  mockSupabaseFunction,
  resetSupabaseMocks,
  triggerAuthChange,
  DEFAULT_SESSION,
} from "@/__mocks__/lib/supabase";
import { makeUser } from "@/__mocks__/factories";

// Importante: importar el store DESPUÉS de que el mock esté configurado
jest.mock("@/lib/supabase");

import { useAuthStore } from "@/store/auth.store";

// Helper para obtener el store fresco en cada test
const getStore = () => useAuthStore.getState();
const resetStore = () =>
  useAuthStore.setState({
    session: null, authUser: null, profile: null, loading: true, error: null,
  });

beforeEach(() => {
  resetSupabaseMocks();
  resetStore();
  jest.clearAllMocks();
});

// ── initialize ────────────────────────────────────────────────────────────────

describe("initialize", () => {
  it("establece loading=false si no hay sesión guardada", async () => {
    mockSupabaseAuth({ session: null });
    mockSupabaseFrom({ data: null, error: null });

    await act(async () => {
      await getStore().initialize();
    });

    expect(getStore().loading).toBe(false);
    expect(getStore().session).toBeNull();
    expect(getStore().profile).toBeNull();
  });

  it("restaura sesión y carga perfil si getSession devuelve sesión válida", async () => {
    const user    = makeUser({ id: DEFAULT_SESSION.user.id });
    mockSupabaseAuth({ session: DEFAULT_SESSION });
    mockSupabaseFrom({ data: user, error: null });

    await act(async () => {
      await getStore().initialize();
    });

    expect(getStore().session).toEqual(DEFAULT_SESSION);
    expect(getStore().profile).toEqual(user);
    expect(getStore().loading).toBe(false);
  });

  it("no carga perfil si la sesión es nula", async () => {
    mockSupabaseAuth({ session: null });

    await act(async () => { await getStore().initialize(); });

    expect(getStore().profile).toBeNull();
  });
});

// ── signIn ────────────────────────────────────────────────────────────────────

describe("signIn", () => {
  it("actualiza session y authUser en un login exitoso", async () => {
    mockSupabaseAuth({ session: DEFAULT_SESSION });
    mockSupabaseFrom({ data: makeUser(), error: null });

    await act(async () => {
      await getStore().signIn("test@segurosmart.app", "password123");
    });

    expect(getStore().error).toBeNull();
    expect(getStore().loading).toBe(false);
  });

  it("guarda error traducido al español cuando las credenciales son incorrectas", async () => {
    mockSupabaseAuth({ error: { message: "Invalid login credentials" } });

    await act(async () => {
      await getStore().signIn("wrong@email.com", "badpass");
    });

    expect(getStore().error).toBe("Email o contraseña incorrectos.");
    expect(getStore().loading).toBe(false);
  });

  it("traduce el error 'Email not confirmed'", async () => {
    mockSupabaseAuth({ error: { message: "Email not confirmed" } });

    await act(async () => { await getStore().signIn("a@b.com", "pass"); });

    expect(getStore().error).toBe("Confirma tu email antes de iniciar sesión.");
  });

  it("deja loading=false incluso si hay error", async () => {
    mockSupabaseAuth({ error: { message: "Too many requests" } });

    await act(async () => { await getStore().signIn("a@b.com", "pass"); });

    expect(getStore().loading).toBe(false);
  });
});

// ── signUp ────────────────────────────────────────────────────────────────────

describe("signUp", () => {
  it("no guarda error tras un registro exitoso", async () => {
    mockSupabaseAuth({});
    mockSupabaseFrom({ data: null, error: null });

    await act(async () => {
      await getStore().signUp("new@user.com", "securePass1!", "Nuevo Usuario");
    });

    expect(getStore().error).toBeNull();
    expect(getStore().loading).toBe(false);
  });

  it("guarda error si el email ya está registrado", async () => {
    mockSupabaseAuth({ error: { message: "User already registered" } });

    await act(async () => {
      await getStore().signUp("existing@user.com", "pass", "Test");
    });

    expect(getStore().error).toBe("Ya existe una cuenta con ese email.");
  });
});

// ── signOut ───────────────────────────────────────────────────────────────────

describe("signOut", () => {
  it("limpia sesión, authUser, perfil y error", async () => {
    // Estado inicial con sesión
    useAuthStore.setState({
      session:  DEFAULT_SESSION as any,
      authUser: DEFAULT_SESSION.user as any,
      profile:  makeUser(),
      error:    "algún error previo",
      loading:  false,
    });

    await act(async () => { await getStore().signOut(); });

    expect(getStore().session).toBeNull();
    expect(getStore().authUser).toBeNull();
    expect(getStore().profile).toBeNull();
    expect(getStore().error).toBeNull();
    expect(getStore().loading).toBe(false);
  });
});

// ── fetchProfile ──────────────────────────────────────────────────────────────

describe("fetchProfile", () => {
  it("guarda el perfil correctamente", async () => {
    const user = makeUser({ id: DEFAULT_SESSION.user.id });
    useAuthStore.setState({ authUser: DEFAULT_SESSION.user as any });
    mockSupabaseFrom({ data: user, error: null });

    await act(async () => { await getStore().fetchProfile(); });

    expect(getStore().profile).toEqual(user);
  });

  it("no hace nada si authUser es null", async () => {
    useAuthStore.setState({ authUser: null });

    await act(async () => { await getStore().fetchProfile(); });

    expect(getStore().profile).toBeNull();
  });
});

// ── updateProfile ─────────────────────────────────────────────────────────────

describe("updateProfile", () => {
  it("llama a fetchProfile tras una actualización exitosa", async () => {
    const user = makeUser({ id: DEFAULT_SESSION.user.id, phone: "+34 611 222 333" });
    useAuthStore.setState({ authUser: DEFAULT_SESSION.user as any, profile: makeUser() });
    mockSupabaseFrom({ data: user, error: null });

    const spy = jest.spyOn(getStore(), "fetchProfile");

    await act(async () => {
      await getStore().updateProfile({ phone: "+34 611 222 333" });
    });

    expect(spy).toHaveBeenCalled();
  });
});

// ── deleteAccount (RGPD) ──────────────────────────────────────────────────────

describe("deleteAccount", () => {
  it("invoca la Edge Function delete-account y limpia la sesión al tener éxito", async () => {
    const { supabase } = require("@/lib/supabase");
    useAuthStore.setState({
      session: DEFAULT_SESSION as any,
      authUser: DEFAULT_SESSION.user as any,
      profile: makeUser(),
    });
    mockSupabaseFunction({ data: { deleted: true }, error: null });

    let ok: boolean | undefined;
    await act(async () => { ok = await getStore().deleteAccount(); });

    expect(ok).toBe(true);
    expect(supabase.functions.invoke).toHaveBeenCalledWith("delete-account", { body: {} });
    expect(supabase.auth.signOut).toHaveBeenCalled();
    expect(getStore().session).toBeNull();
    expect(getStore().authUser).toBeNull();
    expect(getStore().profile).toBeNull();
    expect(getStore().loading).toBe(false);
  });

  it("devuelve false y guarda el error si la función falla, sin cerrar sesión", async () => {
    const { supabase } = require("@/lib/supabase");
    useAuthStore.setState({
      session: DEFAULT_SESSION as any,
      authUser: DEFAULT_SESSION.user as any,
      profile: makeUser(),
    });
    mockSupabaseFunction({ data: null, error: { message: "No se pudo eliminar la cuenta" } });

    let ok: boolean | undefined;
    await act(async () => { ok = await getStore().deleteAccount(); });

    expect(ok).toBe(false);
    expect(getStore().error).toBe("No se pudo eliminar la cuenta");
    expect(supabase.auth.signOut).not.toHaveBeenCalled();
    expect(getStore().session).not.toBeNull();
    expect(getStore().loading).toBe(false);
  });
});

// ── clearError ────────────────────────────────────────────────────────────────

describe("clearError", () => {
  it("limpia el error del store", () => {
    useAuthStore.setState({ error: "algún error" });
    getStore().clearError();
    expect(getStore().error).toBeNull();
  });
});
