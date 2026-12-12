import { createHmac } from "node:crypto";

/** Netlify server variable. Do not prefix it with VITE_ and do not commit the value. */
export const RECOVERY_LIMIT_SECRET_NAME = "RECOVERY_LIMIT_SECRET";
const MIN_SECRET_LENGTH = 32;

export function recoveryLimitSecret() {
  const secret = process.env[RECOVERY_LIMIT_SECRET_NAME]?.trim() ?? "";
  if (secret.length < MIN_SECRET_LENGTH) return null;
  return secret;
}

/** HMAC-SHA-256 identifier. The address and the secret are not recoverable from the result. */
export function recoverySubjectMac(secret: string, value: string) {
  return createHmac("sha256", secret).update(value.trim().toLowerCase()).digest("hex");
}

export function recoverySendAllowed(result: {
  configured: boolean;
  claimError: boolean;
  allowed: boolean;
}) {
  return result.configured && !result.claimError && result.allowed;
}
