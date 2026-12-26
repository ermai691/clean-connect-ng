import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import {
  BOOKING_STATUSES,
  bookingTransitionError,
  buildAdminOverview,
  customerIds,
  approvedProviderIds,
  presentBookings,
  providerAssignmentError,
  verifiedPaymentCovers,
  type AddressRow,
  type ApplicationRow,
  type BookingRow,
  type PaymentRow,
  type ProfileRow,
  type QuoteRow,
  type ReviewRow,
  type RoleRow,
} from "@/lib/admin-ops";

async function database() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

async function requireAdmin() {
  const admin = await database();
  const token = getRequestHeader("Authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return { ok: false as const, error: "Administrator access required." };
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) return { ok: false as const, error: "Administrator access required." };
  const role = await admin
    .from("user_roles")
    .select("role")
    .eq("user_id", data.user.id)
    .eq("role", "admin")
    .maybeSingle();
  if (role.error || !role.data)
    return { ok: false as const, error: "Administrator access required." };
  return { ok: true as const, admin };
}

const PAGE_SIZE = 500;
const MAX_ROWS = 5000;

async function pages<T>(
  load: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
) {
  const rows: T[] = [];
  for (let from = 0; from < MAX_ROWS; from += PAGE_SIZE) {
    const { data, error } = await load(from, from + PAGE_SIZE - 1);
    if (error) return { rows, error: error.message };
    const batch = data ?? [];
    rows.push(...batch);
    if (batch.length < PAGE_SIZE) return { rows, error: null as string | null };
  }
  return {
    rows: [] as T[],
    error:
      "There are too many records to return a complete result. No partial totals were returned.",
  };
}

function servicesOf(details: unknown) {
  if (!details || typeof details !== "object" || !("services" in details)) return [];
  const services = (details as { services?: unknown }).services;
  return Array.isArray(services)
    ? services.filter((item): item is string => typeof item === "string")
    : [];
}

async function loadRecords(admin: Awaited<ReturnType<typeof database>>) {
  const [
    rolesResult,
    profilesResult,
    bookingsResult,
    paymentsResult,
    quotesResult,
    applicationsResult,
    reviewsResult,
    addressesResult,
  ] = await Promise.all([
    pages((from, to) =>
      admin
        .from("user_roles")
        .select("id, user_id, role")
        .order("id", { ascending: true })
        .range(from, to),
    ),
    pages((from, to) =>
      admin
        .from("profiles")
        .select("id, full_name, email, phone, city, state, created_at")
        .order("id", { ascending: true })
        .range(from, to),
    ),
    pages((from, to) =>
      admin
        .from("bookings")
        .select(
          "id, reference, customer_id, provider_id, service, category, package, amount, scheduled_for, address, notes, status, created_at, previous_status, cancellation_reason, cancellation_penalty, cancelled_at, penalty_collected_at",
        )
        .order("id", { ascending: true })
        .range(from, to),
    ),
    pages((from, to) =>
      admin
        .from("payments")
        .select("id, amount, status, created_at")
        .order("id", { ascending: true })
        .range(from, to),
    ),
    pages((from, to) =>
      admin
        .from("quotation_requests")
        .select("id, reference, customer_id, customer_name, service_name, status, created_at")
        .order("id", { ascending: true })
        .range(from, to),
    ),
    pages((from, to) =>
      admin
        .from("provider_applications")
        .select("id, user_id, status, details")
        .order("id", { ascending: true })
        .range(from, to),
    ),
    pages((from, to) =>
      admin
        .from("reviews")
        .select("id, provider_id, rating")
        .order("id", { ascending: true })
        .range(from, to),
    ),
    pages((from, to) =>
      admin
        .from("addresses")
        .select("id, user_id, label, street, city, state")
        .order("id", { ascending: true })
        .range(from, to),
    ),
  ]);
  const failed = [
    rolesResult,
    profilesResult,
    bookingsResult,
    paymentsResult,
    quotesResult,
    applicationsResult,
    reviewsResult,
    addressesResult,
  ].find((result) => result.error);
  if (failed?.error) {
    return {
      ok: false as const,
      error: failed.error.includes("too many records")
        ? failed.error
        : "The dashboard records could not be loaded.",
    };
  }

  const roles: RoleRow[] = rolesResult.rows.map((row) => ({ userId: row.user_id, role: row.role }));
  const profiles: ProfileRow[] = profilesResult.rows.map((row) => ({
    id: row.id,
    fullName: row.full_name || "Unnamed",
    email: row.email,
    phone: row.phone,
    city: row.city,
    state: row.state,
    createdAt: row.created_at,
  }));
  const bookings: BookingRow[] = bookingsResult.rows.map((row) => ({
    id: row.id,
    reference: row.reference,
    customerId: row.customer_id,
    providerId: row.provider_id,
    service: row.service,
    category: row.category,
    packageName: row.package,
    amount: Number(row.amount) || 0,
    scheduledFor: row.scheduled_for,
    address: row.address,
    notes: row.notes,
    status: row.status,
    createdAt: row.created_at,
    previousStatus: row.previous_status,
    cancellationReason: row.cancellation_reason,
    cancellationPenalty: row.cancellation_penalty == null ? null : Number(row.cancellation_penalty),
    cancelledAt: row.cancelled_at,
    penaltyCollectedAt: row.penalty_collected_at,
  }));
  const payments: PaymentRow[] = paymentsResult.rows.map((row) => ({
    amount: Number(row.amount) || 0,
    status: row.status,
    createdAt: row.created_at,
    verified: false,
  }));
  const quotations: QuoteRow[] = quotesResult.rows.map((row) => ({
    id: row.id,
    reference: row.reference,
    customerId: row.customer_id,
    customerName: row.customer_name || "Customer",
    serviceName: row.service_name,
    status: row.status,
    createdAt: row.created_at,
  }));
  const applications: ApplicationRow[] = applicationsResult.rows.map((row) => ({
    userId: row.user_id,
    status: row.status,
    services: servicesOf(row.details),
  }));
  const reviews: ReviewRow[] = reviewsResult.rows.map((row) => ({
    providerId: row.provider_id,
    rating: row.rating,
  }));
  const addresses: AddressRow[] = addressesResult.rows.map((row) => ({
    userId: row.user_id,
    label: row.label,
    street: row.street,
    city: row.city,
    state: row.state,
  }));
  return {
    ok: true as const,
    roles,
    profiles,
    bookings,
    payments,
    quotations,
    applications,
    reviews,
    addresses,
  };
}

function snapshotOverview(value: unknown) {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  const months = Array.isArray(row.monthlyBookings) ? row.monthlyBookings.map(Number) : [];
  const revenueMonths = Array.isArray(row.monthlyRevenue) ? row.monthlyRevenue.map(Number) : [];
  if (months.length !== 12 || revenueMonths.length !== 12) return null;
  return {
    customers: Number(row.customers) || 0,
    approvedProviders: Number(row.approvedProviders) || 0,
    pendingApplications: Number(row.pendingApplications) || 0,
    bookings: Number(row.bookings) || 0,
    pendingBookings: Number(row.pendingBookings) || 0,
    confirmedBookings: Number(row.confirmedBookings) || 0,
    inProgressBookings: Number(row.inProgressBookings) || 0,
    completedBookings: Number(row.completedBookings) || 0,
    cancelledBookings: Number(row.cancelledBookings) || 0,
    pendingQuotations: Number(row.pendingQuotations) || 0,
    quotationsSent: Number(row.quotationsSent) || 0,
    acceptedQuotations: Number(row.acceptedQuotations) || 0,
    successfulPayments: Number(row.successfulPayments) || 0,
    revenue: Number(row.revenue) || 0,
    monthlyBookings: months,
    monthlyRevenue: revenueMonths,
    monthLabels: [
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "May",
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
      "Dec",
    ],
    statusCounts: (row.statusCounts ?? {}) as Record<string, number>,
    categories: Array.isArray(row.categories) ? row.categories : [],
    recentBookings: Array.isArray(row.recentBookings) ? row.recentBookings : [],
    recentQuotations: Array.isArray(row.recentQuotations) ? row.recentQuotations : [],
  };
}

export const loadAdminOverview = createServerFn({ method: "GET" }).handler(async () => {
  const gate = await requireAdmin();
  if (!gate.ok) return { ok: false as const, error: gate.error };
  const snapshot = await (
    gate.admin as unknown as {
      rpc: (fn: string) => Promise<{ data: unknown; error: { message: string } | null }>;
    }
  ).rpc("admin_dashboard_snapshot");
  if (!snapshot.error) {
    const overview = snapshotOverview(snapshot.data);
    if (overview) return { ok: true as const, overview };
    return { ok: false as const, error: "The dashboard totals could not be read." };
  }
  if (!/admin_dashboard_snapshot/i.test(snapshot.error.message)) {
    return { ok: false as const, error: "The dashboard totals could not be read." };
  }
  const records = await loadRecords(gate.admin);
  if (!records.ok) return records;
  return {
    ok: true as const,
    overview: buildAdminOverview({
      now: new Date(),
      roles: records.roles,
      profiles: records.profiles,
      bookings: records.bookings,
      payments: records.payments,
      quotations: records.quotations,
      applications: records.applications,
    }),
  };
});

export const loadAdminBookings = createServerFn({ method: "GET" }).handler(async () => {
  const gate = await requireAdmin();
  if (!gate.ok) return { ok: false as const, error: gate.error, bookings: [] };
  const records = await loadRecords(gate.admin);
  if (!records.ok) return { ok: false as const, error: records.error, bookings: [] };
  const profiles = new Map(records.profiles.map((profile) => [profile.id, profile]));
  return {
    ok: true as const,
    bookings: presentBookings(records.bookings, records.profiles).map((booking) => ({
      ...booking,
      customerEmail: profiles.get(booking.customerId)?.email ?? "",
      customerPhone: profiles.get(booking.customerId)?.phone ?? null,
    })),
  };
});

export const updateAdminBookingStatus = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z
      .object({
        bookingId: z.string().uuid(),
        status: z.enum(BOOKING_STATUSES),
        providerId: z.string().uuid().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const gate = await requireAdmin();
    if (!gate.ok) return gate;
    const current = await gate.admin
      .from("bookings")
      .select("status, provider_id, amount")
      .eq("id", data.bookingId)
      .maybeSingle();
    if (current.error || !current.data) return { ok: false as const, error: "Booking not found." };
    const providerId =
      data.status === "provider_assigned"
        ? (data.providerId ?? current.data.provider_id)
        : (current.data.provider_id ?? null);
    let approved = false;
    if (providerId) {
      const [role, application] = await Promise.all([
        gate.admin
          .from("user_roles")
          .select("role")
          .eq("user_id", providerId)
          .eq("role", "provider")
          .maybeSingle(),
        gate.admin
          .from("provider_applications")
          .select("status")
          .eq("user_id", providerId)
          .eq("status", "approved")
          .maybeSingle(),
      ]);
      if (role.error || application.error)
        return { ok: false as const, error: "The provider could not be checked." };
      approved = Boolean(role.data && application.data);
    }
    const assignmentError = providerAssignmentError({
      status: data.status,
      previousProviderId: current.data.provider_id,
      nextProviderId: providerId,
      approved,
    });
    if (assignmentError) return { ok: false as const, error: assignmentError };
    const paymentRows = await (
      gate.admin.from("payments") as unknown as {
        select: (columns: string) => {
          eq: (
            column: string,
            value: string,
          ) => Promise<{
            data: { amount: number | string; verified_at: string | null }[] | null;
            error: { message: string } | null;
          }>;
        };
      }
    )
      .select("amount, verified_at")
      .eq("booking_id", data.bookingId);
    if (paymentRows.error) {
      if (/verified_at/i.test(paymentRows.error.message)) {
        if (data.status === "confirmed" || data.status === "completed") {
          return {
            ok: false as const,
            error:
              "Payment verification is not installed yet, so this booking cannot be confirmed or completed.",
          };
        }
      } else {
        return { ok: false as const, error: "The payment record could not be checked." };
      }
    }
    const paymentVerified = paymentRows.error
      ? false
      : verifiedPaymentCovers(
          Number(current.data.amount) || 0,
          (paymentRows.data ?? []).map((payment) => ({
            amount: Number(payment.amount) || 0,
            verifiedAt: payment.verified_at,
          })),
        );
    const transitionError = bookingTransitionError(current.data.status, data.status, {
      providerId,
      paymentVerified,
    });
    if (transitionError) return { ok: false as const, error: transitionError };
    const updated = await gate.admin
      .from("bookings")
      .update({
        status: data.status,
        ...(data.status === "provider_assigned" ? { provider_id: providerId } : {}),
      })
      .eq("id", data.bookingId);
    if (updated.error)
      return { ok: false as const, error: "The booking status could not be saved." };
    return { ok: true as const };
  });

export const loadAdminCustomers = createServerFn({ method: "GET" }).handler(async () => {
  const gate = await requireAdmin();
  if (!gate.ok) return { ok: false as const, error: gate.error, customers: [] };
  const records = await loadRecords(gate.admin);
  if (!records.ok) return { ok: false as const, error: records.error, customers: [] };
  const ids = new Set(customerIds(records.roles));
  return {
    ok: true as const,
    customers: records.profiles
      .filter((profile) => ids.has(profile.id))
      .map((profile) => ({
        id: profile.id,
        fullName: profile.fullName,
        email: profile.email,
        phone: profile.phone,
        city: profile.city,
        state: profile.state,
        createdAt: profile.createdAt,
        bookings: records.bookings
          .filter((booking) => booking.customerId === profile.id)
          .map((booking) => ({
            id: booking.id,
            reference: booking.reference,
            service: booking.service,
            status: booking.status,
            scheduledFor: booking.scheduledFor,
            amount: booking.amount,
          })),
        quotations: records.quotations
          .filter((quote) => quote.customerId === profile.id)
          .map((quote) => ({
            id: quote.id,
            reference: quote.reference,
            serviceName: quote.serviceName,
            status: quote.status,
            createdAt: quote.createdAt,
          })),
        addresses: records.addresses.filter((address) => address.userId === profile.id),
      })),
  };
});

export const loadAdminProviders = createServerFn({ method: "GET" }).handler(async () => {
  const gate = await requireAdmin();
  if (!gate.ok) return { ok: false as const, error: gate.error, providers: [] };
  const records = await loadRecords(gate.admin);
  if (!records.ok) return { ok: false as const, error: records.error, providers: [] };
  return {
    ok: true as const,
    providers: approvedProviderIds(records.roles, records.applications).map((id) => {
      const profile = records.profiles.find((item) => item.id === id);
      const application = records.applications.find(
        (item) => item.userId === id && item.status === "approved",
      );
      const reviews = records.reviews.filter((review) => review.providerId === id);
      return {
        id,
        fullName: profile?.fullName ?? "Provider",
        services: application?.services ?? [],
        approvalStatus: application?.status ?? "role granted",
        verified: application?.status === "approved",
        rating: reviews.length
          ? reviews.reduce((total, review) => total + review.rating, 0) / reviews.length
          : 0,
        reviewCount: reviews.length,
        availability: "Not stored yet",
        bookings: presentBookings(
          records.bookings.filter((booking) => booking.providerId === id),
          records.profiles,
        ).map((booking) => ({
          id: booking.id,
          reference: booking.reference,
          service: booking.service,
          status: booking.status,
          scheduledFor: booking.scheduledFor,
          customerName: booking.customerName,
        })),
      };
    }),
  };
});
