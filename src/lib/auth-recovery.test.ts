import assert from "node:assert/strict";
import { passwordScore } from "./auth.ts";
import {
  passwordResetRedirect,
  recoveryIsLimited,
  recoveryRole,
  recoverySubjectHash,
  safeAuthDiagnostic,
} from "./auth-recovery.ts";

assert.equal(
  passwordResetRedirect("admin"),
  "https://cleanconnect-hu.netlify.app/reset-password?role=admin",
);
assert.equal(
  passwordResetRedirect("customer"),
  "https://cleanconnect-hu.netlify.app/reset-password?role=customer",
);
assert.equal(
  passwordResetRedirect("provider"),
  "https://cleanconnect-hu.netlify.app/reset-password?role=provider",
);
assert.equal(recoveryRole("admin"), "admin");
assert.equal(recoveryRole("provider"), "provider");
assert.equal(recoveryRole(null), "customer");
assert.equal(recoveryRole("owner"), "customer");

const address = "person@example.com";
const hash = recoverySubjectHash(`email:${address}`);
assert.equal(hash, recoverySubjectHash(`email:${address.toUpperCase()}`));
assert.equal(hash.length, 64);
assert.equal(hash.includes("example.com"), false);
assert.notEqual(hash, recoverySubjectHash("ip:203.0.113.4"));
assert.equal(recoveryIsLimited(2), false);
assert.equal(recoveryIsLimited(3), true);

const diagnostic = safeAuthDiagnostic({
  name: "AuthApiError",
  status: 429,
  code: "over_email_send_rate_limit",
  message: `Reset failed for ${address} token=secret-token`,
} as { name: string; status: number; code: string });
assert.equal(diagnostic.status, 429);
assert.equal(diagnostic.code, "over_email_send_rate_limit");
assert.equal(JSON.stringify(diagnostic).includes(address), false);
assert.equal(JSON.stringify(diagnostic).includes("secret-token"), false);

assert.equal(passwordScore("short"), 1);
assert.equal(passwordScore("ValidPass1!"), 5);

console.log("auth recovery tests passed");
