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
import { createBookingRecord, ngn, useCustomerData } from "@/lib/customer-data";

const searchSchema = z.object({ service: z.string().optional() });

const ROOM_FIELDS = [
  { id: "bedroom", label: "Bedrooms" },
  { id: "bathroom", label: "Toilets" },
  { id: "parlour", label: "Parlours" },
  { id: "kitchen", label: "Kitchens" },
] as const;

const PROPERTY_TYPES = ["Apartment", "Duplex", "Bungalow", "House"];
const CONDITIONS = ["Light", "Moderate", "Heavy"];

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
  const [step, setStep] = useState<"choose" | "details" | "review">(
    services.some((service) => service.id === resolved) ? "details" : "choose",
  );
  const [pkg, setPkg] = useState(PACKAGES[0]!.id);
  const [counts, setCounts] = useState({ bedroom: 0, bathroom: 0, parlour: 0, kitchen: 0 });
  const [propertyType, setPropertyType] = useState(PROPERTY_TYPES[0]!);
  const [condition, setCondition] = useState(CONDITIONS[0]!);
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [method, setMethod] = useState("Card");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (requestedService && isQuoteService(requestedService)) {
      const service = resolveServiceId(requestedService) ?? requestedService;
      navigate({ to: "/quote", search: { service, resume: undefined }, replace: true });
    }
  }, [navigate, requestedService]);

  const service = services.find((item) => item.id === serviceId);
  const selectedPkg = PACKAGES.find((item) => item.id === pkg) ?? PACKAGES[0]!;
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

  const choose = (id: string) => {
    setServiceId(id);
    setErr(null);
    setStep("details");
  };

  const review = (e: React.FormEvent) => {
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
    if (!date || !time || !address.trim()) {
      setErr("Please choose a date, time and service address.");
      return;
    }
    setStep("review");
  };

  const submit = async () => {
    if (!service || !price?.ok) return;
    setSaving(true);
    setErr(null);
    const roomSummary = ROOM_FIELDS.filter((room) => counts[room.id] > 0)
      .map((room) => `${counts[room.id]} ${room.label}`)
      .join(", ");
    const propertyNote =
      service.id === "house"
        ? `Property: ${propertyType}, ${size}, condition ${condition}. Rooms: ${roomSummary}.`
        : "";
    const res = await createBookingRecord({
      service: service.name,
      category: service.category,
      packageName: service.id === "house" ? roomSummary || "House Cleaning" : selectedPkg.name,
      amount: price.total,
      scheduledFor: new Date(`${date}T${time}`).toISOString(),
      address: address.trim(),
      notes: [propertyNote, notes.trim()].filter(Boolean).join("\n"),
      method,
    });
    setSaving(false);
    if (!res.ok) return setErr(res.error);
    navigate({ to: "/customer/bookings" });
  };

  return (
    <div className="cd-page">
      <div className="pd-page-head">
        <div>
          <h1>Book a Service</h1>
          <p>
            Choose a fixed-price service. CleanConnect assigns a verified professional after you
            book.
          </p>
        </div>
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
          onSubmit={step === "details" ? review : (e) => e.preventDefault()}
        >
          <p>
            <button type="button" className="pd-link" onClick={() => setStep("choose")}>
              Change service
            </button>
          </p>
          <h2>{service.name}</h2>

          {step === "details" && (
            <>
              {service.id === "house" ? (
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
                  {ROOM_FIELDS.map((room) => {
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
                            setCounts((current) => ({
                              ...current,
                              [room.id]: current[room.id] + 1,
                            }))
                          }
                          aria-label={`Increase ${room.label}`}
                        >
                          +
                        </button>
                      </div>
                    );
                  })}
                  <p>Property size: {size}. Calculated from the rooms you entered.</p>
                </>
              ) : (
                <label className="cd-field">
                  <span>Package</span>
                  <select value={pkg} onChange={(e) => setPkg(e.target.value)}>
                    {PACKAGES.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name} {item.multiplier === 1 ? "" : `(×${item.multiplier})`}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <div className="cd-form-row">
                <label className="cd-field">
                  <span>Date</span>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    required
                  />
                </label>
                <label className="cd-field">
                  <span>Time</span>
                  <input
                    type="time"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    required
                  />
                </label>
              </div>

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

              <label className="cd-field">
                <span>Additional instructions for CleanConnect (optional)</span>
                <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
              </label>
            </>
          )}

          {price.ok ? (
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
              {service.id !== "house" && <p>Package: {selectedPkg.name}</p>}
            </div>
          ) : (
            <p className="cd-error">{price.reason}</p>
          )}

          {step === "review" && (
            <ul className="cd-list">
              <li>Service: {service.name}</li>
              {service.id === "house" && (
                <li>
                  Property: {propertyType}, {size}, {condition}
                </li>
              )}
              <li>
                When: {date} at {time}
              </li>
              <li>Address: {address}</li>
              <li>Payment record: {method}. This does not confirm that payment has succeeded.</li>
            </ul>
          )}

          {err && <p className="cd-error">{err}</p>}

          {step === "details" ? (
            <button type="submit" className="pd-btn pd-btn-primary" disabled={!price.ok}>
              Review booking
            </button>
          ) : (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button type="button" className="pd-btn" onClick={() => setStep("details")}>
                Back
              </button>
              <button
                type="button"
                className="pd-btn pd-btn-primary"
                disabled={saving || !price.ok}
                onClick={() => void submit()}
              >
                {saving ? "Creating booking…" : "Confirm booking"}
              </button>
            </div>
          )}
        </form>
      )}
    </div>
  );
}
