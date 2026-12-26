export const BOOKING_STATUSES = [
  "pending",
  "confirmed",
  "provider_assigned",
  "accepted",
  "on_the_way",
  "arrived",
  "in_progress",
  "completed",
  "cancelled",
  "rejected",
] as const;

export type BookingStatus = (typeof BOOKING_STATUSES)[number];

const TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  pending: ["confirmed", "cancelled", "rejected"],
  confirmed: ["provider_assigned", "cancelled"],
  provider_assigned: ["accepted", "cancelled"],
  accepted: ["on_the_way", "cancelled"],
  on_the_way: ["arrived", "cancelled"],
  arrived: ["in_progress", "cancelled"],
  in_progress: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
  rejected: [],
};

const PENDING_QUOTES = new Set([
  "pending_review",
  "under_review",
  "info_requested",
  "inspection_requested",
  "inspection_scheduled",
  "quotation_preparing",
]);

export function isBookingStatus(value: string): value is BookingStatus {
  return (BOOKING_STATUSES as readonly string[]).includes(value);
}

export function allowedBookingTransitions(status: string): BookingStatus[] {
  if (!isBookingStatus(status)) return [];
  return TRANSITIONS[status];
}

export type CancellationPreview = {
  allowed: boolean;
  penalty: number | null;
  summary: string;
};

/** Preview only. The database calculates and stores the penalty. */
export function cancellationPreview(status: string): CancellationPreview {
  switch (status) {
    case "pending":
      return {
        allowed: true,
        penalty: 0,
        summary: "This booking has not been confirmed. Cancelling it is free.",
      };
    case "confirmed":
      return {
        allowed: true,
        penalty: 1000,
        summary:
          "This booking is confirmed, but a provider has not been assigned. Cancelling it will attract a ₦1,000 cancellation fee.",
      };
    case "provider_assigned":
      return {
        allowed: true,
        penalty: 2000,
        summary:
          "A provider has been assigned but has not accepted the job. Cancelling this booking will attract a ₦2,000 cancellation fee. Do you want to continue?",
      };
    case "accepted":
      return {
        allowed: true,
        penalty: 2000,
        summary:
          "Your provider has accepted this booking. Cancelling it will attract a ₦2,000 cancellation fee. Do you want to continue?",
      };
    case "on_the_way":
      return {
        allowed: true,
        penalty: 5000,
        summary:
          "Your provider is already on the way. Cancelling this booking will attract a ₦5,000 cancellation fee. Do you want to continue?",
      };
    case "arrived":
      return {
        allowed: true,
        penalty: 5000,
        summary:
          "Your provider has arrived, but the work has not started. Cancelling this booking will attract a ₦5,000 cancellation fee. Do you want to continue?",
      };
    case "in_progress":
      return {
        allowed: false,
        penalty: null,
        summary:
          "Work has started. Please contact CleanConnect Support so the completed work can be reviewed. You cannot cancel this booking directly.",
      };
    case "completed":
      return {
        allowed: false,
        penalty: null,
        summary: "A completed booking cannot be cancelled.",
      };
    case "cancelled":
      return {
        allowed: false,
        penalty: null,
        summary: "This booking is already cancelled.",
      };
    default:
      return {
        allowed: false,
        penalty: null,
        summary: "This booking can no longer be cancelled.",
      };
  }
}

export type RoleRow = { userId: string; role: string };
export type ProfileRow = {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  city: string | null;
  state: string | null;
  createdAt: string;
};
export type BookingRow = {
  id: string;
  reference: string;
  customerId: string;
  providerId: string | null;
  service: string;
  category: string;
  packageName: string | null;
  amount: number;
  scheduledFor: string;
  address: string | null;
  notes: string | null;
  status: string;
  createdAt: string;
  previousStatus?: string | null;
  cancellationReason?: string | null;
  cancellationPenalty?: number | null;
  cancelledAt?: string | null;
  penaltyCollectedAt?: string | null;
};
export const BUSINESS_TIME_ZONE = "Africa/Lagos";

export type BookingTransitionContext = {
  providerId: string | null;
  paymentVerified: boolean;
};

export function bookingTransitionError(
  current: string,
  next: string,
  context: BookingTransitionContext,
): string | null {
  if (!isBookingStatus(next) || !allowedBookingTransitions(current).includes(next)) {
    return "That status change is not allowed.";
  }
  if (next === "confirmed" && !context.paymentVerified) {
    return "A booking cannot be confirmed until a verified payment exists.";
  }
  if (
    next !== "confirmed" &&
    next !== "cancelled" &&
    next !== "rejected" &&
    next !== "pending" &&
    !context.providerId
  ) {
    return "Assign a provider before using this status.";
  }
  if (next === "completed" && !context.paymentVerified) {
    return "A booking cannot be completed until a verified payment exists.";
  }
  return null;
}

export function verifiedPaymentCovers(
  bookingAmount: number,
  payments: { amount: number; verifiedAt: string | null }[],
) {
  const verified = payments.filter((payment) => Boolean(payment.verifiedAt));
  if (!verified.length) return false;
  const total = verified.reduce((sum, payment) => sum + (Number(payment.amount) || 0), 0);
  return total + 0.001 >= (Number(bookingAmount) || 0);
}

const CUSTOMER_LOCKED_FIELDS = [
  "id",
  "createdAt",
  "customerId",
  "providerId",
  "service",
  "packageName",
  "category",
  "amount",
  "scheduledFor",
  "address",
  "notes",
  "reference",
  "professionalPreference",
] as const;

export function customerCancellationError(
  before: Record<(typeof CUSTOMER_LOCKED_FIELDS)[number] | "status", string | number | null>,
  after: Record<(typeof CUSTOMER_LOCKED_FIELDS)[number] | "status", string | number | null>,
) {
  if (!["pending", "confirmed", "provider_assigned", "accepted"].includes(String(before.status))) {
    return "This booking can no longer be cancelled.";
  }
  if (after.status !== "cancelled") return "Customers can only cancel an eligible booking.";
  for (const field of CUSTOMER_LOCKED_FIELDS) {
    if (before[field] !== after[field]) return "Customers cannot change protected booking details.";
  }
  return null;
}

const PROVIDER_REQUIRED = new Set([
  "provider_assigned",
  "accepted",
  "on_the_way",
  "arrived",
  "in_progress",
  "completed",
]);

export function providerAssignmentError(input: {
  status: string;
  previousProviderId: string | null;
  nextProviderId: string | null;
  approved: boolean;
}) {
  const changed = input.previousProviderId !== input.nextProviderId;
  if (!changed && !PROVIDER_REQUIRED.has(input.status)) return null;
  if (!input.nextProviderId) {
    return PROVIDER_REQUIRED.has(input.status)
      ? "This booking requires an approved provider."
      : null;
  }
  if ((changed || PROVIDER_REQUIRED.has(input.status)) && !input.approved) {
    return "That provider is not approved.";
  }
  return null;
}

export function lagosDate(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: BUSINESS_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function lagosYear(now: Date) {
  return Number(
    new Intl.DateTimeFormat("en-US", { timeZone: BUSINESS_TIME_ZONE, year: "numeric" }).format(now),
  );
}

function lagosMonth(iso: string, year: number) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return -1;
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: BUSINESS_TIME_ZONE,
    year: "numeric",
    month: "numeric",
  }).formatToParts(date);
  const foundYear = Number(parts.find((part) => part.type === "year")?.value);
  const foundMonth = Number(parts.find((part) => part.type === "month")?.value);
  if (foundYear !== year || !foundMonth) return -1;
  return foundMonth - 1;
}

export type PaymentRow = { amount: number; status: string; createdAt: string; verified: boolean };
export type QuoteRow = {
  id: string;
  reference: string;
  customerId: string;
  customerName: string;
  serviceName: string;
  status: string;
  createdAt: string;
};
export type ApplicationRow = { userId: string; status: string; services: string[] };
export type ReviewRow = { providerId: string | null; rating: number };
export type AddressRow = {
  userId: string;
  label: string;
  street: string;
  city: string | null;
  state: string | null;
};

export type AdminBookingView = BookingRow & { customerName: string; providerName: string | null };

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function customerIds(roles: RoleRow[]) {
  const blocked = new Set(
    roles.filter((row) => row.role === "admin" || row.role === "provider").map((row) => row.userId),
  );
  return [
    ...new Set(
      roles
        .filter((row) => row.role === "customer" && !blocked.has(row.userId))
        .map((row) => row.userId),
    ),
  ];
}

export function providerIds(roles: RoleRow[]) {
  return [...new Set(roles.filter((row) => row.role === "provider").map((row) => row.userId))];
}

export function approvedProviderIds(roles: RoleRow[], applications: ApplicationRow[]) {
  const approved = new Set(
    applications.filter((row) => row.status === "approved").map((row) => row.userId),
  );
  return providerIds(roles).filter((id) => approved.has(id));
}

export function nameFor(profiles: ProfileRow[], id: string | null) {
  if (!id) return null;
  return profiles.find((profile) => profile.id === id)?.fullName || null;
}

export function presentBookings(
  bookings: BookingRow[],
  profiles: ProfileRow[],
): AdminBookingView[] {
  return bookings.map((booking) => ({
    ...booking,
    customerName: nameFor(profiles, booking.customerId) || "Customer",
    providerName: nameFor(profiles, booking.providerId),
  }));
}

export function buildAdminOverview(input: {
  now: Date;
  roles: RoleRow[];
  profiles: ProfileRow[];
  bookings: BookingRow[];
  payments: PaymentRow[];
  quotations: QuoteRow[];
  applications: ApplicationRow[];
}) {
  const year = lagosYear(input.now);
  const customers = customerIds(input.roles);
  const providers = approvedProviderIds(input.roles, input.applications);
  const bookings = presentBookings(input.bookings, input.profiles);
  const monthlyBookings = new Array(12).fill(0) as number[];
  const monthlyRevenue = new Array(12).fill(0) as number[];
  for (const booking of bookings) {
    const month = lagosMonth(booking.createdAt, year);
    if (month >= 0) monthlyBookings[month] += 1;
  }
  const verified = input.payments.filter((payment) => payment.verified);
  for (const payment of verified) {
    const month = lagosMonth(payment.createdAt, year);
    if (month >= 0) monthlyRevenue[month] += Number(payment.amount) || 0;
  }
  const statusCounts = Object.fromEntries(BOOKING_STATUSES.map((status) => [status, 0])) as Record<
    BookingStatus,
    number
  >;
  const categories = new Map<string, number>();
  for (const booking of bookings) {
    if (isBookingStatus(booking.status)) statusCounts[booking.status] += 1;
    const category = booking.category || "Other";
    categories.set(category, (categories.get(category) ?? 0) + 1);
  }
  const categoryTotal = bookings.length || 1;
  return {
    customers: customers.length,
    approvedProviders: providers.length,
    pendingApplications: input.applications.filter(
      (row) => row.status === "pending" || row.status === "under_review",
    ).length,
    bookings: bookings.length,
    pendingBookings: statusCounts.pending,
    confirmedBookings: statusCounts.confirmed,
    inProgressBookings: statusCounts.in_progress,
    completedBookings: statusCounts.completed,
    cancelledBookings: statusCounts.cancelled,
    pendingQuotations: input.quotations.filter((row) => PENDING_QUOTES.has(row.status)).length,
    quotationsSent: input.quotations.filter((row) => row.status === "quotation_sent").length,
    acceptedQuotations: input.quotations.filter(
      (row) => row.status === "accepted" || row.status === "converted",
    ).length,
    successfulPayments: verified.length,
    revenue: verified.reduce((total, payment) => total + (Number(payment.amount) || 0), 0),
    monthlyBookings,
    monthlyRevenue,
    monthLabels: MONTHS,
    statusCounts,
    categories: [...categories.entries()].map(([category, count]) => ({
      category,
      count,
      pct: (count / categoryTotal) * 100,
    })),
    recentBookings: [...bookings]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 8),
    recentQuotations: [...input.quotations]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 8),
  };
}

export function filterBookings(
  bookings: AdminBookingView[],
  filters: { query?: string; status?: string; service?: string; date?: string },
) {
  const query = filters.query?.trim().toLowerCase() ?? "";
  return bookings.filter((booking) => {
    if (filters.status && booking.status !== filters.status) return false;
    if (filters.service && booking.service !== filters.service) return false;
    if (filters.date && lagosDate(booking.scheduledFor) !== filters.date) return false;
    if (!query) return true;
    return [
      booking.reference,
      booking.customerName,
      booking.service,
      booking.providerName ?? "",
      booking.address ?? "",
    ]
      .join(" ")
      .toLowerCase()
      .includes(query);
  });
}
