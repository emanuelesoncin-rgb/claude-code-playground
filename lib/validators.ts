import { z } from "zod";

export const PolicySchema = z.object({
  policy_type:     z.enum(["auto", "home", "life", "health", "travel", "other"]),
  insurer_name:    z.string().min(2, "Nombre de aseguradora requerido"),
  policy_number:   z.string().min(1, "Número de póliza requerido"),
  status:          z.enum(["active", "expired", "cancelled", "pending"]).default("active"),
  start_date:      z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Formato de fecha: YYYY-MM-DD"),
  end_date:        z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Formato de fecha: YYYY-MM-DD"),
  premium_amount:  z.number().positive().nullable().optional(),
  currency:        z.string().length(3).default("EUR"),
  coverage_amount: z.number().positive().nullable().optional(),
  notes:           z.string().max(1000).nullable().optional(),
}).refine((d) => d.end_date > d.start_date, {
  message: "La fecha de vencimiento debe ser posterior a la de inicio",
  path:    ["end_date"],
});

export const ClaimSchema = z.object({
  policy_id:      z.string().uuid("Selecciona una póliza"),
  incident_date:  z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  description:    z.string().min(10, "Describe el siniestro (mínimo 10 caracteres)"),
  claimed_amount: z.number().positive().nullable().optional(),
  currency:       z.string().length(3).default("EUR"),
});

export type PolicyFormData = z.infer<typeof PolicySchema>;
export type ClaimFormData  = z.infer<typeof ClaimSchema>;
