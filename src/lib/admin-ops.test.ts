import assert from "node:assert/strict";
import {
  allowedBookingTransitions,
  approvedProviderIds,
  bookingTransitionError,
  buildAdminOverview,
  customerIds,
  filterBookings,
  lagosDate,
  type BookingRow,
  type PaymentRow,
  type ProfileRow,
  type QuoteRow,
  type RoleRow,
} from "./admin-ops.ts";

assert.deepEqual(allowedBookingTransitions("pending"), ["confirmed", "cancelled", "rejected"]);
assert.deepEqual(allowedBookingTransitions("completed"), []);
assert.equal(allowedBookingTransitions("pending").includes("completed"), false);

assert.equal(
  bookingTransitionError("pending", "confirmed", { providerId: null, paymentVerified: false }),
  "A booking cannot be confirmed until a verified payment exists.",
);
assert.equal(
  bookingTransitionError("pending", "confirmed", { providerId: null, paymentVerified: true }),
  null,
);
assert.equal(
  bookingTransitionError("pending", "completed", { providerId: "p1", paymentVerified: true }),
  "That status change is not allowed.",
);
assert.equal(
  bookingTransitionError("confirmed", "provider_assigned", {
    providerId: null,
    paymentVerified: true,
  }),
  "Assign a provider before using this status.",
);
assert.equal(
  bookingTransitionError("in_progress", "completed", { providerId: "p1", paymentVerified: false }),
  "A booking cannot be completed until a verified payment exists.",
);
assert.equal(lagosDate("2026-03-01T23:30:00.000Z"), "2026-03-02");

const roles: RoleRow[] = [
  { userId: "c1", role: "customer" },
  { userId: "both", role: "customer" },
  { userId: "both", role: "provider" },
  { userId: "admin", role: "admin" },
  { userId: "p1", role: "provider" },
];
assert.deepEqual(customerIds(roles), ["c1"]);

const profiles: ProfileRow[] = [
  {
    id: "c1",
    fullName: "Ada",
    email: "ada@example.com",
    phone: null,
    city: null,
    state: null,
    createdAt: "2026-01-01",
  },
];
const bookings: BookingRow[] = [
  {
    id: "b1",
    reference: "CC-1",
    customerId: "c1",
    providerId: null,
    service: "House Cleaning",
    category: "Home Cleaning",
    packageName: null,
    amount: 10000,
    scheduledFor: "2026-03-02T09:00:00.000Z",
    address: "Wuse",
    notes: null,
    status: "pending",
    createdAt: "2026-03-01T09:00:00.000Z",
  },
];
const payments: PaymentRow[] = [
  { amount: 10000, status: "successful", createdAt: "2026-03-01T10:00:00.000Z", verified: false },
  { amount: 50000, status: "pending", createdAt: "2026-03-01T10:00:00.000Z", verified: false },
  { amount: 4000, status: "successful", createdAt: "2026-03-04T10:00:00.000Z", verified: true },
];
const quotations: QuoteRow[] = [
  {
    id: "q1",
    reference: "Q-1",
    customerId: "c1",
    customerName: "Ada",
    serviceName: "Office",
    status: "quotation_sent",
    createdAt: "2026-02-01",
  },
];
const overview = buildAdminOverview({
  now: new Date("2026-06-01T00:00:00.000Z"),
  roles,
  profiles,
  bookings,
  payments,
  quotations,
  applications: [{ userId: "p1", status: "approved", services: ["Office"] }],
});
assert.equal(overview.customers, 1);
assert.equal(overview.approvedProviders, 1);
assert.deepEqual(
  approvedProviderIds(roles, [{ userId: "p1", status: "pending", services: [] }]),
  [],
);
assert.equal(overview.revenue, 4000);
assert.equal(overview.successfulPayments, 1);
assert.equal(overview.pendingBookings, 1);
assert.equal(overview.monthlyBookings[2], 1);
assert.equal(overview.monthlyRevenue[2], 4000);
assert.equal(overview.quotationsSent, 1);

const visible = filterBookings(overview.recentBookings, {
  query: "wuse",
  status: "pending",
  service: "House Cleaning",
  date: "2026-03-02",
});
assert.equal(visible.length, 1);
assert.equal(filterBookings(overview.recentBookings, { status: "completed" }).length, 0);

console.log("admin ops tests passed");
