import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { passwordResetRedirect } from "@/lib/auth-recovery";

const recentResets = new Map<string, number>();

/**
 * Sends one password-recovery email to an existing administrator.
 * Does not create accounts or grant the admin role.
 * Every caller receives the same response so the form cannot be used to
 * discover whether an address is an administrator.
 */
export const requestAdminPasswordSetup = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ email: z.string().email() }).parse(input))
  .handler(async ({ data }) => {
    const generic = { ok: true as const };
    const email = data.email.trim().toLowerCase();
    const now = Date.now();
    const previous = recentResets.get(email) ?? 0;
    if (now - previous < 60_000) return generic;

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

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

    recentResets.set(email, now);
    await supabaseAdmin.auth.resetPasswordForEmail(email, {
      redirectTo: passwordResetRedirect("admin"),
    });

    return generic;
  });
