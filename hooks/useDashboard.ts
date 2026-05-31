/**
 * useDashboard — datos calculados para el dashboard.
 * Agrega pólizas, siniestros y reminders en métricas listas para renderizar.
 */

import { useMemo } from "react";
import { differenceInDays, parseISO, isAfter, isBefore, startOfDay } from "date-fns";
import { usePoliciesStore }  from "@/store/policies.store";
import { useClaimsStore }    from "@/store/claims.store";
import { useRemindersStore } from "@/store/reminders.store";
import type { Policy, Reminder } from "@/types/database";

export interface DashboardMetrics {
  totalPolicies:    number;
  activePolicies:   number;
  expiredPolicies:  number;
  totalClaims:      number;
  openClaims:       number;
  pendingReminders: number;
}

export interface ExpiringPolicy {
  policy:    Policy;
  daysLeft:  number;
  urgency:   "critical" | "warning" | "notice";   // ≤7, ≤30, ≤60
}

export interface UpcomingReminder {
  reminder:    Reminder;
  policyName:  string;
  daysLeft:    number;
}

export function useDashboard() {
  const policies  = usePoliciesStore((s) => s.policies);
  const claims    = useClaimsStore((s) => s.claims);
  const reminders = useRemindersStore((s) => s.reminders);

  const today = startOfDay(new Date());

  const metrics: DashboardMetrics = useMemo(() => ({
    totalPolicies:    policies.length,
    activePolicies:   policies.filter((p) => p.status === "active").length,
    expiredPolicies:  policies.filter((p) => p.status === "expired").length,
    totalClaims:      claims.length,
    openClaims:       claims.filter((c) => !["closed", "rejected"].includes(c.status)).length,
    pendingReminders: reminders.filter((r) => r.status === "pending").length,
  }), [policies, claims, reminders]);

  const expiringPolicies: ExpiringPolicy[] = useMemo(() => {
    return policies
      .filter((p) => p.status === "active")
      .map((p) => ({ policy: p, daysLeft: differenceInDays(parseISO(p.end_date), today) }))
      .filter(({ daysLeft }) => daysLeft >= 0 && daysLeft <= 60)
      .sort((a, b) => a.daysLeft - b.daysLeft)
      .map(({ policy, daysLeft }) => ({
        policy,
        daysLeft,
        urgency: daysLeft <= 7 ? "critical" : daysLeft <= 30 ? "warning" : "notice",
      }));
  }, [policies]);

  const upcomingReminders: UpcomingReminder[] = useMemo(() => {
    return reminders
      .filter((r) => r.status === "pending")
      .map((r) => {
        const policy    = policies.find((p) => p.id === r.policy_id);
        const daysLeft  = differenceInDays(parseISO(r.scheduled_at), today);
        return {
          reminder:   r,
          policyName: policy ? `${policy.insurer_name} · ${policy.policy_number}` : "Póliza desconocida",
          daysLeft:   Math.max(0, daysLeft),
        };
      })
      .filter(({ daysLeft }) => daysLeft <= 65)
      .sort((a, b) => a.daysLeft - b.daysLeft)
      .slice(0, 5);
  }, [reminders, policies]);

  return { metrics, expiringPolicies, upcomingReminders };
}
