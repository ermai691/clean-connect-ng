import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import {
  allowedBookingTransitions,
  approvedProviderIds,
  bookingTransitionError,
  buildAdminOverview,
  cancellationPreview,
  customerCancellationError,
  customerIds,
  filterBookings,
  lagosDate,
  providerAssignmentError,
  verifiedPaymentCovers,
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
assert.equal(cancellationPreview("pending").penalty, 0);
assert.equal(cancellationPreview("confirmed").penalty, 1000);
assert.equal(cancellationPreview("provider_assigned").penalty, 2000);
assert.equal(cancellationPreview("accepted").penalty, 2000);
assert.equal(cancellationPreview("on_the_way").penalty, 5000);
assert.equal(cancellationPreview("arrived").penalty, 5000);
assert.equal(cancellationPreview("in_progress").allowed, false);
assert.equal(cancellationPreview("completed").allowed, false);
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

const bookingFields = {
  id: "b1",
  createdAt: "2026-03-01T09:00:00.000Z",
  customerId: "c1",
  providerId: null,
  service: "House Cleaning",
  packageName: null,
  category: "Home",
  amount: 10000,
  scheduledFor: "2026-03-02T09:00:00.000Z",
  address: "Wuse",
  notes: null,
  reference: "CC-1",
  professionalPreference: null,
  status: "pending",
};
assert.equal(
  customerCancellationError(bookingFields, { ...bookingFields, status: "cancelled" }),
  null,
);
assert.equal(
  customerCancellationError(bookingFields, { ...bookingFields, status: "cancelled", id: "other" }),
  "Customers cannot change protected booking details.",
);
assert.equal(
  customerCancellationError(bookingFields, {
    ...bookingFields,
    status: "cancelled",
    createdAt: "2020-01-01T00:00:00.000Z",
  }),
  "Customers cannot change protected booking details.",
);
assert.equal(
  customerCancellationError(bookingFields, {
    ...bookingFields,
    status: "cancelled",
    address: "Other",
  }),
  "Customers cannot change protected booking details.",
);
assert.equal(
  customerCancellationError(bookingFields, {
    ...bookingFields,
    status: "cancelled",
    providerId: "p1",
  }),
  "Customers cannot change protected booking details.",
);
assert.equal(
  customerCancellationError(
    { ...bookingFields, status: "completed" },
    { ...bookingFields, status: "cancelled" },
  ),
  "This booking can no longer be cancelled.",
);

assert.equal(verifiedPaymentCovers(10000, []), false);
assert.equal(verifiedPaymentCovers(10000, [{ amount: 10000, verifiedAt: null }]), false);
assert.equal(
  verifiedPaymentCovers(10000, [{ amount: 10000, verifiedAt: "2026-03-01T00:00:00.000Z" }]),
  true,
);
assert.equal(
  verifiedPaymentCovers(10000, [
    { amount: 10000, verifiedAt: null },
    { amount: 4000, verifiedAt: "2026-03-01T00:00:00.000Z" },
  ]),
  false,
);
assert.equal(
  verifiedPaymentCovers(10000, [
    { amount: 6000, verifiedAt: "2026-03-01T00:00:00.000Z" },
    { amount: 4000, verifiedAt: "2026-03-02T00:00:00.000Z" },
  ]),
  true,
);

assert.equal(
  providerAssignmentError({
    status: "provider_assigned",
    previousProviderId: null,
    nextProviderId: "p1",
    approved: true,
  }),
  null,
);
assert.equal(
  providerAssignmentError({
    status: "provider_assigned",
    previousProviderId: null,
    nextProviderId: "p1",
    approved: false,
  }),
  "That provider is not approved.",
);
assert.equal(
  providerAssignmentError({
    status: "provider_assigned",
    previousProviderId: null,
    nextProviderId: null,
    approved: false,
  }),
  "This booking requires an approved provider.",
);
assert.equal(
  providerAssignmentError({
    status: "pending",
    previousProviderId: null,
    nextProviderId: "p9",
    approved: false,
  }),
  "That provider is not approved.",
);
assert.equal(
  providerAssignmentError({
    status: "accepted",
    previousProviderId: "p1",
    nextProviderId: "p1",
    approved: false,
  }),
  "That provider is not approved.",
);

const guardSql = readFileSync(
  "supabase/migrations/20261221120000_booking_update_guards.sql",
  "utf8",
);
const approvalAt = guardSql.indexOf("provider_is_approved");
const unchangedAt = guardSql.indexOf("new.status is not distinct from old.status then");
assert.ok(approvalAt > 0 && unchangedAt > approvalAt);
assert.match(guardSql, /to_jsonb\(new\) - 'status' - 'updated_at'/);
assert.match(guardSql, /The booking id cannot be changed/);
assert.match(guardSql, /The booking creation time cannot be changed/);
assert.match(guardSql, /sum\(amount\) filter \(where verified_at is not null\)/);

console.log("admin ops tests passed");
