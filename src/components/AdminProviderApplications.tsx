import { useEffect, useState } from "react";
import { listProviderApplications, reviewProviderApplication } from "@/lib/registration.functions";

type Application = {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  status: string;
  details: unknown;
  review_note: string | null;
  created_at: string;
  documents: Record<string, string>;
};

function servicesOf(details: unknown) {
  if (!details || typeof details !== "object" || !("services" in details)) return "";
  const services = (details as { services?: unknown }).services;
  return Array.isArray(services)
    ? services.filter((item) => typeof item === "string").join(", ")
    : "";
}

export function AdminProviderApplications() {
  const [rows, setRows] = useState<Application[]>([]);
  const [error, setError] = useState("");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState("");

  const load = async () => {
    try {
      const result = await listProviderApplications();
      if (!result.ok) {
        setError(result.error);
        setRows([]);
        return;
      }
      setError("");
      setRows(result.applications as Application[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load applications.");
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const review = async (id: string, status: "under_review" | "approved" | "rejected") => {
    setBusyId(id);
    setError("");
    try {
      const result = await reviewProviderApplication({
        data: { applicationId: id, status, note: notes[id]?.trim() || undefined },
      });
      if (!result.ok) setError(result.error);
      else await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the application.");
    } finally {
      setBusyId("");
    }
  };

  return (
    <article className="pd-card pd-animate">
      <header className="pd-card-head">
        <h2>
          <i className="fas fa-user-clock" /> Provider applications
        </h2>
        <span className="pd-tag">{rows.length}</span>
      </header>
      {error && (
        <p className="auth-error" role="alert">
          {error}
        </p>
      )}
      {rows.length === 0 ? (
        <p className="ad-note">
          Real provider applications will appear here after someone applies.
        </p>
      ) : (
        <ul className="ad-requests">
          {rows.map((row) => (
            <li key={row.id}>
              <span className="pd-avatar" aria-hidden="true">
                <i className="fas fa-user-tie" />
              </span>
              <div>
                <strong>{row.full_name}</strong>
                <em>
                  {row.email}
                  {row.phone ? ` · ${row.phone}` : ""}
                </em>
                <em>
                  {servicesOf(row.details) || "No services listed"} · {row.status.replace("_", " ")}
                </em>
                {row.review_note && <em>Note: {row.review_note}</em>}
                <input
                  value={notes[row.id] ?? ""}
                  onChange={(e) =>
                    setNotes((current) => ({ ...current, [row.id]: e.target.value }))
                  }
                  placeholder="Review note"
                  maxLength={500}
                />
                <em>
                  {Object.entries(row.documents).map(([name, url]) => (
                    <a key={name} href={url} target="_blank" rel="noreferrer">
                      {name}{" "}
                    </a>
                  ))}
                </em>
              </div>
              <div className="ad-req-actions">
                <button
                  type="button"
                  className="ad-btn info"
                  disabled={busyId === row.id}
                  onClick={() => void review(row.id, "under_review")}
                >
                  Review
                </button>
                <button
                  type="button"
                  className="ad-btn ok"
                  disabled={busyId === row.id}
                  onClick={() => void review(row.id, "approved")}
                >
                  Approve
                </button>
                <button
                  type="button"
                  className="ad-btn bad"
                  disabled={busyId === row.id}
                  onClick={() => void review(row.id, "rejected")}
                >
                  Reject
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
