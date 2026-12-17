import { useEffect, useState } from "react";
import {
  QUOTE_STATUS_LABEL,
  addStaffNote,
  fetchAllQuotationRequests,
  fetchQuoteAttachments,
  fetchQuotationForRequest,
  fetchStaffNotes,
  issueQuotation,
  scheduleInspection,
  setRequestStatus,
  signedAttachmentUrl,
  type Quotation,
  type QuotationRequest,
  type QuotationStatus,
  type QuoteAttachment,
  type QuoteLine,
  type StaffNote,
} from "@/lib/quotation-data";
import { ngn } from "@/lib/service-catalog";

const STATUSES: QuotationStatus[] = [
  "pending_review",
  "under_review",
  "info_requested",
  "inspection_requested",
  "inspection_scheduled",
  "quotation_preparing",
  "quotation_sent",
  "accepted",
  "declined",
  "expired",
  "converted",
];

export function AdminQuotations() {
  const [requests, setRequests] = useState<QuotationRequest[]>([]);
  const [selected, setSelected] = useState<QuotationRequest | null>(null);
  const [quote, setQuote] = useState<Quotation | null>(null);
  const [files, setFiles] = useState<QuoteAttachment[]>([]);
  const [notes, setNotes] = useState<StaffNote[]>([]);
  const [lines, setLines] = useState<QuoteLine[]>([{ label: "Labour", amount: 0, quantity: 1 }]);
  const [scope, setScope] = useState("");
  const [terms, setTerms] = useState("");
  const [duration, setDuration] = useState("");
  const [validUntil, setValidUntil] = useState("");
  const [note, setNote] = useState("");
  const [inspectionAt, setInspectionAt] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const res = await fetchAllQuotationRequests();
    if (!res.ok) setError(res.error);
    else setRequests(res.requests);
  };

  useEffect(() => {
    void load();
  }, []);

  const open = async (request: QuotationRequest) => {
    setSelected(request);
    setError(null);
    const [quotation, attachments, staff] = await Promise.all([
      fetchQuotationForRequest(request.id),
      fetchQuoteAttachments(request.id),
      fetchStaffNotes(request.id),
    ]);
    const current = quotation.ok ? quotation.quotation : null;
    setQuote(current);
    setLines(
      current?.breakdown?.length
        ? current.breakdown
        : [{ label: "Labour", amount: 0, quantity: 1 }],
    );
    setScope(current?.description ?? request.description ?? "");
    setTerms(current?.terms ?? "");
    setDuration(current?.estimated_duration ?? "");
    setValidUntil(current?.valid_until ?? "");
    setFiles(attachments.ok ? attachments.files : []);
    setNotes(staff.ok ? staff.notes : []);
  };

  const total = lines.reduce(
    (sum, line) => sum + Number(line.amount || 0) * Number(line.quantity || 1),
    0,
  );

  const saveQuote = async (send: boolean) => {
    if (!selected) return;
    setBusy(true);
    const res = await issueQuotation({
      requestId: selected.id,
      amount: total,
      breakdown: lines,
      description: scope,
      terms,
      estimatedDuration: duration,
      validUntil,
      send,
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    await load();
    await open({ ...selected, status: send ? "quotation_sent" : selected.status });
  };

  return (
    <section className="pd-animate">
      <h2 className="pd-section-title">Quotations</h2>
      <p>
        Review requests, schedule an inspection, and send an itemised quotation. Customers never see
        staff notes.
      </p>
      {error && <p style={{ color: "#dc2626" }}>{error}</p>}
      <div
        style={{ display: "grid", gridTemplateColumns: "minmax(220px, 320px) 1fr", gap: "1rem" }}
      >
        <div>
          {requests.length === 0 && <p>No quotation requests yet.</p>}
          {requests.map((request) => (
            <button
              key={request.id}
              type="button"
              className="btn btn-outline"
              style={{ display: "block", width: "100%", textAlign: "left", marginBottom: 8 }}
              onClick={() => void open(request)}
            >
              <strong>{request.reference}</strong>
              <div>{request.service_name}</div>
              <div>{QUOTE_STATUS_LABEL[request.status] ?? request.status}</div>
            </button>
          ))}
        </div>
        {selected && (
          <div>
            <h3>
              {selected.reference} · {selected.service_name}
            </h3>
            <p>
              {selected.customer_name} · {selected.customer_phone || "No phone"} ·{" "}
              {selected.customer_email || "No email"}
            </p>
            <p>{selected.full_address || "No address"}</p>
            <p>{selected.description}</p>
            <pre style={{ whiteSpace: "pre-wrap" }}>
              {JSON.stringify(selected.details, null, 2)}
            </pre>
            <p>
              Inspection: {selected.inspection_status}
              {selected.inspection_at
                ? ` · ${new Date(selected.inspection_at).toLocaleString()}`
                : ""}
            </p>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {files.map((file) => (
                <button
                  key={file.id}
                  type="button"
                  className="btn btn-outline"
                  onClick={async () => {
                    const link = await signedAttachmentUrl(file.storage_path);
                    if (link.ok) window.open(link.url, "_blank", "noopener");
                    else setError(link.error);
                  }}
                >
                  {file.file_name}
                </button>
              ))}
            </div>
            <label className="cd-field">
              <span>Status</span>
              <select
                value={selected.status}
                onChange={async (e) => {
                  const status = e.target.value as QuotationStatus;
                  if (status === "accepted" || status === "converted") {
                    setError(
                      "Only the customer can accept a quotation and convert it to a booking.",
                    );
                    return;
                  }
                  const res = await setRequestStatus(selected.id, status);
                  if (!res.ok) setError(res.error);
                  else await load();
                }}
              >
                {STATUSES.map((status) => (
                  <option
                    key={status}
                    value={status}
                    disabled={status === "accepted" || status === "converted"}
                  >
                    {QUOTE_STATUS_LABEL[status]}
                  </option>
                ))}
              </select>
            </label>
            <label className="cd-field">
              <span>Inspection date and time</span>
              <input
                type="datetime-local"
                value={inspectionAt}
                onChange={(e) => setInspectionAt(e.target.value)}
              />
            </label>
            <button
              type="button"
              className="btn btn-outline"
              onClick={async () => {
                if (!inspectionAt) return;
                const res = await scheduleInspection(
                  selected.id,
                  new Date(inspectionAt).toISOString(),
                );
                if (!res.ok) setError(res.error);
                else await load();
              }}
            >
              Schedule inspection
            </button>
            <h4>Staff notes</h4>
            {notes.map((item) => (
              <p key={item.id}>{item.body}</p>
            ))}
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              placeholder="Internal note"
            />
            <button
              type="button"
              className="btn btn-outline"
              onClick={async () => {
                if (!note.trim()) return;
                const res = await addStaffNote(selected.id, note);
                if (!res.ok) setError(res.error);
                else {
                  setNote("");
                  await open(selected);
                }
              }}
            >
              Save note
            </button>
            <h4>Quotation</h4>
            {lines.map((line, index) => (
              <div
                key={index}
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 90px 140px",
                  gap: 8,
                  marginBottom: 8,
                }}
              >
                <input
                  value={line.label}
                  onChange={(e) =>
                    setLines((current) =>
                      current.map((item, i) =>
                        i === index ? { ...item, label: e.target.value } : item,
                      ),
                    )
                  }
                  placeholder="Line item"
                />
                <input
                  type="number"
                  min={1}
                  value={line.quantity ?? 1}
                  aria-label="Quantity"
                  onChange={(e) =>
                    setLines((current) =>
                      current.map((item, i) =>
                        i === index ? { ...item, quantity: Number(e.target.value) } : item,
                      ),
                    )
                  }
                />
                <input
                  type="number"
                  min={0}
                  aria-label="Unit amount in naira"
                  value={line.amount}
                  onChange={(e) =>
                    setLines((current) =>
                      current.map((item, i) =>
                        i === index ? { ...item, amount: Number(e.target.value) } : item,
                      ),
                    )
                  }
                />
              </div>
            ))}
            <button
              type="button"
              className="btn btn-outline"
              onClick={() =>
                setLines((current) => [...current, { label: "", amount: 0, quantity: 1 }])
              }
            >
              Add line
            </button>
            <p>Total {ngn(total)}</p>
            <label className="cd-field">
              <span>Scope of work</span>
              <textarea value={scope} onChange={(e) => setScope(e.target.value)} rows={3} />
            </label>
            <label className="cd-field">
              <span>Terms</span>
              <textarea value={terms} onChange={(e) => setTerms(e.target.value)} rows={2} />
            </label>
            <label className="cd-field">
              <span>Estimated time</span>
              <input value={duration} onChange={(e) => setDuration(e.target.value)} />
            </label>
            <label className="cd-field">
              <span>Valid until</span>
              <input
                type="date"
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
              />
            </label>
            <div style={{ display: "flex", gap: 8 }}>
              <button
                type="button"
                className="btn btn-outline"
                disabled={busy}
                onClick={() => void saveQuote(false)}
              >
                Save draft
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={busy}
                onClick={() => void saveQuote(true)}
              >
                Send quotation
              </button>
            </div>
            {quote?.booking_id && <p>Linked booking: {quote.booking_id}</p>}
          </div>
        )}
      </div>
    </section>
  );
}
