/**
 * useAuth — hook central de autenticación.
 *
 * Envuelve useAuthStore añadiendo:
 *  - Estado derivado de conveniencia (isAuthenticated, isLoading)
 *  - Acción de recuperación de contraseña
 *  - Acción de cambio de contraseña (tras magic link)
 *  - Suscripción al evento onAuthStateChange de Supabase
 */

import { useCallback } from "react";
import { useAuthStore } from "@/store/auth.store";
import { supabase } from "@/lib/supabase";

export interface UseAuthReturn {
  // Estado
  isAuthenticated: boolean;
  isLoading:       boolean;
  profile:         ReturnType<typeof useAuthStore.getState>["profile"];
  authUser:        ReturnType<typeof useAuthStore.getState>["authUser"];
  error:           string | null;

  // Acciones base (del store)
  signIn:       (email: string, password: string) => Promise<void>;
  signUp:       (email: string, password: string, fullName: string) => Promise<void>;
  signOut:      () => Promise<void>;
  clearError:   () => void;

  // Acciones extendidas
  sendPasswordReset:  (email: string) => Promise<{ ok: boolean; message: string }>;
  updatePassword:     (newPassword: string) => Promise<{ ok: boolean; message: string }>;
  resendConfirmation: (email: string) => Promise<{ ok: boolean; message: string }>;
}

export function useAuth(): UseAuthReturn {
  const store = useAuthStore();

  const sendPasswordReset = useCallback(
    async (email: string): Promise<{ ok: boolean; message: string }> => {
      const { error } = await supabase.auth.resetPasswordForEmail(
        email.trim().toLowerCase(),
        { redirectTo: "segurosmart://reset-password" }
      );
      if (error) return { ok: false, message: error.message };
      return { ok: true, message: "Te hemos enviado un email con el enlace de recuperación." };
    },
    []
  );

  const updatePassword = useCallback(
    async (newPassword: string): Promise<{ ok: boolean; message: string }> => {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) return { ok: false, message: error.message };
      return { ok: true, message: "Contraseña actualizada correctamente." };
    },
    []
  );

  const resendConfirmation = useCallback(
    async (email: string): Promise<{ ok: boolean; message: string }> => {
      const { error } = await supabase.auth.resend({
        type:  "signup",
        email: email.trim().toLowerCase(),
      });
      if (error) return { ok: false, message: error.message };
      return { ok: true, message: "Email de confirmación reenviado." };
    },
    []
  );

  return {
    isAuthenticated:    !!store.session,
    isLoading:          store.loading,
    profile:            store.profile,
    authUser:           store.authUser,
    error:              store.error,
    signIn:             store.signIn,
    signUp:             store.signUp,
    signOut:            store.signOut,
    clearError:         store.clearError,
    sendPasswordReset,
    updatePassword,
    resendConfirmation,
  };
}
