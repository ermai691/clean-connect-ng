import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { passwordScore } from "./auth.ts";
import {
  RECOVERY_LIMIT_MAX,
  passwordResetRedirect,
  recoveryRole,
  safeAuthDiagnostic,
} from "./auth-recovery.ts";
import {
  recoveryLimitSecret,
  recoverySendAllowed,
  recoverySubjectMac,
} from "./auth-recovery.server.ts";

const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");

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
assert.equal(recoveryRole(null), "customer");
assert.equal(RECOVERY_LIMIT_MAX, 3);

const secret = "server-only-secret-value-32chars";
const address = "person@example.com";
const mac = recoverySubjectMac(secret, `email:${address}`);
assert.equal(mac.length, 64);
assert.equal(mac, recoverySubjectMac(secret, `email:${address.toUpperCase()}`));
assert.equal(mac.includes("person"), false);
assert.equal(mac.includes(secret), false);
assert.notEqual(mac, recoverySubjectMac(secret, "ip:203.0.113.4"));
assert.notEqual(mac, recoverySubjectMac(`${secret}x`, `email:${address}`));

process.env.RECOVERY_LIMIT_SECRET = secret;
assert.equal(recoveryLimitSecret(), secret);
delete process.env.RECOVERY_LIMIT_SECRET;
assert.equal(recoveryLimitSecret(), null);
process.env.RECOVERY_LIMIT_SECRET = "too-short";
assert.equal(recoveryLimitSecret(), null);
delete process.env.RECOVERY_LIMIT_SECRET;

assert.equal(recoverySendAllowed({ configured: false, claimError: false, allowed: true }), false);
assert.equal(recoverySendAllowed({ configured: true, claimError: true, allowed: true }), false);
assert.equal(recoverySendAllowed({ configured: true, claimError: false, allowed: false }), false);
assert.equal(recoverySendAllowed({ configured: true, claimError: false, allowed: true }), true);

const diagnostic = safeAuthDiagnostic({
  name: "AuthApiError",
  status: 500,
  code: "unexpected_failure",
  message: `failed for ${address} token=secret-token secret=${secret}`,
} as { name: string; status: number; code: string });
const logged = JSON.stringify(diagnostic);
assert.equal(logged.includes(address), false);
assert.equal(logged.includes("secret-token"), false);
assert.equal(logged.includes(secret), false);

type Row = { hash: string; at: number };
const WINDOW_MS = 15 * 60 * 1000;

class Mutex {
  #tail: Promise<void> = Promise.resolve();
  run<T>(fn: () => T | Promise<T>): Promise<T> {
    const run = this.#tail.then(fn);
    this.#tail = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }
}

class Ledger {
  rows: Row[] = [];
  #mutexes = new Map<string, Mutex>();

  async claim(email: string, network: string, now: number) {
    const keys = [email];
    if (network && network !== email) keys.push(network);
    keys.sort();
    return this.#locked(keys, () => {
      this.rows = this.rows.filter((row) => now - row.at <= WINDOW_MS);
      if (this.rows.filter((row) => row.hash === email).length >= 3) return false;
      if (
        network &&
        network !== email &&
        this.rows.filter((row) => row.hash === network).length >= 3
      ) {
        return false;
      }
      this.rows.push({ hash: email, at: now });
      if (network && network !== email) this.rows.push({ hash: network, at: now });
      return true;
    });
  }

  #locked(keys: string[], fn: () => boolean): Promise<boolean> {
    const [first, ...rest] = keys;
    const mutex = this.#mutexes.get(first!) ?? new Mutex();
    this.#mutexes.set(first!, mutex);
    return mutex.run(() => (rest.length ? this.#locked(rest, fn) : fn()));
  }
}

const now = Date.now();
const ledger = new Ledger();
const emailMac = recoverySubjectMac(secret, "email:admin@example.com");
const networkMac = recoverySubjectMac(secret, "ip:203.0.113.8");
const burst = await Promise.all(
  Array.from({ length: 12 }, () => ledger.claim(emailMac, networkMac, now)),
);
assert.equal(burst.filter(Boolean).length, 3);

const otherEmail = recoverySubjectMac(secret, "email:other@example.com");
const otherNetwork = recoverySubjectMac(secret, "ip:203.0.113.9");
assert.equal(await ledger.claim(emailMac, otherNetwork, now), false);
assert.equal(await ledger.claim(otherEmail, networkMac, now), false);
assert.equal(await ledger.claim(otherEmail, otherNetwork, now), true);
assert.equal(await ledger.claim(emailMac, networkMac, now + WINDOW_MS + 1), true);

const sql = read(
  "supabase/migrations/20261212140000_claim_auth_recovery_attempt.sql",
).toLowerCase();
assert.match(sql, /pg_advisory_xact_lock/);
assert.match(sql, /security definer/);
assert.match(sql, /delete from public\.auth_recovery_limits/);
assert.match(sql, /interval '15 minutes'/);
assert.match(sql, /email_count >= 3/);
assert.match(sql, /network_count >= 3/);
assert.match(
  sql,
  /revoke all on function public\.claim_auth_recovery_attempt\(text, text\) from public, anon, authenticated/,
);
assert.match(
  sql,
  /grant execute on function public\.claim_auth_recovery_attempt\(text, text\) to service_role/,
);

const server = read("src/lib/admin-auth.functions.ts");
assert.equal(server.includes("memoryResets"), false);
assert.equal(server.includes("createUser"), false);
assert.equal(server.includes(secret), false);
assert.equal(server.includes(address), false);
const clientRecovery = read("src/lib/auth-recovery.ts");
assert.equal(clientRecovery.includes("RECOVERY_LIMIT_SECRET"), false);
assert.equal(clientRecovery.includes("createHmac"), false);

const forgot = read("src/routes/forgot-password.tsx");
const adminBlock = forgot.slice(
  forgot.indexOf('role === "admin"'),
  forgot.indexOf("Customer + Provider"),
);
assert.equal(adminBlock.includes("resetPasswordForEmail"), false);
assert.equal(adminBlock.includes("requestAdminPasswordSetup"), true);
assert.equal(forgot.includes("passwordResetRedirect(role)"), true);

assert.equal(passwordScore("short"), 1);
assert.equal(passwordScore("ValidPass1!"), 5);

console.log("auth recovery tests passed");
