import { FIXED_SERVICES, PACKAGES, SERVICE_CATALOG, type CatalogService } from "./service-catalog";

export type PriceLine = { label: string; amount: number };

export type PriceResult =
  { ok: true; lines: PriceLine[]; total: number } | { ok: false; reason: string };

/**
 * Approved House Cleaning room/area rates. Empty until the business approves them.
 * Do not put example rates here.
 */
export const HOUSE_ROOM_RATES: Record<string, number> = {};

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
  const lines: PriceLine[] = [{ label: "Starting price", amount: minimumFee }];
  for (const id of selectedRoomIds) {
    lines.push({ label: id, amount: rates[id]! });
  }
  const total = lines.reduce((sum, line) => sum + line.amount, 0);
  return { ok: true, lines, total };
}

export function fixedBookingPrice(serviceId: string, packageId: string): PriceResult {
  const service = SERVICE_CATALOG.find((item) => item.id === serviceId);
  if (!service || service.pricingType !== "fixed") {
    return { ok: false, reason: "This service needs a CleanConnect quotation." };
  }

  if (service.id === "house") {
    return houseCleaningTotal([], HOUSE_ROOM_RATES, service.price);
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
