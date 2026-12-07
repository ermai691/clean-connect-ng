import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  QUOTE_STATUS_LABEL,
  acceptQuotation,
  declineQuotation,
  fetchMyQuotationRequests,
  fetchQuotationForRequest,
  type Quotation,
  type QuotationRequest,
} from "@/lib/quotation-data";
import { QUOTE_SERVICES, ngn } from "@/lib/service-catalog";
import { SERVICE_IMAGES } from "@/lib/service-media";

const searchSchema = (search: Record<string, unknown>) => ({
  focus: search.focus === "request" || search.focus === "requests" ? search.focus : undefined,
});

export const Route = createFileRoute("/customer/quotations")({
  validateSearch: searchSchema,
  component: CustomerQuotations,
});

function CustomerQuotations() {
  const { focus } = Route.useSearch();
  const [requests, setRequests] = useState<QuotationRequest[]>([]);
  const [quotes, setQuotes] = useState<Record<string, Quotation | null>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [bookingId, setBookingId] = useState<string | null>(null);

  const load = async () => {
    const res = await fetchMyQuotationRequests();
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setRequests(res.requests);
    const pairs = await Promise.all(
      res.requests.map(async (request) => {
        const quote = await fetchQuotationForRequest(request.id);
        return [request.id, quote.ok ? quote.quotation : null] as const;
      }),
    );
    setQuotes(Object.fromEntries(pairs));
  };

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    if (!focus) return;
    document.getElementById(focus)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [focus]);

  return (
    <section className="cd-page">
      <h1>My Quotations</h1>
      <p>Request a quotation, then track the quotation CleanConnect sends back.</p>

      <div id="request">
        <h2>Request a Quotation</h2>
        <p>These services have no upfront price. Choose one to open its request form.</p>
        <div className="cx-grid">
          {QUOTE_SERVICES.map((service) => (
            <article className="cx-card" key={service.id}>
              <img src={SERVICE_IMAGES[service.id]} alt="" />
              <div>
                <h3>{service.name}</h3>
                <p>{service.shortDesc}</p>
                <strong>Quotation required</strong>
                <Link
                  to="/quote"
                  search={{ service: service.id, resume: undefined }}
                  className="pd-btn pd-btn-primary"
                >
                  Request a Quotation
                </Link>
              </div>
            </article>
          ))}
        </div>
      </div>

      <div id="requests" style={{ marginTop: "2rem" }}>
        <h2>My Quotation Requests</h2>
        {error && <p className="cd-error">{error}</p>}
        {bookingId && (
          <p>
            Booking created. Payment is still pending.{" "}
            <Link to="/customer/payments">Go to payments</Link>
          </p>
        )}
        {requests.length === 0 && <p>You have not requested a quotation yet.</p>}
        {requests.map((request) => {
          const quote = quotes[request.id];
          const expired = Boolean(
            quote?.valid_until && quote.valid_until < new Date().toISOString().slice(0, 10),
          );
          return (
            <article
              key={request.id}
              className="pd-card"
              style={{ marginBottom: "1rem", padding: "1rem" }}
            >
              <h3>
                {request.reference} · {request.service_name}
              </h3>
              <p>Status: {QUOTE_STATUS_LABEL[request.status] ?? request.status}</p>
              <p>Submitted: {new Date(request.created_at).toLocaleString()}</p>
              {request.inspection_status !== "not_required" && (
                <p>
                  Inspection: {request.inspection_status}
                  {request.inspection_at
                    ? ` · ${new Date(request.inspection_at).toLocaleString()}`
                    : ""}
                </p>
              )}
              {quote && !quote.is_draft && (
                <div>
                  <p>Quoted total: {ngn(quote.amount)}</p>
                  {quote.estimated_duration && <p>Estimated time: {quote.estimated_duration}</p>}
                  {quote.valid_until && (
                    <p>
                      Valid until: {quote.valid_until}
                      {expired ? " (expired)" : ""}
                    </p>
                  )}
                  {quote.description && <p>{quote.description}</p>}
                  {quote.terms && <p>{quote.terms}</p>}
                  <ul>
                    {(quote.breakdown ?? []).map((line) => (
                      <li key={line.label}>
                        {line.label}: {ngn(line.amount)}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {request.status === "quotation_sent" && quote && !expired && (
                <div style={{ display: "flex", gap: "0.5rem" }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={busy === request.id}
                    onClick={async () => {
                      setBusy(request.id);
                      const res = await acceptQuotation(request.id);
                      setBusy(null);
                      if (!res.ok) setError(res.error);
                      else {
                        setBookingId(res.bookingId);
                        await load();
                      }
                    }}
                  >
                    Accept and continue to payment
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline"
                    disabled={busy === request.id}
                    onClick={async () => {
                      setBusy(request.id);
                      const res = await declineQuotation(request.id);
                      setBusy(null);
                      if (!res.ok) setError(res.error);
                      else await load();
                    }}
                  >
                    Decline
                  </button>
                </div>
              )}
              {request.status === "converted" && (
                <p>
                  This quotation has been turned into a booking. Payment stays pending until it
                  succeeds.
                </p>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
