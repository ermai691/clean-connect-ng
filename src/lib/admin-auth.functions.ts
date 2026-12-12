import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { passwordResetRedirect, safeAuthDiagnostic } from "@/lib/auth-recovery";

type LimitError = { code?: string; name?: string; status?: number } | null;
type ClaimClient = {
  rpc(
    fn: "claim_auth_recovery_attempt",
    args: { email_hash: string; network_hash: string },
  ): Promise<{ data: boolean | null; error: LimitError }>;
};

function clientAddress() {
  const direct = getRequestHeader("x-nf-client-connection-ip");
  if (direct) return direct.trim();
  const forwarded = getRequestHeader("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() || null;
}

/**
 * Sends one password-recovery email to an existing administrator.
 * Does not create accounts or grant the admin role.
 * Every caller receives the same response.
 * If the durable limit cannot be claimed, no email is sent.
 */
export const requestAdminPasswordSetup = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ email: z.string().email() }).parse(input))
  .handler(async ({ data }) => {
    const generic = { ok: true as const };
    const { recoveryLimitSecret, recoverySendAllowed, recoverySubjectMac } =
      await import("@/lib/auth-recovery.server");
    const secret = recoveryLimitSecret();
    if (!secret) {
      console.error("[admin-recovery] rate limit secret is not configured");
      return generic;
    }

    const email = data.email.trim().toLowerCase();
    const address = clientAddress();
    const emailMac = recoverySubjectMac(secret, `email:${email}`);
    const networkMac = address ? recoverySubjectMac(secret, `ip:${address}`) : "";

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const claim = await (supabaseAdmin as unknown as ClaimClient).rpc(
      "claim_auth_recovery_attempt",
      {
        email_hash: emailMac,
        network_hash: networkMac,
      },
    );
    const allowed = recoverySendAllowed({
      configured: true,
      claimError: Boolean(claim.error) || claim.data == null,
      allowed: claim.data === true,
    });
    if (!allowed) {
      if (claim.error) {
        console.error(
          "[admin-recovery] durable rate limit unavailable",
          safeAuthDiagnostic(claim.error),
        );
      }
      return generic;
    }

    const now = Date.now();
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
