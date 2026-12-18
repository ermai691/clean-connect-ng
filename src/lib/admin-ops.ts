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
};
export type PaymentRow = { amount: number; status: string; createdAt: string };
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

function monthIndex(iso: string, year: number) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime()) || date.getFullYear() !== year) return -1;
  return date.getMonth();
}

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
  const year = input.now.getFullYear();
  const customers = customerIds(input.roles);
  const providers = providerIds(input.roles);
  const bookings = presentBookings(input.bookings, input.profiles);
  const monthlyBookings = new Array(12).fill(0) as number[];
  const monthlyRevenue = new Array(12).fill(0) as number[];
  for (const booking of bookings) {
    const month = monthIndex(booking.createdAt, year);
    if (month >= 0) monthlyBookings[month] += 1;
  }
  const successful = input.payments.filter((payment) => payment.status === "successful");
  for (const payment of successful) {
    const month = monthIndex(payment.createdAt, year);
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
    successfulPayments: successful.length,
    revenue: successful.reduce((total, payment) => total + (Number(payment.amount) || 0), 0),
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
    if (filters.date && !booking.scheduledFor.startsWith(filters.date)) return false;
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
