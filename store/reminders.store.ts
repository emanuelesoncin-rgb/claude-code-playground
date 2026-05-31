/**
 * Reminders Store — Zustand
 *
 * Lee los reminders de la BD (solo lectura para el usuario),
 * permite cancelar uno (opt-out) y sincroniza con las notificaciones
 * locales de Expo para que lleguen aunque la app esté cerrada.
 */

import { create } from "zustand";
import { supabase } from "@/lib/supabase";
import { scheduleLocalReminder } from "@/lib/notifications";
import * as Notifications from "expo-notifications";
import type { Reminder } from "@/types/database";

interface RemindersState {
  reminders:   Reminder[];
  loading:     boolean;
  error:       string | null;

  fetchReminders:   () => Promise<void>;
  cancelReminder:   (id: string) => Promise<void>;
  syncLocalAlarms:  () => Promise<void>;   // programa notificaciones locales
  clearError:       () => void;
}

export const useRemindersStore = create<RemindersState>((set, get) => ({
  reminders: [],
  loading:   false,
  error:     null,

  fetchReminders: async () => {
    set({ loading: true, error: null });
    const { data, error } = await supabase
      .from("reminders")
      .select("*, policies(insurer_name, end_date, policy_number)")
      .order("scheduled_at", { ascending: true });

    if (error) set({ error: error.message });
    else set({ reminders: (data as Reminder[]) ?? [] });
    set({ loading: false });
  },

  cancelReminder: async (id) => {
    const { error } = await supabase
      .from("reminders")
      .update({ status: "cancelled" })
      .eq("id", id);

    if (error) { set({ error: error.message }); return; }

    set((s) => ({
      reminders: s.reminders.map((r) => r.id === id ? { ...r, status: "cancelled" as const } : r),
    }));
  },

  syncLocalAlarms: async () => {
    const { reminders } = get();

    // Cancelar todas las notificaciones locales previas para evitar duplicados
    await Notifications.cancelAllScheduledNotificationsAsync();

    const pending = reminders.filter(
      (r) => r.status === "pending" && r.channel === "email"
    );

    for (const reminder of pending) {
      const policy = (reminder as any).policies;
      if (!policy?.end_date) continue;

      const expiryDate = new Date(policy.end_date);
      const daysBefore = Number(reminder.days_before);

      // Solo programar si la fecha futura es válida
      const triggerDate = new Date(expiryDate);
      triggerDate.setDate(triggerDate.getDate() - daysBefore);
      triggerDate.setHours(9, 0, 0, 0);

      if (triggerDate > new Date()) {
        await scheduleLocalReminder(
          reminder.policy_id,
          policy.insurer_name ?? "tu seguro",
          daysBefore,
          expiryDate
        );
      }
    }
  },

  clearError: () => set({ error: null }),
}));
