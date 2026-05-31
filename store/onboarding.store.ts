/**
 * Onboarding Store — Zustand + AsyncStorage
 *
 * Responsabilidades:
 *  - Leer/escribir el flag "onboarding completado" en AsyncStorage
 *  - Guardar el tipo de perfil (individual / familia) elegido durante el onboarding
 *  - Exponer acciones: completeOnboarding, skipOnboarding, setProfileType
 *
 * El root layout llama a initialize() una vez al arrancar.
 * Si hasCompletedOnboarding === false → redirige a /onboarding
 */

import { create } from "zustand";
import AsyncStorage from "@react-native-async-storage/async-storage";

export type ProfileType = "individual" | "family";

const STORAGE_KEY_DONE    = "@segurosmart:onboarding_done";
const STORAGE_KEY_PROFILE = "@segurosmart:profile_type";

interface OnboardingState {
  hasCompletedOnboarding: boolean | null;   // null = aún cargando
  profileType:            ProfileType | null;
  loading:                boolean;

  initialize:          () => Promise<void>;
  completeOnboarding:  () => Promise<void>;
  skipOnboarding:      () => Promise<void>;
  setProfileType:      (type: ProfileType) => void;
  resetOnboarding:     () => Promise<void>;   // para testing / debug
}

export const useOnboardingStore = create<OnboardingState>((set) => ({
  hasCompletedOnboarding: null,
  profileType:            null,
  loading:                true,

  initialize: async () => {
    set({ loading: true });
    const [done, profileType] = await Promise.all([
      AsyncStorage.getItem(STORAGE_KEY_DONE),
      AsyncStorage.getItem(STORAGE_KEY_PROFILE),
    ]);
    set({
      hasCompletedOnboarding: done === "true",
      profileType:            (profileType as ProfileType) ?? null,
      loading:                false,
    });
  },

  completeOnboarding: async () => {
    await AsyncStorage.setItem(STORAGE_KEY_DONE, "true");
    set({ hasCompletedOnboarding: true });
  },

  skipOnboarding: async () => {
    await AsyncStorage.setItem(STORAGE_KEY_DONE, "true");
    set({ hasCompletedOnboarding: true });
  },

  setProfileType: (type) => {
    AsyncStorage.setItem(STORAGE_KEY_PROFILE, type);
    set({ profileType: type });
  },

  resetOnboarding: async () => {
    await Promise.all([
      AsyncStorage.removeItem(STORAGE_KEY_DONE),
      AsyncStorage.removeItem(STORAGE_KEY_PROFILE),
    ]);
    set({ hasCompletedOnboarding: false, profileType: null });
  },
}));
