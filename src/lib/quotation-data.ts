/**
 * Quotation data layer — Supabase-backed, RLS-scoped to the authenticated user.
 */

import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { findService } from "@/lib/service-catalog";

export type QuotationStatus =
  | "pending_review"
  | "under_review"
  | "info_requested"
  | "inspection_requested"
  | "inspection_scheduled"
  | "quotation_preparing"
  | "quotation_sent"
  | "accepted"
  | "declined"
  | "expired"
  | "converted";

export type InspectionStatus = "not_required" | "requested" | "scheduled" | "completed";

export type QuoteLine = {
  label: string;
  amount: number;
  quantity?: number;
};

export type QuotationRequest = {
  id: string;
  reference: string;
  customer_id: string;
  service_id: string;
  service_name: string;
  customer_name: string;
  customer_phone: string | null;
  customer_email: string | null;
  address_street: string | null;
  address_city: string | null;
  address_state: string | null;
  full_address: string | null;
  details: Record<string, unknown>;
  description: string | null;
  additional_notes: string | null;
  preferred_date: string | null;
  preferred_time: string | null;
  status: QuotationStatus;
  inspection_status: InspectionStatus;
  inspection_at: string | null;
  admin_notes: string | null;
  created_at: string;
  updated_at: string;
};

export type Quotation = {
  id: string;
  request_id: string;
  issued_by: string | null;
  amount: number;
  breakdown: QuoteLine[];
  description: string | null;
  terms: string | null;
  estimated_duration: string | null;
  is_draft: boolean;
  valid_until: string | null;
  issued_at: string;
  booking_id: string | null;
  created_at: string;
};

export type StaffNote = {
  id: string;
  request_id: string;
  author_id: string | null;
  body: string;
  created_at: string;
};

export type QuoteAttachment = {
  id: string;
  request_id: string;
  storage_path: string;
  file_name: string;
  file_size: number | null;
  mime_type: string | null;
  created_at: string;
};

export const QUOTE_STATUS_LABEL: Record<QuotationStatus, string> = {
  pending_review: "Submitted",
  under_review: "Under Review",
  info_requested: "Additional Information Required",
  inspection_requested: "Inspection Requested",
  inspection_scheduled: "Inspection Scheduled",
  quotation_preparing: "Quotation Preparing",
  quotation_sent: "Quotation Sent",
  accepted: "Accepted",
  declined: "Declined",
  expired: "Expired",
  converted: "Accepted — booking created",
};

export function quoteStatusTone(status: QuotationStatus) {
  if (status === "accepted" || status === "converted") return "ok";
  if (status === "declined" || status === "expired") return "bad";
  if (status === "pending_review") return "warn";
  return "info";
}

export type SubmitQuoteInput = {
  serviceId: string;
  customerName: string;
  customerPhone?: string;
  customerEmail?: string;
  addressStreet?: string;
  addressCity?: string;
  addressState?: string;
  fullAddress?: string;
  details?: Record<string, unknown>;
  description?: string;
  additionalNotes?: string;
  preferredDate?: string;
  preferredTime?: string;
};

export async function submitQuotationRequest(input: SubmitQuoteInput) {
  const { data: auth } = await supabase.auth.getUser();
  const uid = auth.user?.id;
  if (!uid) return { ok: false as const, error: "You need to be signed in to request a quote." };

  const service = findService(input.serviceId);
  if (service.pricingType !== "quote") {
    return { ok: false as const, error: "This service does not require a quotation." };
  }

  const { data, error } = await supabase
    .from("quotation_requests")
    .insert({
      customer_id: uid,
      service_id: service.id,
      service_name: service.name,
      customer_name: input.customerName.trim(),
      customer_phone: input.customerPhone?.trim() || null,
      customer_email: input.customerEmail?.trim() || null,
      address_street: input.addressStreet?.trim() || null,
      address_city: input.addressCity?.trim() || null,
      address_state: input.addressState?.trim() || null,
      full_address: input.fullAddress?.trim() || null,
      details: (input.details ?? {}) as Json,
      description: input.description?.trim() || null,
      additional_notes: input.additionalNotes?.trim() || null,
      preferred_date: input.preferredDate || null,
      preferred_time: input.preferredTime || null,
      status: "pending_review",
    })
    .select()
    .single();

  if (error || !data) {
    return { ok: false as const, error: error?.message ?? "Could not submit quotation request." };
  }

  // Notify the customer
  await supabase.from("notifications").insert({
    user_id: uid,
    type: "quotation",
    title: "Quotation request received",
    body: `${service.name} · ${data.reference} is pending review. We'll send you a quote soon.`,
  });

  return { ok: true as const, request: data as QuotationRequest };
}

const PHOTO_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
export const MAX_QUOTE_PHOTOS = 5;

export function validateQuotePhotos(files: File[]) {
  if (files.length > MAX_QUOTE_PHOTOS) {
    return `You can attach up to ${MAX_QUOTE_PHOTOS} photos.`;
  }
  for (const file of files) {
    if (!PHOTO_TYPES.has(file.type)) {
      return `${file.name} must be a JPG, PNG, or WebP image.`;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      return `${file.name} is larger than 5MB.`;
    }
  }
  return null;
}

/**
 * Uploads photos into the private bucket under the signed-in user's folder,
 * then stores metadata on the quotation request. If any file fails, uploaded
 * files are removed and the pending request is deleted so the customer is not
 * told the request succeeded.
 */
export async function attachQuotePhotos(
  requestId: string,
  files: File[],
  onProgress?: (done: number, total: number) => void,
) {
  const { data: auth } = await supabase.auth.getUser();
  const uid = auth.user?.id;
  if (!uid) return { ok: false as const, error: "You need to be signed in to upload photos." };

  const invalid = validateQuotePhotos(files);
  if (invalid) return { ok: false as const, error: invalid };

  const uploaded: string[] = [];
  try {
    for (let i = 0; i < files.length; i++) {
      const file = files[i]!;
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const path = `${uid}/${requestId}/${crypto.randomUUID()}-${safeName}`;
      const up = await supabase.storage.from("quotation-attachments").upload(path, file, {
        contentType: file.type,
        upsert: false,
      });
      if (up.error) throw new Error(up.error.message);
      uploaded.push(path);

      const row = await supabase.from("quotation_attachments").insert({
        request_id: requestId,
        storage_path: path,
        file_name: file.name,
        file_size: file.size,
        mime_type: file.type,
        uploaded_by: uid,
      });
      if (row.error) throw new Error(row.error.message);
      onProgress?.(i + 1, files.length);
    }
    return { ok: true as const };
  } catch (error) {
    if (uploaded.length) {
      await supabase.storage.from("quotation-attachments").remove(uploaded);
    }
    await supabase.from("quotation_requests").delete().eq("id", requestId);
    const message = error instanceof Error ? error.message : "Photo upload failed.";
    return {
      ok: false as const,
      error: `${message} The request was not kept, because the photos did not all upload. Please try again.`,
    };
  }
}

/** Short-lived link. The bucket stays private. */
export async function signedAttachmentUrl(storagePath: string) {
  const { data, error } = await supabase.storage
    .from("quotation-attachments")
    .createSignedUrl(storagePath, 60 * 10);
  if (error || !data?.signedUrl) {
    return { ok: false as const, error: error?.message ?? "Could not open this photo." };
  }
  return { ok: true as const, url: data.signedUrl };
}

export async function fetchMyQuotationRequests() {
  const { data: auth } = await supabase.auth.getUser();
  const uid = auth.user?.id;
  if (!uid)
    return { ok: false as const, error: "Not signed in.", requests: [] as QuotationRequest[] };

  const { data, error } = await supabase
    .from("quotation_requests")
    .select("*")
    .eq("customer_id", uid)
    .order("created_at", { ascending: false });

  if (error)
    return { ok: false as const, error: error.message, requests: [] as QuotationRequest[] };
  const requests = ((data ?? []) as QuotationRequest[]).map((request) => ({
    ...request,
    admin_notes: null,
  }));
  return { ok: true as const, requests };
}

export async function fetchQuotationForRequest(requestId: string) {
  const { data, error } = await supabase
    .from("quotations")
    .select("*")
    .eq("request_id", requestId)
    .maybeSingle();

  if (error) return { ok: false as const, error: error.message, quotation: null };
  return { ok: true as const, quotation: data as Quotation | null };
}

export async function acceptQuotation(requestId: string) {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { ok: false as const, error: "Not signed in." };

  const { data, error } = await supabase.rpc("accept_quotation", { p_request_id: requestId });
  if (error) return { ok: false as const, error: error.message };
  return { ok: true as const, bookingId: data as string };
}

export async function declineQuotation(requestId: string) {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { ok: false as const, error: "Not signed in." };

  const { error } = await supabase.rpc("decline_quotation", { p_request_id: requestId });
  if (error) return { ok: false as const, error: error.message };
  return { ok: true as const };
}

/** Admin helpers */
export async function fetchAllQuotationRequests(statusFilter?: QuotationStatus) {
  let q = supabase.from("quotation_requests").select("*").order("created_at", { ascending: false });

  if (statusFilter) q = q.eq("status", statusFilter);

  const { data, error } = await q;
  if (error)
    return { ok: false as const, error: error.message, requests: [] as QuotationRequest[] };
  return { ok: true as const, requests: (data ?? []) as QuotationRequest[] };
}

export async function issueQuotation(input: {
  requestId: string;
  amount: number;
  breakdown?: QuoteLine[];
  description?: string;
  terms?: string;
  estimatedDuration?: string;
  validUntil?: string;
  send?: boolean;
}) {
  const { data: auth } = await supabase.auth.getUser();
  const uid = auth.user?.id;
  if (!uid) return { ok: false as const, error: "Not signed in." };

  const lines = (input.breakdown ?? []).filter((line) => line.label.trim());
  const total =
    Math.round(
      lines.reduce((sum, line) => sum + Number(line.amount || 0) * Number(line.quantity || 1), 0) *
        100,
    ) / 100;
  const amount = lines.length ? total : Math.round(Number(input.amount) * 100) / 100;
  if (!Number.isFinite(amount) || amount < 0) {
    return { ok: false as const, error: "Enter a valid quotation amount." };
  }

  const payload = {
    amount,
    breakdown: lines as unknown as Json,
    description: input.description?.trim() || null,
    terms: input.terms?.trim() || null,
    estimated_duration: input.estimatedDuration?.trim() || null,
    valid_until: input.validUntil || null,
    is_draft: input.send === false,
    issued_by: uid,
    issued_at: new Date().toISOString(),
  };

  const { data: existing } = await supabase
    .from("quotations")
    .select("id")
    .eq("request_id", input.requestId)
    .maybeSingle();

  const write = existing
    ? await supabase.from("quotations").update(payload).eq("id", existing.id)
    : await supabase.from("quotations").insert({ ...payload, request_id: input.requestId });

  if (write.error) return { ok: false as const, error: write.error.message };

  if (input.send !== false) {
    const { error } = await supabase
      .from("quotation_requests")
      .update({ status: "quotation_sent" })
      .eq("id", input.requestId);
    if (error) return { ok: false as const, error: error.message };
  }

  return { ok: true as const, amount };
}

export async function setRequestStatus(requestId: string, status: QuotationStatus) {
  const { error } = await supabase
    .from("quotation_requests")
    .update({ status })
    .eq("id", requestId);
  return error ? { ok: false as const, error: error.message } : { ok: true as const };
}

export async function scheduleInspection(requestId: string, when: string) {
  const { error } = await supabase
    .from("quotation_requests")
    .update({
      inspection_status: "scheduled",
      inspection_at: when,
      status: "inspection_scheduled",
    })
    .eq("id", requestId);
  return error ? { ok: false as const, error: error.message } : { ok: true as const };
}

export async function addStaffNote(requestId: string, body: string) {
  const { data: auth } = await supabase.auth.getUser();
  const { error } = await supabase.from("quotation_staff_notes").insert({
    request_id: requestId,
    author_id: auth.user?.id ?? null,
    body: body.trim(),
  });
  return error ? { ok: false as const, error: error.message } : { ok: true as const };
}

export async function fetchStaffNotes(requestId: string) {
  const { data, error } = await supabase
    .from("quotation_staff_notes")
    .select("*")
    .eq("request_id", requestId)
    .order("created_at", { ascending: false });
  if (error) return { ok: false as const, error: error.message, notes: [] as StaffNote[] };
  return { ok: true as const, notes: (data ?? []) as StaffNote[] };
}

export async function fetchQuoteAttachments(requestId: string) {
  const { data, error } = await supabase
    .from("quotation_attachments")
    .select("id, request_id, storage_path, file_name, file_size, mime_type, created_at")
    .eq("request_id", requestId)
    .order("created_at", { ascending: true });
  if (error) return { ok: false as const, error: error.message, files: [] as QuoteAttachment[] };
  return { ok: true as const, files: (data ?? []) as QuoteAttachment[] };
}
