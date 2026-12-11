import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { PACKAGES, isQuoteService, resolveServiceId } from "@/lib/service-catalog";
import { SERVICE_IMAGES } from "@/lib/service-media";
import {
  HOUSE_ROOMS,
  bookableServices,
  fixedBookingPrice,
  propertySizeCategory,
} from "@/lib/pricing";
import {
  createBookingRecord,
  ngn,
  saveAddress,
  useCustomerData,
  type Booking,
} from "@/lib/customer-data";

const searchSchema = z.object({ service: z.string().optional() });

const ROOM_FIELDS = [
  { id: "bedroom", label: "Bedrooms" },
  { id: "bathroom", label: "Toilets" },
  { id: "parlour", label: "Parlours" },
  { id: "kitchen", label: "Kitchens" },
] as const;

const PROPERTY_TYPES = ["Apartment", "Duplex", "Bungalow", "House"];
const CONDITIONS = ["Light", "Moderate", "Heavy"];
const TIMES = ["08:00", "10:00", "12:00", "14:00", "16:00"];
const PREFERENCES = [
  { id: "none", label: "No preference" },
  { id: "female", label: "Female professional" },
  { id: "male", label: "Male professional" },
] as const;

type Preference = (typeof PREFERENCES)[number]["id"];
type Step = "choose" | "details" | "schedule" | "review" | "done";

function todayInput() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

export const Route = createFileRoute("/customer/book")({
  validateSearch: searchSchema,
  component: BookService,
});

function BookService() {
  const navigate = useNavigate();
  const { service: requestedService } = Route.useSearch();
  const { data } = useCustomerData();
  const services = bookableServices();
  const resolved = resolveServiceId(requestedService);
  const [serviceId, setServiceId] = useState(
    services.some((service) => service.id === resolved) ? resolved! : "",
  );
  const [step, setStep] = useState<Step>(
    services.some((service) => service.id === resolved) ? "details" : "choose",
  );
  const [pkg, setPkg] = useState(PACKAGES[0]!.id);
  const [counts, setCounts] = useState({ bedroom: 0, bathroom: 0, parlour: 0, kitchen: 0 });
  const [propertyType, setPropertyType] = useState(PROPERTY_TYPES[0]!);
  const [condition, setCondition] = useState(CONDITIONS[0]!);
  const [special, setSpecial] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState(TIMES[0]!);
  const [address, setAddress] = useState("");
  const [saveNewAddress, setSaveNewAddress] = useState(false);
  const [notes, setNotes] = useState("");
  const [preference, setPreference] = useState<Preference>("none");
  const [method, setMethod] = useState("Card");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [created, setCreated] = useState<Booking | null>(null);

  useEffect(() => {
    if (requestedService && isQuoteService(requestedService)) {
      const service = resolveServiceId(requestedService) ?? requestedService;
      navigate({ to: "/quote", search: { service, resume: undefined }, replace: true });
    }
  }, [navigate, requestedService]);

  const service = services.find((item) => item.id === serviceId);
  const selectedPkg = PACKAGES.find((item) => item.id === pkg) ?? PACKAGES[0]!;
  const needsProperty =
    service?.id === "house" || service?.id === "movein" || service?.id === "moveout";
  const roomSelection = ROOM_FIELDS.filter((room) => counts[room.id] > 0).map((room) => ({
    id: room.id,
    quantity: counts[room.id],
  }));
  const price = service ? fixedBookingPrice(service.id, selectedPkg.id, roomSelection) : null;
  const size = propertySizeCategory({
    bedrooms: counts.bedroom,
    toilets: counts.bathroom,
    parlours: counts.parlour,
    kitchens: counts.kitchen,
  });
  const preferenceLabel =
    PREFERENCES.find((item) => item.id === preference)?.label ?? "No preference";
  const roomSummary = ROOM_FIELDS.filter((room) => counts[room.id] > 0)
    .map((room) => `${counts[room.id]} ${room.label}`)
    .join(", ");

  const choose = (id: string) => {
    setServiceId(id);
    setErr(null);
    setStep("details");
  };

  const continueDetails = (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (!service || !price?.ok) {
      setErr(price && !price.ok ? price.reason : "Choose a service.");
      return;
    }
    if (service.id === "house" && roomSelection.length === 0) {
      setErr("Enter at least one bedroom, toilet, parlour or kitchen.");
      return;
    }
    setStep("schedule");
  };

  const continueSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (!date || date < todayInput()) {
      setErr("Choose today or a future date.");
      return;
    }
    if (!time || !address.trim()) {
      setErr("Choose a time and a service address.");
      return;
    }
    setStep("review");
  };

  const submit = async () => {
    if (!service || !price?.ok || saving) return;
    setSaving(true);
    setErr(null);
    if (saveNewAddress) {
      const parts = address
        .split(",")
        .map((part) => part.trim())
        .filter(Boolean);
      await saveAddress({
        label: "Booking address",
        street: parts[0] ?? address.trim(),
        city: parts[1] ?? "Abuja",
        state: parts[2] ?? "FCT",
        isDefault: data.addresses.length === 0,
      });
    }
    const propertyNote = needsProperty
      ? [
          `Property: ${propertyType}${service.id === "house" ? `, ${size}` : ""}, condition ${condition}.`,
          service.id === "house" ? `Rooms: ${roomSummary}.` : "",
          special.trim() ? `Special requirements: ${special.trim()}` : "",
        ]
          .filter(Boolean)
          .join(" ")
      : special.trim()
        ? `Special requirements: ${special.trim()}`
        : "";
    const res = await createBookingRecord({
      service: service.name,
      category: service.category,
      packageName: service.id === "house" ? roomSummary || "House Cleaning" : selectedPkg.name,
      amount: price.total,
      scheduledFor: new Date(`${date}T${time}`).toISOString(),
      address: address.trim(),
      notes: [
        `Professional preference: ${preferenceLabel}`,
        propertyNote,
        notes.trim() ? `Additional instructions for CleanConnect: ${notes.trim()}` : "",
      ]
        .filter(Boolean)
        .join("\n"),
      method,
    });
    setSaving(false);
    if (!res.ok) return setErr(res.error);
    setCreated(res.booking);
    setStep("done");
  };

  if (step === "done" && created && service && price?.ok) {
    return (
      <div className="cd-page">
        <div className="pd-panel">
          <h1>Booking request received</h1>
          <p>
            This booking is awaiting CleanConnect confirmation. It is not a confirmed appointment
            yet, and payment has not been taken.
          </p>
          <ul className="cd-list">
            <li>Reference: {created.reference}</li>
            <li>Service: {service.name}</li>
            <li>
              Preferred time: {date} at {time}
            </li>
            <li>Status: Awaiting confirmation</li>
            <li>Total: {ngn(price.total)}</li>
          </ul>
          <p>CleanConnect will review the property details and assign a suitable professional.</p>
          <button
            type="button"
            className="pd-btn pd-btn-primary"
            onClick={() => navigate({ to: "/customer/bookings" })}
          >
            Open My Bookings
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="cd-page">
      <div className="pd-page-head">
        <div>
          <h1>Book a Service</h1>
          <p>Book a one-time service. CleanConnect assigns a verified professional after review.</p>
        </div>
      </div>
      <div className="cx-steps" aria-label="Booking steps">
        {["Service", "Details", "Schedule", "Review"].map((label, index) => {
          const names: Step[] = ["choose", "details", "schedule", "review"];
          return (
            <span key={label} className={names.indexOf(step) >= index ? "is-on" : undefined}>
              {index + 1}. {label}
            </span>
          );
        })}
      </div>

      {step === "choose" && (
        <div className="cx-grid">
          {services.map((item) => (
            <article className="cx-card" key={item.id}>
              <img src={SERVICE_IMAGES[item.id]} alt="" />
              <div>
                <h2>{item.name}</h2>
                <p>{item.shortDesc}</p>
                <strong>From {ngn(item.price)}</strong>
                <button
                  type="button"
                  className="pd-btn pd-btn-primary"
                  onClick={() => choose(item.id)}
                >
                  Book Now
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {step !== "choose" && service && price && (
        <form
          className="pd-panel cd-form"
          onSubmit={
            step === "details"
              ? continueDetails
              : step === "schedule"
                ? continueSchedule
                : (e) => e.preventDefault()
          }
        >
          <p>
            <button type="button" className="pd-link" onClick={() => setStep("choose")}>
              Change service
            </button>
          </p>
          <h2>{service.name}</h2>

          {step === "details" && (
            <>
              {service.id === "house" && (
                <details>
                  <summary>What's included?</summary>
                  <ul>
                    {service.included.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                  <p>
                    Compound, balcony and staircase cleaning are not part of ordinary House
                    Cleaning.
                  </p>
                </details>
              )}
              {needsProperty && (
                <>
                  <label className="cd-field">
                    <span>Property type</span>
                    <select value={propertyType} onChange={(e) => setPropertyType(e.target.value)}>
                      {PROPERTY_TYPES.map((type) => (
                        <option key={type}>{type}</option>
                      ))}
                    </select>
                  </label>
                  <label className="cd-field">
                    <span>Current condition</span>
                    <select value={condition} onChange={(e) => setCondition(e.target.value)}>
                      {CONDITIONS.map((item) => (
                        <option key={item}>{item}</option>
                      ))}
                    </select>
                  </label>
                </>
              )}
              {service.id === "house" &&
                ROOM_FIELDS.map((room) => {
                  const rate = HOUSE_ROOMS.find((item) => item.id === room.id);
                  return (
                    <div className="cx-stepper" key={room.id}>
                      <span>
                        {room.label}
                        {rate ? ` — ${ngn(rate.amount)} each` : ""}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setCounts((current) => ({
                            ...current,
                            [room.id]: Math.max(0, current[room.id] - 1),
                          }))
                        }
                        aria-label={`Decrease ${room.label}`}
                      >
                        −
                      </button>
                      <strong>{counts[room.id]}</strong>
                      <button
                        type="button"
                        onClick={() =>
                          setCounts((current) => ({ ...current, [room.id]: current[room.id] + 1 }))
                        }
                        aria-label={`Increase ${room.label}`}
                      >
                        +
                      </button>
                    </div>
                  );
                })}
              {service.id === "house" && (
                <p>Property size: {size}. This does not add a separate charge.</p>
              )}
              {service.id !== "house" && (
                <label className="cd-field">
                  <span>Package</span>
                  <select value={pkg} onChange={(e) => setPkg(e.target.value)}>
                    {PACKAGES.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                        {item.multiplier === 1 ? "" : ` (×${item.multiplier})`}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label className="cd-field">
                <span>Special cleaning requirements</span>
                <textarea
                  rows={3}
                  value={special}
                  onChange={(e) => setSpecial(e.target.value)}
                  placeholder="Large rooms, extra living areas, or areas that need extra attention"
                />
              </label>
            </>
          )}

          {step === "schedule" && (
            <>
              <div className="cd-form-row">
                <label className="cd-field">
                  <span>Preferred date</span>
                  <input
                    type="date"
                    min={todayInput()}
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    required
                  />
                </label>
                <label className="cd-field">
                  <span>Preferred time</span>
                  <select value={time} onChange={(e) => setTime(e.target.value)}>
                    {TIMES.map((slot) => (
                      <option key={slot}>{slot}</option>
                    ))}
                  </select>
                </label>
              </div>
              <p>CleanConnect does not publish unavailable dates yet. Past dates are blocked.</p>
              <label className="cd-field">
                <span>Service address</span>
                {data.addresses.length > 0 && (
                  <select
                    value=""
                    onChange={(e) => {
                      const saved = data.addresses.find((item) => item.id === e.target.value);
                      if (saved) {
                        setAddress(
                          [saved.street, saved.city, saved.state].filter(Boolean).join(", "),
                        );
                        setSaveNewAddress(false);
                      }
                    }}
                  >
                    <option value="">Use a saved address…</option>
                    {data.addresses.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.label} — {item.street}
                      </option>
                    ))}
                  </select>
                )}
                <input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Street, city, state"
                  required
                />
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={saveNewAddress}
                  onChange={(e) => setSaveNewAddress(e.target.checked)}
                />{" "}
                Save this address to my account
              </label>
              <fieldset className="cd-field">
                <legend>Do you have a professional preference?</legend>
                {PREFERENCES.map((item) => (
                  <label key={item.id}>
                    <input
                      type="radio"
                      name="preference"
                      checked={preference === item.id}
                      onChange={() => setPreference(item.id)}
                    />{" "}
                    {item.label}
                  </label>
                ))}
                <p>
                  Your preference is subject to availability and is not guaranteed. CleanConnect
                  will assign a suitable, available and verified professional.
                </p>
              </fieldset>
              <label className="cd-field">
                <span>Additional instructions for CleanConnect</span>
                <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
              </label>
            </>
          )}

          {price.ok && (step === "details" || step === "review") && (
            <div className="cd-total" style={{ display: "block" }}>
              <strong>Price breakdown</strong>
              <ul className="cd-list">
                {price.lines.map((line) => (
                  <li key={line.label}>
                    <span>{line.label}</span>
                    <span>{ngn(line.amount)}</span>
                  </li>
                ))}
                <li>
                  <strong>Total</strong>
                  <strong>{ngn(price.total)}</strong>
                </li>
              </ul>
              <p>
                The displayed price is based on the property information you provided. If an
                adjustment is necessary after CleanConnect reviews the request, we will communicate
                the reason and obtain your approval before applying additional charges.
              </p>
            </div>
          )}
          {!price.ok && <p className="cd-error">{price.reason}</p>}

          {step === "review" && (
            <ul className="cd-list">
              <li>Service: {service.name}</li>
              {needsProperty && (
                <li>
                  Property: {propertyType}
                  {service.id === "house" ? `, ${size}` : ""}, {condition}
                </li>
              )}
              {service.id === "house" && <li>Rooms: {roomSummary}</li>}
              {service.id !== "house" && <li>Package: {selectedPkg.name}</li>}
              <li>Professional preference: {preferenceLabel}</li>
              <li>
                When: {date} at {time}
              </li>
              <li>Address: {address}</li>
              {special.trim() && <li>Special requirements: {special.trim()}</li>}
              {notes.trim() && <li>Additional instructions for CleanConnect: {notes.trim()}</li>}
              <li>Payment record: {method}. This does not mean payment has succeeded.</li>
            </ul>
          )}

          {step === "review" && (
            <label className="cd-field">
              <span>Payment method for the pending record</span>
              <select value={method} onChange={(e) => setMethod(e.target.value)}>
                <option>Card</option>
                <option>Bank Transfer</option>
                <option>Wallet</option>
                <option>Cash on Delivery</option>
              </select>
            </label>
          )}

          {err && <p className="cd-error">{err}</p>}

          {step === "details" && (
            <button type="submit" className="pd-btn pd-btn-primary" disabled={!price.ok}>
              Continue
            </button>
          )}
          {step === "schedule" && (
            <div style={{ display: "flex", gap: 8 }}>
              <button type="button" className="pd-btn" onClick={() => setStep("details")}>
                Back
              </button>
              <button type="submit" className="pd-btn pd-btn-primary">
                Review booking
              </button>
            </div>
          )}
          {step === "review" && (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button type="button" className="pd-btn" onClick={() => setStep("schedule")}>
                Back
              </button>
              <button
                type="button"
                className="pd-btn pd-btn-primary"
                disabled={saving || !price.ok}
                onClick={() => void submit()}
              >
                {saving ? "Submitting request…" : "Submit booking request"}
              </button>
            </div>
          )}
        </form>
      )}
    </div>
  );
}
