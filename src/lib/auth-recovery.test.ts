import assert from "node:assert/strict";
import { passwordResetRedirect, recoveryRole } from "./auth-recovery.ts";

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

console.log("auth recovery tests passed");
