import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { PACKAGES, isQuoteService, resolveServiceId } from "@/lib/service-catalog";
import { bookableServices, fixedBookingPrice, HOUSE_ROOMS } from "@/lib/pricing";
import { createBookingRecord, ngn, useCustomerData } from "@/lib/customer-data";

const searchSchema = z.object({ service: z.string().optional() });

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
    services.some((service) => service.id === resolved) ? resolved! : services[0]!.id,
  );
  const [pkg, setPkg] = useState(PACKAGES[0]!.id);
  const [rooms, setRooms] = useState<string[]>([]);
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
      navigate({ to: "/quote", search: { service }, replace: true });
    }
  }, [navigate, requestedService]);

  const service = services.find((item) => item.id === serviceId) ?? services[0]!;
  const selectedPkg = PACKAGES.find((item) => item.id === pkg) ?? PACKAGES[0]!;
  const selectedRooms = service.id === "house" ? rooms : [];
  const price = fixedBookingPrice(service.id, selectedPkg.id, selectedRooms);
  const showPackage = service.id !== "house";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (!price.ok) {
      setErr(price.reason);
      return;
    }
    if (service.id === "house" && selectedRooms.length === 0) {
      setErr("Select at least one room or area.");
      return;
    }
    if (!date || !time || !address.trim()) {
      setErr("Please choose a date, time and service address.");
      return;
    }
    setSaving(true);
    const res = await createBookingRecord({
      service: service.name,
      category: service.category,
      packageName: showPackage
        ? selectedPkg.name
        : HOUSE_ROOMS.filter((room) => selectedRooms.includes(room.id))
            .map((room) => room.label)
            .join(", "),
      amount: price.total,
      scheduledFor: new Date(`${date}T${time}`).toISOString(),
      address: address.trim(),
      notes: notes.trim(),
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
          <p>Choose a service, pick a time and we'll match you with a verified professional.</p>
        </div>
      </div>

      <form className="pd-panel cd-form" onSubmit={submit}>
        <label className="cd-field">
          <span>Service</span>
          <select value={serviceId} onChange={(e) => setServiceId(e.target.value)}>
            {services.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} — from {ngn(item.price)}
              </option>
            ))}
          </select>
        </label>

        {service.id === "house" && (
          <fieldset className="cd-field" style={{ display: "grid", gap: 8 }}>
            <legend>Rooms and areas</legend>
            {HOUSE_ROOMS.map((room) => (
              <label key={room.id}>
                <input
                  type="checkbox"
                  checked={rooms.includes(room.id)}
                  onChange={(e) =>
                    setRooms((current) =>
                      e.target.checked
                        ? [...current, room.id]
                        : current.filter((id) => id !== room.id),
                    )
                  }
                />{" "}
                {room.label} — {ngn(room.amount)}
              </label>
            ))}
          </fieldset>
        )}

        {showPackage && (
          <label className="cd-field">
            <span>Package</span>
            <select value={pkg} onChange={(e) => setPkg(e.target.value)}>
              {PACKAGES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
        )}

        <div className="cd-form-row">
          <label className="cd-field">
            <span>Date</span>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </label>
          <label className="cd-field">
            <span>Time</span>
            <input type="time" value={time} onChange={(e) => setTime(e.target.value)} required />
          </label>
        </div>

        <label className="cd-field">
          <span>Service address</span>
          {data.addresses.length > 0 && (
            <select
              value=""
              onChange={(e) => {
                const saved = data.addresses.find((item) => item.id === e.target.value);
                if (saved)
                  setAddress([saved.street, saved.city, saved.state].filter(Boolean).join(", "));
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

        <label className="cd-field">
          <span>Payment method</span>
          <select value={method} onChange={(e) => setMethod(e.target.value)}>
            <option>Card</option>
            <option>Bank Transfer</option>
            <option>Wallet</option>
            <option>Cash on Delivery</option>
          </select>
        </label>

        <div className="cd-total" style={{ display: "block" }}>
          <strong>Price breakdown</strong>
          {price.ok ? (
            <ul className="cd-list">
              <li>
                <div className="cd-list-main">
                  <strong>{service.name}</strong>
                </div>
              </li>
              {price.lines.map((line) => (
                <li key={line.label}>
                  <div className="cd-list-main">
                    <span>{line.label}</span>
                  </div>
                  <span>{ngn(line.amount)}</span>
                </li>
              ))}
              <li>
                <div className="cd-list-main">
                  <strong>Total</strong>
                </div>
                <strong>{ngn(price.total)}</strong>
              </li>
            </ul>
          ) : (
            <p className="cd-error">{price.reason}</p>
          )}
        </div>

        {err && <p className="cd-error">{err}</p>}

        <button type="submit" className="pd-btn pd-btn-primary" disabled={saving || !price.ok}>
          {saving ? "Creating booking…" : "Confirm Booking"}
        </button>
      </form>
    </div>
  );
}
