import { createHash } from "node:crypto";

export const PRODUCTION_SITE = "https://cleanconnect-hu.netlify.app";
export const RECOVERY_LIMIT_WINDOW_MS = 15 * 60 * 1000;
export const RECOVERY_LIMIT_MAX = 3;

export type RecoveryRole = "admin" | "customer" | "provider";

export function recoveryRole(value: string | null | undefined): RecoveryRole {
  if (value === "admin" || value === "provider" || value === "customer") return value;
  return "customer";
}

/** The only redirect each recovery email may use. */
export function passwordResetRedirect(role: RecoveryRole) {
  return `${PRODUCTION_SITE}/reset-password?role=${role}`;
}

/** One-way key for the rate-limit table. The address itself is not stored. */
export function recoverySubjectHash(value: string) {
  return createHash("sha256").update(value.trim().toLowerCase()).digest("hex");
}

export function recoveryIsLimited(recentCount: number) {
  return recentCount >= RECOVERY_LIMIT_MAX;
}

/** Status and code only. Messages can contain an address or a token. */
export function safeAuthDiagnostic(
  error: { name?: string; status?: number; code?: string } | null | undefined,
) {
  return {
    name: error?.name ?? "AuthError",
    status: typeof error?.status === "number" ? error.status : null,
    code: error?.code ?? null,
  };
}
