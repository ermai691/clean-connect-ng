import assert from "node:assert/strict";
import { SERVICE_CATALOG } from "./service-catalog.ts";
import { customerStartingPrice, fixedBookingPrice, houseCleaningTotal } from "./pricing.ts";

const house = SERVICE_CATALOG.find((service) => service.id === "house");
assert.ok(house);
assert.equal(house.price, 15000);

const noRooms = houseCleaningTotal([], {}, house.price);
assert.equal(noRooms.ok, true);
if (noRooms.ok) {
  assert.equal(noRooms.lines.filter((line) => line.label === "Minimum service fee").length, 1);
  assert.equal(noRooms.total, 15000);
}

const missingRates = houseCleaningTotal(["bedroom", "parlour"], {}, house.price);
assert.equal(missingRates.ok, false);

const fixtureRates = { bedroom: 100, parlour: 200, kitchen: 300 };
const withRooms = houseCleaningTotal(["bedroom", "parlour", "kitchen"], fixtureRates, 1000);
assert.equal(withRooms.ok, true);
if (withRooms.ok) {
  assert.equal(withRooms.lines[0]?.amount, 1000);
  assert.equal(withRooms.lines.filter((line) => line.label === "Minimum service fee").length, 1);
  assert.equal(withRooms.total, 1600);
}
const withoutKitchen = houseCleaningTotal(["bedroom", "parlour"], fixtureRates, 1000);
assert.equal(withoutKitchen.ok, true);
if (withoutKitchen.ok) assert.equal(withoutKitchen.total, 1300);

const productionHouse = fixedBookingPrice("house", "premium", [
  "bedroom",
  "parlour",
  "kitchen",
  "bathroom",
]);
assert.equal(productionHouse.ok, true);
if (productionHouse.ok) {
  assert.equal(
    productionHouse.lines.filter((line) => line.label === "Minimum service fee").length,
    1,
  );
  assert.equal(productionHouse.total, 30000);
}
const withoutBathroom = fixedBookingPrice("house", "standard", ["bedroom", "parlour", "kitchen"]);
assert.equal(withoutBathroom.ok, true);
if (withoutBathroom.ok) assert.equal(withoutBathroom.total, 28000);

const premiumMoveIn = fixedBookingPrice("movein", "premium");
assert.equal(premiumMoveIn.ok, true);
if (premiumMoveIn.ok) assert.equal(premiumMoveIn.total, Math.round(40000 * 1.4));

assert.equal(fixedBookingPrice("deep", "standard").ok, false);

for (const service of SERVICE_CATALOG) {
  if (service.pricingType === "quote") {
    assert.equal(customerStartingPrice(service), null);
    assert.equal(/₦|starting from/i.test(service.shortDesc), false);
    assert.equal(/₦/.test(service.longDesc), false);
  } else {
    assert.equal(customerStartingPrice(service), service.price);
  }
}

console.log("pricing tests passed");
