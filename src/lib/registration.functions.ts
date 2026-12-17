import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

const customerInput = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(160),
  phone: z.string().trim().min(7).max(30),
  password: z.string().min(8).max(72),
});

const providerInput = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(160),
  phone: z.string().trim().min(7).max(30),
  password: z.string().min(8).max(72),
  city: z.string().trim().max(80).optional(),
  state: z.string().trim().max(80).optional(),
  services: z.array(z.string().trim().max(80)).max(20),
  details: z.record(z.string(), z.unknown()).optional(),
  documents: z
    .object({
      passport: z.string().max(1_800_000).nullable().optional(),
      nin: z.string().max(1_800_000).nullable().optional(),
      license: z.string().max(1_800_000).nullable().optional(),
      selfie: z.string().max(1_800_000).nullable().optional(),
    })
    .optional(),
});

const reviewInput = z.object({
  applicationId: z.string().uuid(),
  status: z.enum(["pending", "under_review", "approved", "rejected"]),
  note: z.string().trim().max(500).optional(),
});

type AdminClient = Awaited<ReturnType<typeof adminClient>>;

async function adminClient() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

async function callerFromBearer(admin: AdminClient) {
  const authorization = getRequestHeader("Authorization");
  const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return null;
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) return null;
  return data.user;
}

async function callerIsAdmin(admin: AdminClient, userId: string) {
  const { data } = await admin
    .from("user_roles")
    .select("id")
    .eq("user_id", userId)
    .eq("role", "admin")
    .maybeSingle();
  return !!data;
}

function duplicateEmail(message: string) {
  return /already registered|already exists|already been registered/i.test(message);
}

async function userIdForExistingEmail(email: string, password: string) {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  const anon = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data, error } = await anon.auth.signInWithPassword({ email, password });
  if (error || !data.user) return null;
  await anon.auth.signOut();
  return data.user.id;
}

async function saveProfile(
  admin: AdminClient,
  userId: string,
  fullName: string,
  email: string,
  phone: string,
) {
  const { error } = await admin
    .from("profiles")
    .upsert({ id: userId, full_name: fullName, email, phone }, { onConflict: "id" });
  return error?.message ?? null;
}

function decodeDataUrl(value: string | null | undefined) {
  if (!value) return null;
  const match = value.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return null;
  const bytes = Buffer.from(match[2], "base64");
  if (bytes.length > 1_500_000) return { error: "Each document must be smaller than 1.5MB." };
  const type = match[1];
  const ext = type.includes("png") ? "png" : type.includes("pdf") ? "pdf" : "jpg";
  return { bytes, type, ext };
}

async function storeDocuments(
  admin: AdminClient,
  userId: string,
  documents: z.infer<typeof providerInput>["documents"],
) {
  const paths: Record<string, string> = {};
  if (!documents) return { paths, error: null as string | null };
  for (const [name, value] of Object.entries(documents)) {
    const file = decodeDataUrl(value);
    if (!file) continue;
    if ("error" in file) return { paths, error: file.error };
    const path = `${userId}/${name}.${file.ext}`;
    const { error } = await admin.storage.from("provider-documents").upload(path, file.bytes, {
      contentType: file.type,
      upsert: true,
    });
    if (error)
      return {
        paths,
        error:
          "The documents could not be stored. Run the provider application SQL, then try again.",
      };
    paths[name] = path;
  }
  return { paths, error: null as string | null };
}

export const registerCustomerAccount = createServerFn({ method: "POST" })
  .inputValidator((input) => customerInput.parse(input))
  .handler(async ({ data }) => {
    const admin = await adminClient();
    const email = data.email.toLowerCase();
    const { data: created, error } = await admin.auth.admin.createUser({
      email,
      password: data.password,
      email_confirm: true,
      user_metadata: { full_name: data.fullName, phone: data.phone },
    });
    if (error || !created.user) {
      if (error && duplicateEmail(error.message)) {
        return {
          ok: false as const,
          error: "An account with that email already exists. Try logging in.",
        };
      }
      return { ok: false as const, error: error?.message ?? "Could not create the account." };
    }

    const profileError = await saveProfile(
      admin,
      created.user.id,
      data.fullName,
      email,
      data.phone,
    );
    if (profileError)
      return {
        ok: false as const,
        error: "The account was created, but the profile could not be saved.",
      };

    const { error: roleError } = await admin
      .from("user_roles")
      .upsert(
        { user_id: created.user.id, role: "customer" },
        { onConflict: "user_id,role", ignoreDuplicates: true },
      );
    if (roleError)
      return {
        ok: false as const,
        error: "The account was created, but the customer role could not be saved.",
      };

    return { ok: true as const };
  });

export const registerProviderApplication = createServerFn({ method: "POST" })
  .inputValidator((input) => providerInput.parse(input))
  .handler(async ({ data }) => {
    const admin = await adminClient();
    const email = data.email.toLowerCase();
    let userId: string | null = null;

    const { data: created, error } = await admin.auth.admin.createUser({
      email,
      password: data.password,
      email_confirm: true,
      user_metadata: { full_name: data.fullName, phone: data.phone },
    });
    if (created.user) userId = created.user.id;
    else if (error && duplicateEmail(error.message)) {
      userId = await userIdForExistingEmail(email, data.password);
      if (!userId) {
        return {
          ok: false as const,
          error:
            "An account with that email already exists. Use the password for that account, or log in and contact support.",
        };
      }
    } else if (error) {
      return { ok: false as const, error: error.message };
    }
    if (!userId) return { ok: false as const, error: "Could not create the provider account." };

    const { data: adminRole } = await admin
      .from("user_roles")
      .select("id")
      .eq("user_id", userId)
      .eq("role", "admin")
      .maybeSingle();
    if (adminRole)
      return {
        ok: false as const,
        error: "This email is an administrator account and cannot apply as a provider.",
      };

    const { data: existing } = await admin
      .from("provider_applications")
      .select("id, status")
      .eq("user_id", userId)
      .maybeSingle();
    if (existing?.status === "approved") {
      return {
        ok: false as const,
        error: "This provider is already approved. Log in to the provider dashboard.",
      };
    }
    if (existing && existing.status !== "rejected") {
      return {
        ok: false as const,
        error: "An application for this email is already awaiting review.",
      };
    }

    const profileError = await saveProfile(admin, userId, data.fullName, email, data.phone);
    if (profileError) return { ok: false as const, error: "The profile could not be saved." };

    const stored = await storeDocuments(admin, userId, data.documents);
    if (stored.error) return { ok: false as const, error: stored.error };

    const row = {
      user_id: userId,
      full_name: data.fullName,
      email,
      phone: data.phone,
      status: "pending" as const,
      details: {
        ...(data.details ?? {}),
        city: data.city ?? null,
        state: data.state ?? null,
        services: data.services,
      },
      document_paths: stored.paths,
      review_note: null,
      updated_at: new Date().toISOString(),
    };

    const write = existing
      ? await admin.from("provider_applications").update(row).eq("id", existing.id)
      : await admin.from("provider_applications").insert(row);
    if (write.error) {
      return {
        ok: false as const,
        error:
          "The application could not be saved. Run the provider application SQL in Supabase, then try again.",
      };
    }

    return { ok: true as const };
  });

export const listProviderApplications = createServerFn({ method: "GET" }).handler(async () => {
  const admin = await adminClient();
  const caller = await callerFromBearer(admin);
  if (!caller || !(await callerIsAdmin(admin, caller.id))) {
    return { ok: false as const, error: "Administrator access required.", applications: [] };
  }
  const { data, error } = await admin
    .from("provider_applications")
    .select("id, full_name, email, phone, status, details, document_paths, review_note, created_at")
    .order("created_at", { ascending: false });
  if (error) return { ok: false as const, error: error.message, applications: [] };

  const applications = await Promise.all(
    (data ?? []).map(async (row) => {
      const paths = (row.document_paths ?? {}) as Record<string, string>;
      const documents: Record<string, string> = {};
      for (const [name, path] of Object.entries(paths)) {
        const signed = await admin.storage
          .from("provider-documents")
          .createSignedUrl(path, 60 * 10);
        if (signed.data?.signedUrl) documents[name] = signed.data.signedUrl;
      }
      return { ...row, documents };
    }),
  );
  return { ok: true as const, applications };
});

export const reviewProviderApplication = createServerFn({ method: "POST" })
  .inputValidator((input) => reviewInput.parse(input))
  .handler(async ({ data }) => {
    const admin = await adminClient();
    const caller = await callerFromBearer(admin);
    if (!caller || !(await callerIsAdmin(admin, caller.id))) {
      return { ok: false as const, error: "Administrator access required." };
    }

    const { data: application, error: readError } = await admin
      .from("provider_applications")
      .select("id, user_id, status")
      .eq("id", data.applicationId)
      .maybeSingle();
    if (readError || !application) return { ok: false as const, error: "Application not found." };

    if (
      application.status === "approved" &&
      data.status !== "approved" &&
      data.status !== "rejected"
    ) {
      return {
        ok: false as const,
        error: "An approved provider cannot be moved back into review.",
      };
    }

    const { error: updateError } = await admin
      .from("provider_applications")
      .update({
        status: data.status,
        ...(data.note ? { review_note: data.note } : {}),
        updated_at: new Date().toISOString(),
      })
      .eq("id", application.id);
    if (updateError) return { ok: false as const, error: updateError.message };

    if (data.status === "approved") {
      const { error: roleError } = await admin
        .from("user_roles")
        .upsert(
          { user_id: application.user_id, role: "provider" },
          { onConflict: "user_id,role", ignoreDuplicates: true },
        );
      if (roleError)
        return { ok: false as const, error: "Approved, but the provider role could not be saved." };
    } else if (data.status === "rejected") {
      const { error: roleError } = await admin
        .from("user_roles")
        .delete()
        .eq("user_id", application.user_id)
        .eq("role", "provider");
      if (roleError)
        return {
          ok: false as const,
          error: "Rejected, but the provider role could not be removed.",
        };
    }

    return { ok: true as const };
  });
