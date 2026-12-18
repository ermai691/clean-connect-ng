import assert from "node:assert/strict";
import {
  allowedBookingTransitions,
  buildAdminOverview,
  customerIds,
  filterBookings,
  type BookingRow,
  type PaymentRow,
  type ProfileRow,
  type QuoteRow,
  type RoleRow,
} from "./admin-ops.ts";

assert.deepEqual(allowedBookingTransitions("pending"), ["confirmed", "cancelled", "rejected"]);
assert.deepEqual(allowedBookingTransitions("completed"), []);
assert.equal(allowedBookingTransitions("pending").includes("completed"), false);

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
  { amount: 10000, status: "successful", createdAt: "2026-03-01T10:00:00.000Z" },
  { amount: 50000, status: "pending", createdAt: "2026-03-01T10:00:00.000Z" },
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
  applications: [{ userId: "p1", status: "pending", services: [] }],
});
assert.equal(overview.customers, 1);
assert.equal(overview.approvedProviders, 2);
assert.equal(overview.revenue, 10000);
assert.equal(overview.successfulPayments, 1);
assert.equal(overview.pendingBookings, 1);
assert.equal(overview.monthlyBookings[2], 1);
assert.equal(overview.monthlyRevenue[2], 10000);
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
