/**
 * Tests unitarios: authValidators
 */

import {
  validateSignIn, validateSignUp,
  validateForgotPassword, validateResetPassword,
  hasErrors,
} from "@/lib/authValidators";

// ── validateSignIn ────────────────────────────────────────────────────────────

describe("validateSignIn", () => {
  it("sin errores con datos correctos", () => {
    const errors = validateSignIn("user@test.com", "password123");
    expect(hasErrors(errors)).toBe(false);
  });

  it("error si email está vacío", () => {
    const errors = validateSignIn("", "password");
    expect(errors.email).toBeTruthy();
  });

  it("error si email no tiene formato válido", () => {
    const errors = validateSignIn("no-es-email", "password");
    expect(errors.email).toBeTruthy();
  });

  it("error si contraseña está vacía", () => {
    const errors = validateSignIn("user@test.com", "");
    expect(errors.password).toBeTruthy();
  });

  it("acepta emails con subdominios", () => {
    const errors = validateSignIn("user@mail.empresa.com", "pass");
    expect(errors.email).toBeUndefined();
  });
});

// ── validateSignUp ────────────────────────────────────────────────────────────

describe("validateSignUp", () => {
  const valid = {
    fullName: "Ana García", email: "ana@test.com",
    password: "Segura123!", confirm: "Segura123!", gdpr: true,
  };

  it("sin errores con datos completos y correctos", () => {
    const errors = validateSignUp(valid.fullName, valid.email, valid.password, valid.confirm, valid.gdpr);
    expect(hasErrors(errors)).toBe(false);
  });

  it("error si nombre tiene menos de 2 caracteres", () => {
    const errors = validateSignUp("A", valid.email, valid.password, valid.confirm, true);
    expect(errors.fullName).toBeTruthy();
  });

  it("error si contraseña tiene menos de 8 caracteres", () => {
    const errors = validateSignUp(valid.fullName, valid.email, "short", "short", true);
    expect(errors.password).toBeTruthy();
  });

  it("error si las contraseñas no coinciden", () => {
    const errors = validateSignUp(valid.fullName, valid.email, "Pass1234!", "Pass5678!", true);
    expect(errors.confirm).toBeTruthy();
  });

  it("error si GDPR no está aceptado", () => {
    const errors = validateSignUp(valid.fullName, valid.email, valid.password, valid.confirm, false);
    expect(errors.gdpr).toBeTruthy();
  });

  it("puede tener múltiples errores simultáneos", () => {
    const errors = validateSignUp("", "bad-email", "short", "no-match", false);
    expect(Object.keys(errors).length).toBeGreaterThan(2);
  });
});

// ── validateForgotPassword ────────────────────────────────────────────────────

describe("validateForgotPassword", () => {
  it("sin errores con email válido", () => {
    const errors = validateForgotPassword("reset@test.com");
    expect(hasErrors(errors)).toBe(false);
  });

  it("error si email vacío", () => {
    const errors = validateForgotPassword("");
    expect(errors.email).toBeTruthy();
  });

  it("error si email inválido", () => {
    const errors = validateForgotPassword("@malformed");
    expect(errors.email).toBeTruthy();
  });
});

// ── validateResetPassword ─────────────────────────────────────────────────────

describe("validateResetPassword", () => {
  it("sin errores con contraseñas que coinciden y ≥ 8 chars", () => {
    const errors = validateResetPassword("Nueva1234!", "Nueva1234!");
    expect(hasErrors(errors)).toBe(false);
  });

  it("error si contraseña demasiado corta", () => {
    const errors = validateResetPassword("abc", "abc");
    expect(errors.password).toBeTruthy();
  });

  it("error si no coinciden", () => {
    const errors = validateResetPassword("Password1!", "Password2!");
    expect(errors.confirm).toBeTruthy();
  });
});

// ── hasErrors ─────────────────────────────────────────────────────────────────

describe("hasErrors", () => {
  it("devuelve true si hay al menos un error", () => {
    expect(hasErrors({ email: "obligatorio" })).toBe(true);
  });

  it("devuelve false con objeto vacío", () => {
    expect(hasErrors({})).toBe(false);
  });
});
