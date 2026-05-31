import type { ClaimStatus } from "@/types/database";

export const CLAIM_STATUS_LABELS: Record<ClaimStatus, string> = {
  draft:        "Borrador",
  submitted:    "Enviado",
  under_review: "En revisión",
  approved:     "Aprobado",
  rejected:     "Rechazado",
  closed:       "Cerrado",
};

export const CLAIM_STATUS_COLORS: Record<ClaimStatus, string> = {
  draft:        "#9ca3af",
  submitted:    "#3b82f6",
  under_review: "#d97706",
  approved:     "#16a34a",
  rejected:     "#dc2626",
  closed:       "#6b7280",
};

export const CLAIM_STATUS_ICONS: Record<ClaimStatus, string> = {
  draft:        "📝",
  submitted:    "📤",
  under_review: "🔍",
  approved:     "✅",
  rejected:     "❌",
  closed:       "🔒",
};

/**
 * Orden lógico del timeline de estados.
 * "rejected" y "closed" son terminales desde cualquier punto.
 */
export const CLAIM_STATUS_TIMELINE: ClaimStatus[] = [
  "draft",
  "submitted",
  "under_review",
  "approved",
  "closed",
];

/** Transiciones permitidas desde cada estado */
export const CLAIM_STATUS_TRANSITIONS: Record<ClaimStatus, ClaimStatus[]> = {
  draft:        ["submitted", "closed"],
  submitted:    ["under_review", "rejected", "closed"],
  under_review: ["approved", "rejected", "closed"],
  approved:     ["closed"],
  rejected:     ["closed"],
  closed:       [],
};

export const CLAIM_STATUSES = Object.keys(CLAIM_STATUS_LABELS) as ClaimStatus[];
