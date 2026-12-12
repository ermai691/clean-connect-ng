export const PRODUCTION_SITE = "https://cleanconnect-hu.netlify.app";

export type RecoveryRole = "admin" | "customer" | "provider";

export function recoveryRole(value: string | null | undefined): RecoveryRole {
  if (value === "admin" || value === "provider" || value === "customer") return value;
  return "customer";
}

/** The only redirect each recovery email may use. */
export function passwordResetRedirect(role: RecoveryRole) {
  return `${PRODUCTION_SITE}/reset-password?role=${role}`;
}
