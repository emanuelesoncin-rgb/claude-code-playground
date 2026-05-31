/**
 * Tipos TypeScript espejo del schema de Supabase.
 * Generado a mano; puedes reemplazarlo con `supabase gen types typescript`.
 */

// ─── Enums ────────────────────────────────────────────────────────────────────

export type PolicyStatus = "active" | "expired" | "cancelled" | "pending";
export type PolicyType   = "auto" | "home" | "life" | "health" | "travel" | "other";

export type DocumentType =
  | "policy_contract"
  | "receipt"
  | "certificate"
  | "claim_form"
  | "id_document"
  | "other";

export type ClaimStatus =
  | "draft"
  | "submitted"
  | "under_review"
  | "approved"
  | "rejected"
  | "closed";

export type ReminderChannel    = "email" | "push" | "sms";
export type ReminderStatus     = "pending" | "sent" | "failed" | "cancelled";
export type ReminderDaysBefore = "60" | "30" | "7";

// ─── Entidades ────────────────────────────────────────────────────────────────

export interface User {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  date_of_birth: string | null;   // ISO date string
  address: string | null;
  gdpr_consent: boolean;
  gdpr_consent_at: string | null; // ISO timestamp
  data_deletion_requested_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Policy {
  id: string;
  user_id: string;
  policy_type: PolicyType;
  insurer_name: string;
  policy_number: string;
  status: PolicyStatus;
  start_date: string;   // ISO date string
  end_date: string;     // ISO date string
  premium_amount: number | null;
  currency: string;
  coverage_amount: number | null;
  notes: string | null;
  coverages: PolicyCoverages | null;   // análisis IA (Edge Function analyze-policy); null hasta analizar
  created_at: string;
  updated_at: string;
}

// ─── Análisis IA de pólizas ───────────────────────────────────────────────────
// Resultado que la Edge Function `analyze-policy` guarda en policies.coverages (JSONB).

export interface PolicyCoverageItem {
  nombre: string;
  detalle?: string;
}

export interface PolicyLimitItem {
  concepto: string;
  valor: string;
}

export interface PolicyCoverages {
  coberturas: PolicyCoverageItem[];
  exclusiones: string[];
  limites_franquicias: PolicyLimitItem[];
  fecha_vencimiento: string | null;   // ISO date YYYY-MM-DD extraída del documento
  resumen: string;
  analizado_en: string;               // ISO timestamp del análisis
  modelo: string;                     // modelo de Claude usado
  documento_id: string | null;        // documento analizado (null si proviene de la extracción al alta)
}

// ─── Extracción de campos al alta (Edge Function `extract-policy`) ─────────────
// Pre-rellena el formulario de "Nueva póliza" a partir del PDF/foto. No se persiste:
// el usuario revisa y corrige antes de guardar.

export interface ExtractedPolicyFields {
  insurer_name:    string | null;
  policy_type:     PolicyType | null;
  policy_number:   string | null;
  start_date:      string | null;     // ISO date YYYY-MM-DD
  end_date:        string | null;     // ISO date YYYY-MM-DD
  premium_amount:  number | null;
  currency:        string;            // EUR | USD | GBP (EUR por defecto)
  coverage_amount: number | null;
  coberturas:      PolicyCoverageItem[];
  exclusiones:     string[];
  resumen:         string;
}

export interface ExtractedPolicyResult {
  fields: ExtractedPolicyFields;
  modelo: string;                     // modelo de Claude usado en la extracción
}

export interface Document {
  id: string;
  user_id: string;
  policy_id: string | null;
  document_type: DocumentType;
  file_name: string;
  storage_path: string;
  mime_type: string | null;
  file_size_bytes: number | null;
  uploaded_at: string;
  created_at: string;
  updated_at: string;
}

export interface Claim {
  id: string;
  user_id: string;
  policy_id: string;
  status: ClaimStatus;
  incident_date: string;   // ISO date string
  description: string;
  claimed_amount: number | null;
  approved_amount: number | null;
  currency: string;
  insurer_ref: string | null;
  resolution_notes: string | null;
  resolved_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Reminder {
  id: string;
  user_id: string;
  policy_id: string;
  days_before: ReminderDaysBefore;
  channel: ReminderChannel;
  status: ReminderStatus;
  scheduled_at: string;
  sent_at: string | null;
  error_message: string | null;
  created_at: string;
  updated_at: string;
}

// ─── Tipos de formulario (omite campos generados por BD) ──────────────────────

export type NewPolicy = Omit<Policy, "id" | "user_id" | "created_at" | "updated_at" | "coverages">;
export type NewClaim  = Omit<Claim,  "id" | "user_id" | "created_at" | "updated_at" | "approved_amount" | "resolved_at" | "resolution_notes" | "insurer_ref">;
export type NewDocument = Omit<Document, "id" | "user_id" | "created_at" | "updated_at" | "uploaded_at">;

export type UpdatePolicy = Partial<NewPolicy> & { coverages?: PolicyCoverages | null };
export type UpdateClaim  = Partial<Pick<Claim, "status" | "description" | "claimed_amount" | "insurer_ref" | "resolution_notes">>;

// ─── Claim Router (recomendación IA de póliza) ────────────────────────────────
// Resultado que devuelve la Edge Function `route-claim`.

export type ClaimRouteConfidence = "alta" | "media" | "baja";

export interface ClaimRecommendation {
  policy_id:    string;
  motivo:       string;               // por qué esta póliza es la más adecuada
  confianza:    ClaimRouteConfidence;
  pasos:        string[];             // pasos para tramitar la reclamación
  advertencia?: string;               // aviso si la cobertura es dudosa
}

export interface ClaimRouteResult {
  recommendation: ClaimRecommendation;
  // Resumen de la póliza recomendada para mostrarla sin depender del store.
  policy: {
    id:            string;
    insurer_name:  string;
    policy_number: string;
    policy_type:   PolicyType;
  };
}

// ─── Supabase Database type (para createClient<Database>) ────────────────────

export interface Database {
  public: {
    Tables: {
      users: {
        Row:    User;
        Insert: Omit<User, "created_at" | "updated_at"> & { created_at?: string; updated_at?: string };
        Update: Partial<Omit<User, "id" | "created_at">>;
      };
      policies: {
        Row:    Policy;
        Insert: Omit<Policy, "id" | "created_at" | "updated_at" | "coverages"> & { id?: string; coverages?: PolicyCoverages | null };
        Update: Partial<Omit<Policy, "id" | "user_id" | "created_at">>;
      };
      documents: {
        Row:    Document;
        Insert: Omit<Document, "id" | "created_at" | "updated_at" | "uploaded_at"> & { id?: string };
        Update: Partial<Omit<Document, "id" | "user_id" | "created_at">>;
      };
      claims: {
        Row:    Claim;
        Insert: Omit<Claim, "id" | "created_at" | "updated_at"> & { id?: string };
        Update: Partial<Omit<Claim, "id" | "user_id" | "created_at">>;
      };
      reminders: {
        Row:    Reminder;
        Insert: Omit<Reminder, "id" | "created_at" | "updated_at"> & { id?: string };
        Update: Partial<Pick<Reminder, "status" | "sent_at" | "error_message">>;
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: {
      policy_status:        PolicyStatus;
      policy_type:          PolicyType;
      document_type:        DocumentType;
      claim_status:         ClaimStatus;
      reminder_channel:     ReminderChannel;
      reminder_status:      ReminderStatus;
      reminder_days_before: ReminderDaysBefore;
    };
  };
}
