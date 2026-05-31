/**
 * Tests unitarios: useDashboard hook
 * Cubre: métricas derivadas, expiringPolicies, upcomingReminders
 */

import { renderHook } from "@testing-library/react-native";
import { usePoliciesStore }  from "@/store/policies.store";
import { useClaimsStore }    from "@/store/claims.store";
import { useRemindersStore } from "@/store/reminders.store";
import {
  makePolicy, makeClaim, makeReminder,
  makeExpiringPolicy, makeExpiredPolicy,
} from "@/__mocks__/factories";

jest.mock("@/lib/supabase");

// Reset de todos los stores antes de cada test
beforeEach(() => {
  usePoliciesStore.setState({ policies: [], selectedPolicy: null, loading: false, error: null });
  useClaimsStore.setState({ claims: [], selectedClaim: null, loading: false, error: null });
  useRemindersStore.setState({ reminders: [], loading: false, error: null });
});

import { useDashboard } from "@/hooks/useDashboard";

// ── metrics ───────────────────────────────────────────────────────────────────

describe("metrics", () => {
  it("cuenta pólizas activas y vencidas correctamente", () => {
    usePoliciesStore.setState({
      policies: [
        makePolicy({ status: "active" }),
        makePolicy({ status: "active" }),
        makeExpiredPolicy(),
        makePolicy({ status: "cancelled" }),
      ],
    } as any);

    const { result } = renderHook(() => useDashboard());

    expect(result.current.metrics.totalPolicies).toBe(4);
    expect(result.current.metrics.activePolicies).toBe(2);
    expect(result.current.metrics.expiredPolicies).toBe(1);
  });

  it("cuenta siniestros abiertos correctamente", () => {
    useClaimsStore.setState({
      claims: [
        makeClaim({ status: "draft" }),
        makeClaim({ status: "submitted" }),
        makeClaim({ status: "closed" }),
        makeClaim({ status: "rejected" }),
      ],
    } as any);

    const { result } = renderHook(() => useDashboard());

    expect(result.current.metrics.totalClaims).toBe(4);
    expect(result.current.metrics.openClaims).toBe(2); // draft + submitted
  });

  it("cuenta recordatorios pendientes", () => {
    useRemindersStore.setState({
      reminders: [
        makeReminder({ status: "pending" }),
        makeReminder({ status: "pending" }),
        makeReminder({ status: "sent" }),
        makeReminder({ status: "cancelled" }),
      ],
    } as any);

    const { result } = renderHook(() => useDashboard());

    expect(result.current.metrics.pendingReminders).toBe(2);
  });

  it("devuelve ceros con stores vacíos", () => {
    const { result } = renderHook(() => useDashboard());
    const m = result.current.metrics;
    expect(m.totalPolicies).toBe(0);
    expect(m.activePolicies).toBe(0);
    expect(m.openClaims).toBe(0);
    expect(m.pendingReminders).toBe(0);
  });
});

// ── expiringPolicies ──────────────────────────────────────────────────────────

describe("expiringPolicies", () => {
  it("incluye solo pólizas activas que vencen en ≤ 60 días", () => {
    usePoliciesStore.setState({
      policies: [
        makeExpiringPolicy(5),   // critical
        makeExpiringPolicy(25),  // warning
        makeExpiringPolicy(55),  // notice
        makeExpiringPolicy(90),  // fuera del rango
        makeExpiredPolicy(),
      ],
    } as any);

    const { result } = renderHook(() => useDashboard());

    expect(result.current.expiringPolicies).toHaveLength(3);
  });

  it("asigna urgencia 'critical' a pólizas con ≤ 7 días", () => {
    usePoliciesStore.setState({ policies: [makeExpiringPolicy(3)] } as any);

    const { result } = renderHook(() => useDashboard());

    expect(result.current.expiringPolicies[0].urgency).toBe("critical");
  });

  it("asigna urgencia 'warning' entre 8 y 30 días", () => {
    usePoliciesStore.setState({ policies: [makeExpiringPolicy(20)] } as any);

    const { result } = renderHook(() => useDashboard());

    expect(result.current.expiringPolicies[0].urgency).toBe("warning");
  });

  it("asigna urgencia 'notice' entre 31 y 60 días", () => {
    usePoliciesStore.setState({ policies: [makeExpiringPolicy(45)] } as any);

    const { result } = renderHook(() => useDashboard());

    expect(result.current.expiringPolicies[0].urgency).toBe("notice");
  });

  it("ordena por días restantes ascendente", () => {
    usePoliciesStore.setState({
      policies: [makeExpiringPolicy(50), makeExpiringPolicy(5), makeExpiringPolicy(20)],
    } as any);

    const { result }  = renderHook(() => useDashboard());
    const daysLeft    = result.current.expiringPolicies.map((e) => e.daysLeft);

    expect(daysLeft).toEqual([...daysLeft].sort((a, b) => a - b));
  });

  it("no incluye pólizas ya vencidas", () => {
    usePoliciesStore.setState({ policies: [makeExpiredPolicy()] } as any);

    const { result } = renderHook(() => useDashboard());

    expect(result.current.expiringPolicies).toHaveLength(0);
  });
});

// ── upcomingReminders ─────────────────────────────────────────────────────────

describe("upcomingReminders", () => {
  it("incluye solo reminders pendientes dentro de los próximos 65 días", () => {
    const soon = makeReminder({ status: "pending" }); // scheduled_at = +30d por factory
    const far  = makeReminder({
      status: "pending",
      scheduled_at: new Date(Date.now() + 90 * 86400000).toISOString(),
    });
    const sent = makeReminder({ status: "sent" });

    useRemindersStore.setState({ reminders: [soon, far, sent] } as any);

    const { result } = renderHook(() => useDashboard());

    expect(result.current.upcomingReminders).toHaveLength(1);
  });

  it("devuelve máximo 5 recordatorios", () => {
    const reminders = Array.from({ length: 10 }, (_, i) =>
      makeReminder({
        status: "pending",
        scheduled_at: new Date(Date.now() + (i + 1) * 86400000).toISOString(),
      })
    );
    useRemindersStore.setState({ reminders } as any);

    const { result } = renderHook(() => useDashboard());

    expect(result.current.upcomingReminders.length).toBeLessThanOrEqual(5);
  });

  it("enriquece con el nombre de la póliza", () => {
    const policy   = makePolicy({ id: "pol-1", insurer_name: "Mapfre", policy_number: "A-001" });
    const reminder = makeReminder({ policy_id: "pol-1" });

    usePoliciesStore.setState({ policies: [policy] } as any);
    useRemindersStore.setState({ reminders: [reminder] } as any);

    const { result } = renderHook(() => useDashboard());

    expect(result.current.upcomingReminders[0].policyName).toContain("Mapfre");
  });
});
