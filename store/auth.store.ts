/**
 * Auth Store — Zustand
 *
 * Estado global de sesión. Se inicializa una sola vez en el root layout.
 * El store reacciona a todos los eventos de Supabase Auth:
 *   SIGNED_IN, SIGNED_OUT, TOKEN_REFRESHED, USER_UPDATED, PASSWORD_RECOVERY
 */

import { create } from "zustand";
import type { Session, User as SupabaseUser } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import type { User } from "@/types/database";

interface AuthState {
  session:   Session | null;
  authUser:  SupabaseUser | null;
  profile:   User | null;
  loading:   boolean;
  error:     string | null;

  initialize:    () => Promise<void>;
  signIn:        (email: string, password: string) => Promise<void>;
  signUp:        (email: string, password: string, fullName: string) => Promise<void>;
  signOut:       () => Promise<void>;
  deleteAccount: () => Promise<boolean>;
  fetchProfile:  () => Promise<void>;
  updateProfile: (data: Partial<Pick<User, "full_name" | "phone" | "address" | "date_of_birth">>) => Promise<void>;
  clearError:    () => void;
}

let authListenerRegistered = false;

export const useAuthStore = create<AuthState>((set, get) => ({
  session:  null,
  authUser: null,
  profile:  null,
  loading:  true,   // true inicialmente para evitar flash de pantalla auth
  error:    null,

  // ── initialize ────────────────────────────────────────────────────────────
  initialize: async () => {
    // Solo registrar el listener una vez aunque initialize se llame varias veces
    if (!authListenerRegistered) {
      authListenerRegistered = true;

      supabase.auth.onAuthStateChange((event, session) => {
        set({ session, authUser: session?.user ?? null });

        if (session && event !== "PASSWORD_RECOVERY") {
          get().fetchProfile();
        }
        if (!session) {
          set({ profile: null });
        }
      });
    }

    // Carga la sesión persistida en SecureStore
    const { data: { session }, error } = await supabase.auth.getSession();
    if (error) console.warn("getSession error:", error.message);

    set({ session, authUser: session?.user ?? null, loading: false });
    if (session) await get().fetchProfile();
  },

  // ── signIn ────────────────────────────────────────────────────────────────
  signIn: async (email, password) => {
    set({ loading: true, error: null });
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    set({ loading: false });

    if (error) {
      // Mensajes en español más claros que los de Supabase por defecto
      const msg = translateAuthError(error.message);
      set({ error: msg });
    }
  },

  // ── signUp ────────────────────────────────────────────────────────────────
  signUp: async (email, password, fullName) => {
    set({ loading: true, error: null });
    const { data, error } = await supabase.auth.signUp({ email, password });

    if (error) {
      set({ error: translateAuthError(error.message), loading: false });
      return;
    }

    // Crear perfil de usuario con consentimiento GDPR
    if (data.user) {
      const { error: profileError } = await supabase.from("users").insert({
        id:              data.user.id,
        full_name:       fullName,
        email,
        gdpr_consent:    true,
        gdpr_consent_at: new Date().toISOString(),
      });

      if (profileError) {
        console.warn("Error creando perfil:", profileError.message);
      }
    }

    set({ loading: false });
  },

  // ── signOut ───────────────────────────────────────────────────────────────
  signOut: async () => {
    set({ loading: true });
    await supabase.auth.signOut();
    set({ session: null, authUser: null, profile: null, loading: false, error: null });
  },

  // ── deleteAccount (RGPD — derecho al olvido) ──────────────────────────────
  deleteAccount: async () => {
    set({ loading: true, error: null });

    // La Edge Function borra Storage + usuario (CASCADE elimina el resto de datos).
    const { error } = await supabase.functions.invoke("delete-account", { body: {} });

    if (error) {
      set({ error: error.message, loading: false });
      return false;
    }

    // La sesión ya no es válida; limpiamos el estado local.
    await supabase.auth.signOut();
    set({ session: null, authUser: null, profile: null, loading: false, error: null });
    return true;
  },

  // ── fetchProfile ──────────────────────────────────────────────────────────
  fetchProfile: async () => {
    const { authUser } = get();
    if (!authUser) return;

    const { data, error } = await supabase
      .from("users")
      .select("*")
      .eq("id", authUser.id)
      .single();

    if (!error && data) set({ profile: data });
    else if (error?.code !== "PGRST116") {
      // PGRST116 = no rows found (perfil aún no creado)
      console.warn("fetchProfile error:", error?.message);
    }
  },

  // ── updateProfile ─────────────────────────────────────────────────────────
  updateProfile: async (data) => {
    const { authUser } = get();
    if (!authUser) return;

    set({ loading: true, error: null });
    const { error } = await supabase
      .from("users")
      .update(data)
      .eq("id", authUser.id);

    if (error) set({ error: error.message });
    else await get().fetchProfile();

    set({ loading: false });
  },

  clearError: () => set({ error: null }),
}));

// ── Traducciones de errores de Supabase ───────────────────────────────────────

function translateAuthError(message: string): string {
  const map: Record<string, string> = {
    "Invalid login credentials":            "Email o contraseña incorrectos.",
    "Email not confirmed":                  "Confirma tu email antes de iniciar sesión.",
    "User already registered":              "Ya existe una cuenta con ese email.",
    "Password should be at least 6 characters": "La contraseña debe tener al menos 6 caracteres.",
    "Email rate limit exceeded":            "Demasiados intentos. Espera unos minutos.",
    "Too many requests":                    "Demasiadas solicitudes. Espera un momento.",
    "User not found":                       "No existe ninguna cuenta con ese email.",
    "signup_disabled":                      "El registro está temporalmente desactivado.",
  };

  for (const [key, translation] of Object.entries(map)) {
    if (message.toLowerCase().includes(key.toLowerCase())) return translation;
  }

  return message; // fallback: mensaje original
}
