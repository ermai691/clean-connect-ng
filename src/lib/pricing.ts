import { FIXED_SERVICES, PACKAGES, SERVICE_CATALOG, type CatalogService } from "./service-catalog";

export type PriceLine = { label: string; amount: number };

export type PriceResult =
  { ok: true; lines: PriceLine[]; total: number } | { ok: false; reason: string };

/**
 * House Cleaning room rates approved for the booking form.
 * The minimum service fee in the catalogue is charged once, then each selected room is added.
 */
export const HOUSE_ROOMS = [
  { id: "bedroom", label: "Bedroom", amount: 5000 },
  { id: "parlour", label: "Parlour", amount: 5000 },
  { id: "kitchen", label: "Kitchen", amount: 3000 },
  { id: "bathroom", label: "Bathroom", amount: 2000 },
] as const;

export const HOUSE_ROOM_RATES: Record<string, number> = Object.fromEntries(
  HOUSE_ROOMS.map((room) => [room.id, room.amount]),
);

const HOUSE_ROOM_LABELS: Record<string, string> = Object.fromEntries(
  HOUSE_ROOMS.map((room) => [room.id, room.label]),
);

export function customerStartingPrice(service: CatalogService): number | null {
  return service.pricingType === "fixed" ? service.price : null;
}

/**
 * Minimum fee once, then each selected room at its configured rate.
 * Rates are passed in so tests can prove the rule without using unapproved production prices.
 */
export function houseCleaningTotal(
  selectedRoomIds: string[],
  rates: Record<string, number>,
  minimumFee: number,
): PriceResult {
  if (!Number.isFinite(minimumFee) || minimumFee < 0) {
    return { ok: false, reason: "The House Cleaning starting price is not configured." };
  }
  const missing = selectedRoomIds.filter((id) => rates[id] == null);
  if (missing.length > 0) {
    return { ok: false, reason: "House Cleaning room prices have not been approved." };
  }
  const lines: PriceLine[] = [{ label: "Minimum service fee", amount: minimumFee }];
  for (const id of selectedRoomIds) {
    lines.push({ label: HOUSE_ROOM_LABELS[id] ?? id, amount: rates[id]! });
  }
  const total = lines.reduce((sum, line) => sum + line.amount, 0);
  return { ok: true, lines, total };
}

export function fixedBookingPrice(
  serviceId: string,
  packageId: string,
  roomIds: string[] = [],
): PriceResult {
  const service = SERVICE_CATALOG.find((item) => item.id === serviceId);
  if (!service || service.pricingType !== "fixed") {
    return { ok: false, reason: "This service needs a CleanConnect quotation." };
  }

  if (service.id === "house") {
    return houseCleaningTotal(roomIds, HOUSE_ROOM_RATES, service.price);
  }

  const selected = PACKAGES.find((item) => item.id === packageId) ?? PACKAGES[0]!;
  const total = Math.round(service.price * selected.multiplier);
  const lines: PriceLine[] = [{ label: "Starting price", amount: service.price }];
  if (selected.multiplier !== 1) {
    lines.push({ label: `${selected.name} package`, amount: total - service.price });
  }
  return { ok: true, lines, total };
}

export function bookableServices() {
  return FIXED_SERVICES;
}
