import { useEffect, useMemo, useState } from "react";
import { AdminProviderApplications } from "@/components/AdminProviderApplications";
import {
  loadAdminBookings,
  loadAdminCustomers,
  loadAdminOverview,
  loadAdminProviders,
  updateAdminBookingStatus,
} from "@/lib/admin-data.functions";
import { BOOKING_STATUSES, allowedBookingTransitions, filterBookings } from "@/lib/admin-ops";

function money(value: number) {
  return `₦${Math.round(value).toLocaleString("en-NG")}`;
}

function when(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString("en-NG");
}

function Notice({ error, loading }: { error: string; loading: boolean }) {
  if (loading) return <p className="ad-note">Loading records…</p>;
  if (error)
    return (
      <p className="auth-error" role="alert">
        {error}
      </p>
    );
  return null;
}

function Bars({
  labels,
  values,
  moneyValues,
}: {
  labels: string[];
  values: number[];
  moneyValues?: boolean;
}) {
  const max = Math.max(...values, 0);
  return (
    <div
      className="pd-bars"
      role="img"
      aria-label={max === 0 ? "Chart with no data yet" : "Monthly chart"}
    >
      {labels.map((label, index) => (
        <div className="pd-bar-col" key={label}>
          <div className="pd-bar-track">
            <div
              className="pd-bar-fill"
              style={{
                height: max === 0 ? "2px" : `${Math.max(4, ((values[index] ?? 0) / max) * 100)}%`,
              }}
              title={moneyValues ? money(values[index] ?? 0) : String(values[index] ?? 0)}
            />
          </div>
          <span>{label}</span>
        </div>
      ))}
    </div>
  );
}

export function AdminOverview() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [overview, setOverview] = useState<Awaited<ReturnType<typeof loadAdminOverview>> | null>(
    null,
  );

  useEffect(() => {
    void loadAdminOverview()
      .then((result) => {
        if (!result.ok) setError(result.error);
        setOverview(result);
      })
      .catch(() => setError("The dashboard records could not be loaded."))
      .finally(() => setLoading(false));
  }, []);

  const stats = overview && overview.ok ? overview.overview : null;
  const cards = stats
    ? [
        ["Customers", stats.customers],
        ["Approved providers", stats.approvedProviders],
        ["Pending applications", stats.pendingApplications],
        ["Bookings", stats.bookings],
        ["Pending bookings", stats.pendingBookings],
        ["Confirmed bookings", stats.confirmedBookings],
        ["In progress", stats.inProgressBookings],
        ["Completed bookings", stats.completedBookings],
        ["Cancelled bookings", stats.cancelledBookings],
        ["Pending quotations", stats.pendingQuotations],
        ["Quotations sent", stats.quotationsSent],
        ["Accepted quotations", stats.acceptedQuotations],
        ["Verified payments", stats.successfulPayments],
        ["Verified revenue", money(stats.revenue)],
      ]
    : [];

  return (
    <section className="pd-animate">
      <h2 className="pd-section-title">Overview</h2>
      <Notice error={error} loading={loading} />
      {stats && (
        <>
          <p className="ad-note">
            Verified revenue stays at zero until a payment-provider webhook is connected. A payment
            row marked successful by a customer is not counted.
          </p>
          <section className="pd-stats">
            {cards.map(([label, value]) => (
              <article className="pd-card pd-stat" key={String(label)}>
                <div className="pd-stat-body">
                  <span className="pd-stat-label">{label}</span>
                  <span className="pd-stat-value">{value}</span>
                </div>
              </article>
            ))}
          </section>
          <section className="pd-grid pd-grid-2">
            <article className="pd-card">
              <h3>Monthly bookings</h3>
              <Bars labels={stats.monthLabels} values={stats.monthlyBookings} />
            </article>
            <article className="pd-card">
              <h3>Monthly revenue</h3>
              <Bars labels={stats.monthLabels} values={stats.monthlyRevenue} moneyValues />
            </article>
          </section>
          <section className="pd-grid pd-grid-2">
            <article className="pd-card">
              <h3>Booking status</h3>
              {stats.bookings === 0 ? (
                <p className="ad-note">No bookings yet.</p>
              ) : (
                <ul className="ad-simple-list">
                  {Object.entries(stats.statusCounts).map(([status, count]) => (
                    <li key={status}>
                      <strong>{status.replaceAll("_", " ")}</strong>
                      <span>{count}</span>
                    </li>
                  ))}
                </ul>
              )}
            </article>
            <article className="pd-card">
              <h3>Service categories</h3>
              {stats.categories.length === 0 ? (
                <p className="ad-note">No bookings yet.</p>
              ) : (
                <ul className="ad-simple-list">
                  {stats.categories.map((item) => (
                    <li key={item.category}>
                      <strong>{item.category}</strong>
                      <span>
                        {item.count} · {item.pct.toFixed(0)}%
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </article>
          </section>
          <section className="pd-grid pd-grid-2">
            <article className="pd-card">
              <h3>Recent bookings</h3>
              {stats.recentBookings.length === 0 ? (
                <p className="ad-note">No bookings yet.</p>
              ) : (
                <ul className="ad-simple-list">
                  {stats.recentBookings.map((booking) => (
                    <li key={booking.id}>
                      <div>
                        <strong>{booking.customerName}</strong>
                        <em>
                          {booking.service} · {booking.status}
                        </em>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </article>
            <article className="pd-card">
              <h3>Recent quotation requests</h3>
              {stats.recentQuotations.length === 0 ? (
                <p className="ad-note">No quotation requests yet.</p>
              ) : (
                <ul className="ad-simple-list">
                  {stats.recentQuotations.map((quote) => (
                    <li key={quote.id}>
                      <div>
                        <strong>{quote.customerName}</strong>
                        <em>
                          {quote.serviceName} · {quote.status.replaceAll("_", " ")}
                        </em>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </article>
          </section>
        </>
      )}
    </section>
  );
}

type BookingRecord =
  Awaited<ReturnType<typeof loadAdminBookings>> extends { bookings: infer T }
    ? T extends Array<infer Item>
      ? Item
      : never
    : never;

export function AdminBookings() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [service, setService] = useState("");
  const [date, setDate] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [nextStatus, setNextStatus] = useState("");

  const load = async () => {
    const result = await loadAdminBookings();
    if (!result.ok) {
      setError(result.error);
      setBookings([]);
      return;
    }
    setError("");
    setBookings(result.bookings);
  };

  useEffect(() => {
    void load()
      .catch(() => setError("Bookings could not be loaded."))
      .finally(() => setLoading(false));
  }, []);

  const services = [...new Set(bookings.map((booking) => booking.service))].sort();
  const visible = useMemo(
    () => filterBookings(bookings, { query, status, service, date }),
    [bookings, query, status, service, date],
  );
  const current = bookings.find((booking) => booking.id === selected) ?? null;
  const choices = current ? allowedBookingTransitions(current.status) : [];

  const save = async () => {
    if (!current || !nextStatus) return;
    const result = await updateAdminBookingStatus({
      data: { bookingId: current.id, status: nextStatus as (typeof BOOKING_STATUSES)[number] },
    });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setNextStatus("");
    await load();
  };

  return (
    <section className="pd-animate">
      <h2 className="pd-section-title">Bookings</h2>
      <div className="pd-grid pd-grid-2">
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search bookings"
        />
        <select value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="">All statuses</option>
          {BOOKING_STATUSES.map((item) => (
            <option key={item} value={item}>
              {item.replaceAll("_", " ")}
            </option>
          ))}
        </select>
        <select value={service} onChange={(event) => setService(event.target.value)}>
          <option value="">All services</option>
          {services.map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
        <input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
      </div>
      <Notice error={error} loading={loading} />
      {!loading && visible.length === 0 && (
        <p className="ad-note">No bookings match these filters.</p>
      )}
      <div className="ad-table-wrap">
        <table className="ad-table">
          <thead>
            <tr>
              <th>Reference</th>
              <th>Customer</th>
              <th>Service</th>
              <th>When</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((booking) => (
              <tr key={booking.id} onClick={() => setSelected(booking.id)}>
                <td>{booking.reference}</td>
                <td>{booking.customerName}</td>
                <td>{booking.service}</td>
                <td>{when(booking.scheduledFor)}</td>
                <td>{booking.status.replaceAll("_", " ")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {current && (
        <article className="pd-card">
          <h3>{current.reference}</h3>
          <p>
            {current.customerName}
            {current.customerEmail ? ` · ${current.customerEmail}` : ""}
            {current.customerPhone ? ` · ${current.customerPhone}` : ""}
          </p>
          <p>
            {current.service}
            {current.packageName ? ` · ${current.packageName}` : ""} · {current.category}
          </p>
          <p>{current.address || "No address saved"}</p>
          <p>Scheduled {when(current.scheduledFor)}</p>
          <p>Provider: {current.providerName || "Not assigned"}</p>
          {current.notes && <p>{current.notes}</p>}
          <p>Amount {money(current.amount)}</p>
          {current.status === "cancelled" && (
            <>
              <p>Previous status: {(current.previousStatus || "Unknown").replaceAll("_", " ")}</p>
              <p>Cancelled: {current.cancelledAt ? when(current.cancelledAt) : "—"}</p>
              <p>Reason: {current.cancellationReason || "—"}</p>
              <p>
                Penalty assessed:{" "}
                {current.cancellationPenalty == null
                  ? "No fixed fee. Support must review the work already completed."
                  : money(current.cancellationPenalty)}
              </p>
              <p>
                Collected:{" "}
                {current.penaltyCollectedAt
                  ? when(current.penaltyCollectedAt)
                  : "Not collected. An assessed fee is not verified revenue."}
              </p>
            </>
          )}
          {choices.length === 0 ? (
            <p className="ad-note">No further status change is allowed.</p>
          ) : (
            <div className="ad-req-actions">
              <select value={nextStatus} onChange={(event) => setNextStatus(event.target.value)}>
                <option value="">Choose the next status</option>
                {choices.map((item) => (
                  <option key={item} value={item}>
                    {item.replaceAll("_", " ")}
                  </option>
                ))}
              </select>
              <button type="button" className="ad-btn ok" onClick={() => void save()}>
                Update status
              </button>
            </div>
          )}
        </article>
      )}
    </section>
  );
}

export function AdminCustomers() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [customers, setCustomers] = useState<
    Awaited<ReturnType<typeof loadAdminCustomers>>["customers"]
  >([]);

  useEffect(() => {
    void loadAdminCustomers()
      .then((result) => {
        if (!result.ok) {
          setError(result.error);
          return;
        }
        setCustomers(result.customers);
      })
      .catch(() => setError("Customers could not be loaded."))
      .finally(() => setLoading(false));
  }, []);

  const visible = customers.filter((customer) => {
    const text = `${customer.fullName} ${customer.email} ${customer.phone ?? ""}`.toLowerCase();
    return text.includes(query.trim().toLowerCase());
  });
  const current = customers.find((customer) => customer.id === selected) ?? null;

  return (
    <section className="pd-animate">
      <h2 className="pd-section-title">Customers</h2>
      <input
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search customers"
      />
      <Notice error={error} loading={loading} />
      {!loading && visible.length === 0 && <p className="ad-note">No customers found.</p>}
      <ul className="ad-simple-list">
        {visible.map((customer) => (
          <li key={customer.id}>
            <button type="button" onClick={() => setSelected(customer.id)}>
              <strong>{customer.fullName}</strong>
              <em>{customer.email}</em>
            </button>
          </li>
        ))}
      </ul>
      {current && (
        <article className="pd-card">
          <h3>{current.fullName}</h3>
          <p>
            {current.email}
            {current.phone ? ` · ${current.phone}` : ""}
          </p>
          <p>
            Registered {when(current.createdAt)}
            {current.city ? ` · ${current.city}` : ""}
            {current.state ? `, ${current.state}` : ""}
          </p>
          <h3>Addresses</h3>
          {current.addresses.length === 0 ? (
            <p className="ad-note">No saved addresses.</p>
          ) : (
            <ul>
              {current.addresses.map((address) => (
                <li key={`${address.label}-${address.street}`}>
                  {address.label}: {address.street}
                  {address.city ? `, ${address.city}` : ""}
                </li>
              ))}
            </ul>
          )}
          <h3>Bookings</h3>
          {current.bookings.length === 0 ? (
            <p className="ad-note">No bookings.</p>
          ) : (
            <ul>
              {current.bookings.map((booking) => (
                <li key={booking.id}>
                  {booking.reference} · {booking.service} · {booking.status} ·{" "}
                  {when(booking.scheduledFor)}
                </li>
              ))}
            </ul>
          )}
          <h3>Quotations</h3>
          {current.quotations.length === 0 ? (
            <p className="ad-note">No quotations.</p>
          ) : (
            <ul>
              {current.quotations.map((quote) => (
                <li key={quote.id}>
                  {quote.reference} · {quote.serviceName} · {quote.status.replaceAll("_", " ")}
                </li>
              ))}
            </ul>
          )}
        </article>
      )}
    </section>
  );
}

export function AdminProviders() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [providers, setProviders] = useState<
    Awaited<ReturnType<typeof loadAdminProviders>>["providers"]
  >([]);

  useEffect(() => {
    void loadAdminProviders()
      .then((result) => {
        if (!result.ok) {
          setError(result.error);
          return;
        }
        setProviders(result.providers);
      })
      .catch(() => setError("Providers could not be loaded."))
      .finally(() => setLoading(false));
  }, []);

  const current = providers.find((provider) => provider.id === selected) ?? null;

  return (
    <section className="pd-animate">
      <AdminProviderApplications />
      <h2 className="pd-section-title">Approved providers</h2>
      <Notice error={error} loading={loading} />
      {!loading && providers.length === 0 && <p className="ad-note">No approved providers yet.</p>}
      <ul className="ad-simple-list">
        {providers.map((provider) => (
          <li key={provider.id}>
            <button type="button" onClick={() => setSelected(provider.id)}>
              <strong>{provider.fullName}</strong>
              <em>{provider.verified ? "Verified" : provider.approvalStatus}</em>
            </button>
          </li>
        ))}
      </ul>
      {current && (
        <article className="pd-card">
          <h3>{current.fullName}</h3>
          <p>Services: {current.services.length ? current.services.join(", ") : "Not listed"}</p>
          <p>Approval: {current.approvalStatus}</p>
          <p>
            Verification:{" "}
            {current.verified ? "Verified" : "Not verified from an approved application"}
          </p>
          <p>
            Rating: {current.reviewCount ? current.rating.toFixed(1) : "No rating"} ·{" "}
            {current.reviewCount} reviews
          </p>
          <p>Availability: {current.availability}</p>
          <h3>Bookings</h3>
          {current.bookings.length === 0 ? (
            <p className="ad-note">No assigned bookings.</p>
          ) : (
            <ul>
              {current.bookings.map((booking) => (
                <li key={booking.id}>
                  {booking.reference} · {booking.customerName} · {booking.service} ·{" "}
                  {booking.status}
                </li>
              ))}
            </ul>
          )}
        </article>
      )}
    </section>
  );
}
