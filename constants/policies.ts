import type { PolicyType, PolicyStatus } from "@/types/database";

export const POLICY_TYPE_LABELS: Record<PolicyType, string> = {
  auto:    "Automóvil",
  home:    "Hogar",
  life:    "Vida",
  health:  "Salud",
  travel:  "Viaje",
  other:   "Otro",
};

export const POLICY_TYPE_ICONS: Record<PolicyType, string> = {
  auto:   "🚗",
  home:   "🏠",
  life:   "❤️",
  health: "🏥",
  travel: "✈️",
  other:  "📋",
};

export const POLICY_STATUS_LABELS: Record<PolicyStatus, string> = {
  active:    "Activa",
  expired:   "Vencida",
  cancelled: "Cancelada",
  pending:   "Pendiente",
};

export const POLICY_STATUS_COLORS: Record<PolicyStatus, string> = {
  active:    "#16a34a",
  expired:   "#9ca3af",
  cancelled: "#dc2626",
  pending:   "#d97706",
};

export const CURRENCIES = ["EUR", "USD", "GBP"] as const;

export const POLICY_TYPES = Object.keys(POLICY_TYPE_LABELS) as PolicyType[];
export const POLICY_STATUSES = Object.keys(POLICY_STATUS_LABELS) as PolicyStatus[];
