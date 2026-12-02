import { supabase } from "@/integrations/supabase/client";
import { logout as clearLocalUser, setUser as setLocalUser } from "@/lib/auth";

export type ProviderGate =
  | { state: "approved"; id: string; email: string; name: string }
  | { state: "pending" | "under_review" | "rejected"; message: string }
  | { state: "none" };

function friendly(message: string) {
  if (/email not confirmed/i.test(message)) {
    return "Please confirm your email address, then log in again.";
  }
  if (/invalid login credentials/i.test(message)) return "Incorrect email or password.";
  return message;
}

function mirror(name: string, email: string) {
  setLocalUser({ name, email, role: "provider" }, true);
}

async function isProvider(userId: string) {
  const { data, error } = await supabase
    .from("user_roles")
    .select("id")
    .eq("user_id", userId)
    .eq("role", "provider")
    .maybeSingle();
  if (!error) return !!data;
  const { data: rpcData, error: rpcError } = await supabase.rpc("has_role", {
    _user_id: userId,
    _role: "provider",
  });
  if (rpcError) return false;
  return !!rpcData;
}

const STATUS_MESSAGE = {
  pending:
    "Your application has been received and is waiting for an admin to review it. The provider dashboard stays locked until you are approved.",
  under_review:
    "Your application is under review. The provider dashboard stays locked until an admin approves it.",
  rejected:
    "Your provider application was not approved. You can submit a new application from Become a Provider.",
} as const;

export async function providerAccess(): Promise<ProviderGate> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return { state: "none" };

  const name = (data.user.user_metadata?.["full_name"] as string | undefined) ?? "Provider";
  const email = data.user.email ?? "";
  if (await isProvider(data.user.id)) {
    mirror(name, email);
    return { state: "approved", id: data.user.id, email, name };
  }

  const { data: application, error: applicationError } = await supabase
    .from("provider_applications")
    .select("status")
    .eq("user_id", data.user.id)
    .maybeSingle();
  if (applicationError || !application) return { state: "none" };
  if (
    application.status === "pending" ||
    application.status === "under_review" ||
    application.status === "rejected"
  ) {
    return { state: application.status, message: STATUS_MESSAGE[application.status] };
  }
  return { state: "none" };
}

export async function currentProvider(): Promise<{
  id: string;
  email: string;
  name: string;
} | null> {
  const access = await providerAccess();
  if (access.state !== "approved") return null;
  return { id: access.id, email: access.email, name: access.name };
}

export async function signInProvider(email: string, password: string) {
  const value = email.trim().toLowerCase();
  const { data, error } = await supabase.auth.signInWithPassword({ email: value, password });
  if (error || !data.user) {
    return {
      ok: false as const,
      error: friendly(error?.message ?? "Incorrect email or password."),
    };
  }

  const access = await providerAccess();
  if (access.state === "approved") {
    return { ok: true as const, user: { id: access.id, email: access.email, name: access.name } };
  }

  await supabase.auth.signOut();
  clearLocalUser();
  if (
    access.state === "pending" ||
    access.state === "under_review" ||
    access.state === "rejected"
  ) {
    return { ok: false as const, error: access.message };
  }
  return {
    ok: false as const,
    error:
      "This account is not an approved provider. Apply on Become a Provider, or log in as a customer.",
  };
}

export async function signOutProvider() {
  await supabase.auth.signOut();
  clearLocalUser();
}
