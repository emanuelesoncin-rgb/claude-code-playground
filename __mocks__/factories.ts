/**
 * Factories — constructores de datos de prueba tipados.
 * Cada factory acepta overrides parciales.
 */

import type { User, Policy, Claim, Document, Reminder } from "@/types/database";

let _seq = 1;
const seq = () => String(_seq++);

export function makeUser(overrides: Partial<User> = {}): User {
  return {
    id:                          `user-${seq()}`,
    full_name:                   "Ana García",
    email:                       "ana@test.com",
    phone:                       "+34 600 000 001",
    date_of_birth:               "1990-05-15",
    address:                     "Calle Mayor 1, Madrid",
    gdpr_consent:                true,
    gdpr_consent_at:             "2024-01-01T10:00:00Z",
    data_deletion_requested_at:  null,
    created_at:                  "2024-01-01T10:00:00Z",
    updated_at:                  "2024-01-01T10:00:00Z",
    ...overrides,
  };
}

export function makePolicy(overrides: Partial<Policy> = {}): Policy {
  const id = `policy-${seq()}`;
  return {
    id,
    user_id:         "user-1",
    policy_type:     "auto",
    insurer_name:    "Mapfre",
    policy_number:   `AUTO-2024-${id}`,
    status:          "active",
    start_date:      "2024-01-01",
    end_date:        "2025-01-01",
    premium_amount:  450,
    currency:        "EUR",
    coverage_amount: 30000,
    notes:           null,
    coverages:       null,
    created_at:      "2024-01-01T10:00:00Z",
    updated_at:      "2024-01-01T10:00:00Z",
    ...overrides,
  };
}

export function makeExpiredPolicy(overrides: Partial<Policy> = {}): Policy {
  return makePolicy({ status: "expired", end_date: "2023-01-01", ...overrides });
}

export function makeExpiringPolicy(daysLeft: number, overrides: Partial<Policy> = {}): Policy {
  const d = new Date();
  d.setDate(d.getDate() + daysLeft);
  return makePolicy({ end_date: d.toISOString().slice(0, 10), ...overrides });
}

export function makeClaim(overrides: Partial<Claim> = {}): Claim {
  return {
    id:               `claim-${seq()}`,
    user_id:          "user-1",
    policy_id:        "policy-1",
    status:           "draft",
    incident_date:    "2024-06-15",
    description:      "Accidente de tráfico en la A-6 a la altura del km 25.",
    claimed_amount:   2500,
    approved_amount:  null,
    currency:         "EUR",
    insurer_ref:      null,
    resolution_notes: null,
    resolved_at:      null,
    created_at:       "2024-06-15T12:00:00Z",
    updated_at:       "2024-06-15T12:00:00Z",
    ...overrides,
  };
}

export function makeDocument(overrides: Partial<Document> = {}): Document {
  const id = `doc-${seq()}`;
  return {
    id,
    user_id:         "user-1",
    policy_id:       "policy-1",
    document_type:   "policy_contract",
    file_name:       "poliza-mapfre-2024.pdf",
    storage_path:    `user-1/policy-1/${id}.pdf`,
    mime_type:       "application/pdf",
    file_size_bytes: 204800,
    uploaded_at:     "2024-01-01T10:00:00Z",
    created_at:      "2024-01-01T10:00:00Z",
    updated_at:      "2024-01-01T10:00:00Z",
    ...overrides,
  };
}

export function makeReminder(overrides: Partial<Reminder> = {}): Reminder {
  const future = new Date();
  future.setDate(future.getDate() + 30);
  return {
    id:            `reminder-${seq()}`,
    user_id:       "user-1",
    policy_id:     "policy-1",
    days_before:   "30",
    channel:       "email",
    status:        "pending",
    scheduled_at:  future.toISOString(),
    sent_at:       null,
    error_message: null,
    created_at:    "2024-01-01T10:00:00Z",
    updated_at:    "2024-01-01T10:00:00Z",
    ...overrides,
  };
}
