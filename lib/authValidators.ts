/**
 * Validadores de formularios de autenticación.
 * Independientes de Zod para no añadir runtime al bundle auth.
 */

export interface FieldErrors {
  [field: string]: string;
}

// ── Login ─────────────────────────────────────────────────────────────────────

export function validateSignIn(email: string, password: string): FieldErrors {
  const errors: FieldErrors = {};
  if (!email.trim())            errors.email    = "El email es obligatorio.";
  else if (!isValidEmail(email)) errors.email   = "Introduce un email válido.";
  if (!password)                errors.password = "La contraseña es obligatoria.";
  return errors;
}

// ── Registro ──────────────────────────────────────────────────────────────────

export function validateSignUp(
  fullName:   string,
  email:      string,
  password:   string,
  confirm:    string,
  gdprAccepted: boolean
): FieldErrors {
  const errors: FieldErrors = {};
  if (!fullName.trim() || fullName.trim().length < 2)
    errors.fullName = "Introduce tu nombre completo (mín. 2 caracteres).";
  if (!email.trim())             errors.email    = "El email es obligatorio.";
  else if (!isValidEmail(email)) errors.email    = "Introduce un email válido.";
  if (password.length < 8)       errors.password = "La contraseña debe tener al menos 8 caracteres.";
  if (password !== confirm)      errors.confirm  = "Las contraseñas no coinciden.";
  if (!gdprAccepted)             errors.gdpr     = "Debes aceptar la política de privacidad para continuar.";
  return errors;
}

// ── Recuperación ──────────────────────────────────────────────────────────────

export function validateForgotPassword(email: string): FieldErrors {
  const errors: FieldErrors = {};
  if (!email.trim())            errors.email = "Introduce tu email.";
  else if (!isValidEmail(email)) errors.email = "Introduce un email válido.";
  return errors;
}

// ── Reset password ────────────────────────────────────────────────────────────

export function validateResetPassword(password: string, confirm: string): FieldErrors {
  const errors: FieldErrors = {};
  if (password.length < 8)  errors.password = "La contraseña debe tener al menos 8 caracteres.";
  if (password !== confirm) errors.confirm  = "Las contraseñas no coinciden.";
  return errors;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function hasErrors(errors: FieldErrors): boolean {
  return Object.keys(errors).length > 0;
}
