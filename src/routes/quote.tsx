import { createFileRoute, useNavigate, useSearch } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Nav, Footer } from "@/components/Nav";
import {
  QUOTE_SERVICES,
  findService,
  resolveServiceId,
  type FormFieldKey,
} from "@/lib/service-catalog";
import {
  attachQuotePhotos,
  submitQuotationRequest,
  validateQuotePhotos,
  MAX_QUOTE_PHOTOS,
} from "@/lib/quotation-data";
import { supabase } from "@/integrations/supabase/client";
import {
  clearQuoteDraft,
  loadQuotePhotos,
  newIdempotencyKey,
  readQuoteDraft,
  saveQuoteDraft,
  saveQuotePhotos,
} from "@/lib/quote-draft";

export const Route = createFileRoute("/quote")({
  validateSearch: (s: Record<string, unknown>) => ({
    service: typeof s.service === "string" ? s.service : undefined,
    resume: s.resume === "1" ? "1" : undefined,
  }),
  component: QuoteFormPage,
});

const FIELD_LABELS: Record<FormFieldKey, string> = {
  property_type: "Property type",
  property_size: "Approximate size",
  bedrooms: "Number of bedrooms",
  bathrooms: "Number of bathrooms",
  rooms: "Number of rooms",
  restrooms: "Number of restrooms",
  floors: "Number of floors",
  occupied: "Is the property occupied?",
  kitchen_condition: "Kitchen condition",
  bathroom_condition: "Bathroom condition",
  frequency: "Cleaning frequency",
  event_type: "Event type",
  attendance: "Expected number of guests",
  venue_size: "Venue size",
  event_timing: "When should cleaning happen?",
  event_start: "Event start time",
  event_finish: "Event finish time",
  construction_status: "Construction status",
  debris_level: "Dust or debris level",
  ready_for_cleaning: "Is the property ready for cleaning?",
  windows: "Window and glass cleaning",
  renovation_type: "Type of renovation",
  pest_type: "Type of pest",
  infestation: "How severe is the infestation?",
  children_or_pets: "Are children or pets present?",
  business_type: "Type of business",
  school_type: "Type of school",
  facility_type: "Type of facility",
  seating: "Seating capacity",
  warehouse_size: "Warehouse size",
  floor_condition: "Floor condition",
  classrooms: "Number of classrooms",
  facilities: "Other facilities to clean",
  description: "Describe the work",
  preferred_date: "Preferred service date",
  preferred_time: "Preferred time",
  photos: "Photos",
  additional_notes: "Anything else we should know",
};

const FIELD_OPTIONS: Partial<Record<FormFieldKey, string[]>> = {
  property_type: ["Apartment", "Duplex", "Bungalow", "House", "Office", "Other"],
  occupied: ["Occupied", "Vacant"],
  kitchen_condition: ["Light", "Moderate", "Heavy grease"],
  bathroom_condition: ["Light", "Moderate", "Heavy limescale"],
  debris_level: ["Light", "Moderate", "Heavy"],
  frequency: ["One-off", "Daily", "Weekly", "Twice weekly", "Monthly"],
  event_type: ["Wedding", "Birthday", "Conference", "Corporate event", "Other"],
  event_timing: ["Before the event", "During the event", "After the event"],
  ready_for_cleaning: ["Yes", "Not yet"],
  windows: ["Yes", "No", "Not sure"],
  renovation_type: ["Painting", "Flooring", "Kitchen", "Bathroom", "Full renovation"],
  pest_type: ["Cockroaches", "Termites", "Mosquitoes", "Rodents", "Bedbugs", "Ants", "Other"],
  infestation: ["Light", "Moderate", "Severe"],
  children_or_pets: ["Children", "Pets", "Both", "Neither"],
  business_type: ["Shop", "Supermarket", "Gym", "Showroom", "Hotel", "Other"],
  school_type: ["Nursery", "Primary", "Secondary", "Tertiary"],
  facility_type: ["Clinic", "Hospital", "Diagnostic centre", "Laboratory"],
  floor_condition: ["Light dust", "Moderate dirt", "Heavy staining"],
};

function QuoteFormPage() {
  const navigate = useNavigate();
  const search = useSearch({ from: "/quote" });
  const resolved = resolveServiceId(search.service);
  const resolvedService = resolved ? findService(resolved) : null;
  const initialService =
    resolvedService?.pricingType === "quote"
      ? resolvedService.id
      : (QUOTE_SERVICES[0]?.id ?? "office");

  const [serviceId, setServiceId] = useState(initialService);
  const service = useMemo(() => findService(serviceId), [serviceId]);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [street, setStreet] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [details, setDetails] = useState<Record<string, string>>({});
  const [description, setDescription] = useState("");
  const [notes, setNotes] = useState("");
  const [prefDate, setPrefDate] = useState("");
  const [prefTime, setPrefTime] = useState("");
  const [photos, setPhotos] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const previewsRef = useRef<string[]>([]);
  previewsRef.current = previews;
  const [uploadLabel, setUploadLabel] = useState("");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [successRef, setSuccessRef] = useState<string | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  // Prefill from profile if logged in
  useEffect(() => {
    (async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) {
        setAuthChecked(true);
        return;
      }
      if (search.resume === "1") {
        setAuthChecked(true);
        return;
      }
      setEmail(auth.user.email ?? "");
      const metaName = (auth.user.user_metadata?.["full_name"] as string) ?? "";
      if (metaName) setName(metaName);

      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name, phone, email")
        .eq("id", auth.user.id)
        .maybeSingle();

      if (profile) {
        if (profile.full_name) setName(profile.full_name);
        if (profile.phone) setPhone(profile.phone);
        if (profile.email) setEmail(profile.email);
      }
      setAuthChecked(true);
    })();
  }, [search.resume]);

  const resumeOnce = useRef(false);
  useEffect(() => {
    if (search.resume !== "1" || !authChecked || resumeOnce.current) return;
    const draft = readQuoteDraft();
    if (!draft) return;
    resumeOnce.current = true;
    setServiceId(draft.serviceId);
    setName(draft.name);
    setPhone(draft.phone);
    setEmail(draft.email);
    setStreet(draft.street);
    setCity(draft.city);
    setState(draft.state);
    setDetails(draft.details ?? {});
    setDescription(draft.description);
    setNotes(draft.notes);
    setPrefDate(draft.prefDate);
    setPrefTime(draft.prefTime);
    void (async () => {
      const files = await loadQuotePhotos();
      setPhotos(files);
      setPreviews(files.map((file) => URL.createObjectURL(file)));
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return;
      const doneKey = `cc_quote_done_${draft.idempotencyKey}`;
      const already = sessionStorage.getItem(doneKey);
      if (already && already !== "pending") {
        clearQuoteDraft();
        setSuccessRef(already);
        return;
      }
      if (already === "pending") return;
      sessionStorage.setItem(doneKey, "pending");
      setSaving(true);
      const res = await submitQuotationRequest({
        serviceId: draft.serviceId,
        customerName: draft.name,
        customerPhone: draft.phone,
        customerEmail: draft.email,
        addressStreet: draft.street,
        addressCity: draft.city,
        addressState: draft.state,
        fullAddress:
          [draft.street, draft.city, draft.state].filter(Boolean).join(", ") || undefined,
        details: draft.details,
        description: draft.description,
        additionalNotes: draft.notes,
        preferredDate: draft.prefDate || undefined,
        preferredTime: draft.prefTime || undefined,
      });
      if (!res.ok) {
        sessionStorage.removeItem(doneKey);
        setSaving(false);
        setErr(res.error);
        return;
      }
      if (files.length) {
        const uploaded = await attachQuotePhotos(res.request.id, files);
        if (!uploaded.ok) {
          sessionStorage.removeItem(doneKey);
          setSaving(false);
          setErr(uploaded.error);
          return;
        }
      }
      sessionStorage.setItem(doneKey, res.request.reference);
      clearQuoteDraft();
      setSaving(false);
      setSuccessRef(res.request.reference);
    })();
  }, [authChecked, search.resume]);

  useEffect(() => {
    return () => {
      previewsRef.current.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  const setDetail = (key: string, value: string) => setDetails((d) => ({ ...d, [key]: value }));

  const replacePhotos = (incoming: File[]) => {
    const next = incoming.slice(0, MAX_QUOTE_PHOTOS);
    const problem = validateQuotePhotos(next);
    if (problem) {
      setErr(problem);
      return;
    }
    setErr(null);
    previews.forEach((url) => URL.revokeObjectURL(url));
    setPhotos(next);
    setPreviews(next.map((file) => URL.createObjectURL(file)));
  };

  const removePhoto = (index: number) => {
    const url = previews[index];
    if (url) URL.revokeObjectURL(url);
    setPhotos((current) => current.filter((_, i) => i !== index));
    setPreviews((current) => current.filter((_, i) => i !== index));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);

    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) {
      const draft = {
        idempotencyKey: newIdempotencyKey(),
        serviceId,
        name,
        phone,
        email,
        street,
        city,
        state,
        details,
        description,
        notes,
        prefDate,
        prefTime,
      };
      saveQuoteDraft(draft);
      await saveQuotePhotos(photos);
      navigate({
        to: "/login",
        search: { redirect: `/quote?service=${serviceId}&resume=1` },
      });
      return;
    }

    if (!name.trim()) {
      setErr("Please enter your name.");
      return;
    }
    if (!street.trim()) {
      setErr("Please enter the service location.");
      return;
    }
    if (service.formFields.includes("property_size") && !details.property_size?.trim()) {
      setErr("Please enter the property size or a short size description.");
      return;
    }
    if (service.formFields.includes("description") && !description.trim()) {
      setErr("Please describe what needs to be cleaned.");
      return;
    }
    if (service.formFields.includes("preferred_date") && !prefDate) {
      setErr("Please choose a preferred service date.");
      return;
    }
    const photoError = validateQuotePhotos(photos);
    if (photoError) {
      setErr(photoError);
      return;
    }

    setSaving(true);
    setUploadLabel("");
    const fullAddress = [street, city, state].filter(Boolean).join(", ");

    const res = await submitQuotationRequest({
      serviceId,
      customerName: name,
      customerPhone: phone,
      customerEmail: email,
      addressStreet: street,
      addressCity: city,
      addressState: state,
      fullAddress: fullAddress || undefined,
      details,
      description,
      additionalNotes: notes,
      preferredDate: prefDate || undefined,
      preferredTime: prefTime || undefined,
    });
    if (!res.ok) {
      setSaving(false);
      setErr(res.error);
      return;
    }

    if (photos.length) {
      const uploaded = await attachQuotePhotos(res.request.id, photos, (done, total) => {
        setUploadLabel(`Uploading photo ${done} of ${total}…`);
      });
      if (!uploaded.ok) {
        setSaving(false);
        setUploadLabel("");
        setErr(uploaded.error);
        return;
      }
    }

    setSaving(false);
    setUploadLabel("");
    clearQuoteDraft();
    setSuccessRef(res.request.reference);
  };

  if (successRef) {
    return (
      <>
        <Nav />
        <div
          className="container-x"
          style={{ maxWidth: 640, padding: "4rem 1.25rem", textAlign: "center" }}
        >
          <div style={{ fontSize: "3rem", marginBottom: "1rem" }}>✅</div>
          <h1 style={{ marginBottom: "0.5rem" }}>Request submitted</h1>
          <p style={{ color: "var(--muted-foreground)", marginBottom: "1.5rem" }}>
            Your quotation request <strong>{successRef}</strong> for <strong>{service.name}</strong>{" "}
            has been received. Our team will review it and send you a formal quote. You can track
            status in your dashboard.
          </p>
          <div
            style={{ display: "flex", gap: "0.75rem", justifyContent: "center", flexWrap: "wrap" }}
          >
            <button
              className="btn btn-primary"
              onClick={() =>
                navigate({ to: "/customer/quotations", search: { focus: "requests" } })
              }
            >
              View My Quotations
            </button>
            <button className="btn btn-outline" onClick={() => navigate({ to: "/" })}>
              Back to Home
            </button>
          </div>
        </div>
        <Footer />
      </>
    );
  }

  const dynamicFields = service.formFields.filter(
    (f) =>
      !["description", "preferred_date", "preferred_time", "photos", "additional_notes"].includes(
        f,
      ),
  );

  return (
    <>
      <Nav />
      <div className="container-x" style={{ maxWidth: 720, padding: "2.5rem 1.25rem 4rem" }}>
        <h1 style={{ marginBottom: "0.35rem" }}>Request a Quote</h1>
        <p style={{ color: "var(--muted-foreground)", marginBottom: "1.75rem" }}>
          Tell us about your {service.name.toLowerCase()} needs. This service has no upfront price.
          CleanConnect will send the final quotation after reviewing this request.
        </p>

        <form onSubmit={submit} className="cd-form" style={{ display: "grid", gap: "1rem" }}>
          {/* Service selector */}
          <label className="cd-field">
            <span>Service</span>
            <select
              value={serviceId}
              onChange={(e) => {
                setServiceId(e.target.value);
                setDetails({});
              }}
            >
              {QUOTE_SERVICES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>

          {/* Contact */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: "1rem",
            }}
          >
            <label className="cd-field">
              <span>Full name *</span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                placeholder="Your name"
              />
            </label>
            <label className="cd-field">
              <span>Phone</span>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="080…" />
            </label>
          </div>
          <label className="cd-field">
            <span>Email</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </label>

          {/* Address */}
          <label className="cd-field">
            <span>Street / location *</span>
            <input
              value={street}
              onChange={(e) => setStreet(e.target.value)}
              required
              placeholder="Street address or landmark"
            />
          </label>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: "1rem",
            }}
          >
            <label className="cd-field">
              <span>City</span>
              <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="Abuja" />
            </label>
            <label className="cd-field">
              <span>State</span>
              <input value={state} onChange={(e) => setState(e.target.value)} placeholder="FCT" />
            </label>
          </div>

          {/* Dynamic service-specific fields */}
          {dynamicFields.length > 0 && (
            <div
              style={{
                display: "grid",
                gap: "1rem",
                padding: "1rem",
                background: "var(--muted, #f1f5f9)",
                borderRadius: 8,
              }}
            >
              <strong style={{ fontSize: "0.9rem" }}>Details for {service.name}</strong>
              {dynamicFields.map((key) => (
                <label key={key} className="cd-field">
                  <span>
                    {FIELD_LABELS[key] ?? key}
                    {key === "property_size" ? " *" : ""}
                  </span>
                  {FIELD_OPTIONS[key] ? (
                    <select
                      value={details[key] ?? ""}
                      onChange={(e) => setDetail(key, e.target.value)}
                    >
                      <option value="">Select…</option>
                      {FIELD_OPTIONS[key]!.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  ) : key === "event_start" ||
                    key === "event_finish" ||
                    key === "preferred_time" ? (
                    <input
                      type="time"
                      value={details[key] ?? ""}
                      onChange={(e) => setDetail(key, e.target.value)}
                    />
                  ) : (
                    <input
                      value={details[key] ?? ""}
                      onChange={(e) => setDetail(key, e.target.value)}
                      placeholder={FIELD_LABELS[key]}
                    />
                  )}
                </label>
              ))}
            </div>
          )}

          {/* Description */}
          {service.formFields.includes("description") && (
            <label className="cd-field">
              <span>{FIELD_LABELS.description} *</span>
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Tell us what needs cleaning, any problem areas, access instructions…"
              />
            </label>
          )}

          {/* Preferred date / time */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: "1rem",
            }}
          >
            {service.formFields.includes("preferred_date") && (
              <label className="cd-field">
                <span>{FIELD_LABELS.preferred_date} *</span>
                <input type="date" value={prefDate} onChange={(e) => setPrefDate(e.target.value)} />
              </label>
            )}
            {service.formFields.includes("preferred_time") && (
              <label className="cd-field">
                <span>{FIELD_LABELS.preferred_time}</span>
                <input type="time" value={prefTime} onChange={(e) => setPrefTime(e.target.value)} />
              </label>
            )}
          </div>

          {service.formFields.includes("photos") && (
            <div className="cd-field">
              <span>Photos (optional, up to {MAX_QUOTE_PHOTOS}, JPG, PNG or WebP, 5MB each)</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={(e) => {
                  replacePhotos([...photos, ...Array.from(e.target.files ?? [])]);
                  e.currentTarget.value = "";
                }}
              />
              {previews.length > 0 && (
                <div
                  style={{
                    display: "flex",
                    gap: "0.75rem",
                    flexWrap: "wrap",
                    marginTop: "0.75rem",
                  }}
                >
                  {previews.map((src, index) => (
                    <div key={src} style={{ width: 96 }}>
                      <img
                        src={src}
                        alt={photos[index]?.name ?? "Selected photo"}
                        style={{ width: 96, height: 96, objectFit: "cover", borderRadius: 8 }}
                      />
                      <button
                        type="button"
                        className="btn btn-outline"
                        onClick={() => removePhoto(index)}
                        style={{ marginTop: 4, width: "100%" }}
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {service.formFields.includes("additional_notes") && (
            <label className="cd-field">
              <span>{FIELD_LABELS.additional_notes}</span>
              <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </label>
          )}

          {uploadLabel && <p style={{ color: "var(--muted-foreground)" }}>{uploadLabel}</p>}
          {err && (
            <p className="cd-error" style={{ color: "#dc2626" }}>
              {err}
            </p>
          )}

          <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", marginTop: "0.5rem" }}>
            <button type="submit" className="btn btn-primary" disabled={saving || !authChecked}>
              {saving ? uploadLabel || "Submitting…" : "Submit Quotation Request"}
            </button>
            <a
              className="btn btn-outline"
              href={`https://wa.me/2349078870211?text=${encodeURIComponent(
                `Hi CleanConnect! I would like to request a quote for *${service.name}*. Please get back to me.`,
              )}`}
              target="_blank"
              rel="noreferrer"
            >
              <i className="fab fa-whatsapp" /> Prefer WhatsApp?
            </a>
          </div>

          <p style={{ fontSize: "0.85rem", color: "var(--muted-foreground)" }}>
            Submitting creates a request inside CleanConnect. You will receive a formal quotation in
            your dashboard. WhatsApp is an alternative if you prefer to chat directly.
          </p>
        </form>
      </div>
      <Footer />
    </>
  );
}
