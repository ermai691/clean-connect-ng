import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import {
  RECOVERY_LIMIT_WINDOW_MS,
  passwordResetRedirect,
  recoveryIsLimited,
  recoverySubjectHash,
  safeAuthDiagnostic,
} from "@/lib/auth-recovery";

type LimitError = { code?: string; name?: string; status?: number } | null;
type LimitClient = {
  from(table: "auth_recovery_limits"): {
    select(
      columns: "id",
      options: { count: "exact"; head: true },
    ): {
      eq(
        column: "subject_hash",
        value: string,
      ): {
        gte(
          column: "created_at",
          value: string,
        ): Promise<{ count: number | null; error: LimitError }>;
      };
    };
    insert(values: { subject_hash: string }): Promise<{ error: LimitError }>;
  };
};

const memoryResets = new Map<string, number[]>();

function clientAddress() {
  const direct = getRequestHeader("x-nf-client-connection-ip");
  if (direct) return direct.trim();
  const forwarded = getRequestHeader("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() || null;
}

function memoryLimited(hash: string, now: number) {
  const recent = (memoryResets.get(hash) ?? []).filter((at) => now - at < RECOVERY_LIMIT_WINDOW_MS);
  memoryResets.set(hash, recent);
  return recoveryIsLimited(recent.length);
}

function memoryRecord(hash: string, now: number) {
  const recent = memoryResets.get(hash) ?? [];
  recent.push(now);
  memoryResets.set(hash, recent);
}

/**
 * Sends one password-recovery email to an existing administrator.
 * Does not create accounts or grant the admin role.
 * Every caller receives the same response.
 */
export const requestAdminPasswordSetup = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ email: z.string().email() }).parse(input))
  .handler(async ({ data }) => {
    const generic = { ok: true as const };
    const email = data.email.trim().toLowerCase();
    const now = Date.now();
    const since = new Date(now - RECOVERY_LIMIT_WINDOW_MS).toISOString();
    const subjects = [recoverySubjectHash(`email:${email}`)];
    const address = clientAddress();
    if (address) subjects.push(recoverySubjectHash(`ip:${address}`));

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const limits = (supabaseAdmin as unknown as LimitClient).from("auth_recovery_limits");
    let durable = true;

    for (const subject of subjects) {
      const { count, error } = await limits
        .select("id", { count: "exact", head: true })
        .eq("subject_hash", subject)
        .gte("created_at", since);
      if (error) {
        durable = false;
        console.error("[admin-recovery] durable rate limit unavailable", safeAuthDiagnostic(error));
        break;
      }
      if (recoveryIsLimited(count ?? 0)) return generic;
    }

    if (!durable) {
      if (subjects.some((subject) => memoryLimited(subject, now))) return generic;
      subjects.forEach((subject) => memoryRecord(subject, now));
    } else {
      for (const subject of subjects) {
        const { error } = await limits.insert({ subject_hash: subject });
        if (error) {
          console.error(
            "[admin-recovery] durable rate limit was not recorded",
            safeAuthDiagnostic(error),
          );
        }
      }
    }

    let userId: string | null = null;
    let banned = false;
    for (let page = 1; page <= 10; page += 1) {
      const { data: list, error } = await supabaseAdmin.auth.admin.listUsers({
        page,
        perPage: 200,
      });
      if (error || !list?.users.length) break;
      const match = list.users.find((user) => user.email?.toLowerCase() === email);
      if (match) {
        userId = match.id;
        banned = Boolean(match.banned_until && new Date(match.banned_until).getTime() > now);
        break;
      }
      if (list.users.length < 200) break;
    }

    if (!userId || banned) return generic;

    const { data: roleRow } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .eq("role", "admin")
      .maybeSingle();
    if (!roleRow) return generic;

    const { error: sendError } = await supabaseAdmin.auth.resetPasswordForEmail(email, {
      redirectTo: passwordResetRedirect("admin"),
    });
    if (sendError) {
      console.error("[admin-recovery] reset email was not sent", safeAuthDiagnostic(sendError));
    }

    return generic;
  });
