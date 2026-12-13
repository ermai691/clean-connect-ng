/**
 * CleanConnect – Single source of truth for all services.
 * Used by homepage, booking form, quotation form, and admin.
 */

export type PricingType = "fixed" | "quote";

export type FormFieldKey =
  | "property_type"
  | "property_size"
  | "bedrooms"
  | "bathrooms"
  | "rooms"
  | "restrooms"
  | "floors"
  | "occupied"
  | "kitchen_condition"
  | "bathroom_condition"
  | "frequency"
  | "event_type"
  | "attendance"
  | "venue_size"
  | "event_timing"
  | "event_start"
  | "event_finish"
  | "construction_status"
  | "debris_level"
  | "ready_for_cleaning"
  | "windows"
  | "renovation_type"
  | "pest_type"
  | "infestation"
  | "children_or_pets"
  | "business_type"
  | "school_type"
  | "facility_type"
  | "seating"
  | "warehouse_size"
  | "floor_condition"
  | "classrooms"
  | "facilities"
  | "description"
  | "preferred_date"
  | "preferred_time"
  | "photos"
  | "additional_notes";

export type CatalogService = {
  id: string;
  name: string;
  category: string;
  icon: string;
  /** Starting price in NGN for fixed-price services. Not shown to customers for quote services. */
  price: number;
  pricingType: PricingType;
  shortDesc: string;
  longDesc: string;
  duration: string;
  included: string[];
  /** Fields shown on the in-platform quotation form for this service */
  formFields: FormFieldKey[];
};

export const SERVICE_CATALOG: CatalogService[] = [
  {
    id: "house",
    name: "House Cleaning",
    category: "Home Cleaning",
    icon: "fa-house",
    price: 10000,
    pricingType: "fixed",
    shortDesc: "Regular top-to-bottom home cleaning by trusted local pros.",
    longDesc:
      "A thorough refresh for your home — dusting, mopping, kitchen and bathroom care, and trash removal.",
    duration: "2–4 Hours",
    included: [
      "Dusting",
      "Vacuuming",
      "Bathroom cleaning",
      "Kitchen cleaning",
      "Mopping",
      "Trash removal",
    ],
    formFields: [],
  },
  {
    id: "deep",
    name: "Deep Cleaning",
    category: "Home Cleaning",
    icon: "fa-spray-can-sparkles",
    price: 35000,
    pricingType: "quote",
    shortDesc:
      "CleanConnect reviews the property and sends a quotation. There is no upfront price.",
    longDesc:
      "Detailed cleaning of every corner. Every Deep Cleaning job is quoted after CleanConnect reviews the property details.",
    duration: "4–6 Hours (estimate)",
    included: [
      "Baseboards",
      "Inside cabinets",
      "Appliance detail",
      "Grout scrub",
      "Windows interior",
      "Full sanitize",
    ],
    formFields: [
      "property_type",
      "bedrooms",
      "bathrooms",
      "property_size",
      "occupied",
      "kitchen_condition",
      "bathroom_condition",
      "debris_level",
      "description",
      "preferred_date",
      "preferred_time",
      "photos",
      "additional_notes",
    ],
  },
  {
    id: "movein",
    name: "Move-in Cleaning",
    category: "Home Cleaning",
    icon: "fa-box-open",
    price: 40000,
    pricingType: "fixed",
    shortDesc: "Start fresh in your new home — sparkling from day one.",
    longDesc:
      "Move-in ready. We deep clean the empty space before your furniture and belongings arrive.",
    duration: "5–7 Hours",
    included: [
      "Full sanitize",
      "Cabinet interiors",
      "Appliance clean",
      "Floors detailed",
      "Windows",
      "Bathrooms",
    ],
    formFields: [],
  },
  {
    id: "moveout",
    name: "Move-out Cleaning",
    category: "Home Cleaning",
    icon: "fa-truck-ramp-box",
    price: 42000,
    pricingType: "fixed",
    shortDesc: "Get your deposit back with a landlord-grade clean.",
    longDesc: "Detailed clean designed to meet inspection standards for handover.",
    duration: "5–7 Hours",
    included: [
      "Wall spot clean",
      "Deep bathroom",
      "Kitchen degrease",
      "Windows",
      "Floors",
      "Sanitize",
    ],
    formFields: [],
  },
  {
    id: "sofa",
    name: "Sofa Cleaning",
    category: "Home Cleaning",
    icon: "fa-couch",
    price: 20000,
    pricingType: "fixed",
    shortDesc: "Deep upholstery cleaning that removes stains and odors.",
    longDesc: "Hot-water extraction and fabric-safe treatment to bring your sofa back to life.",
    duration: "2–3 Hours",
    included: ["Vacuum", "Stain treatment", "Shampoo", "Extraction", "Deodorize", "Fabric protect"],
    formFields: [],
  },
  {
    id: "airbnb",
    name: "Airbnb Cleaning",
    category: "Home Cleaning",
    icon: "fa-bed",
    price: 18000,
    pricingType: "fixed",
    shortDesc: "Turnover cleaning between guest stays — fast and reliable.",
    longDesc: "Guest-ready turnovers with linen swap and restock, timed for check-in.",
    duration: "2–3 Hours",
    included: ["Linen swap", "Restock", "Sanitize", "Quick reset", "Photo report", "Trash out"],
    formFields: [],
  },
  {
    id: "laundry",
    name: "Laundry & Ironing",
    category: "Laundry",
    icon: "fa-shirt",
    price: 8000,
    pricingType: "fixed",
    shortDesc: "Pick-up, wash, iron and delivery — as fast as 24 hours.",
    longDesc:
      "Full-service laundry with fabric-safe detergents and crisp ironing. Pick-up and delivery included. Price is per the existing package, not a new rate.",
    duration: "24–48 Hours",
    included: ["Pick-up", "Wash & dry", "Ironing", "Folding", "Packaging", "Delivery"],
    formFields: [],
  },
  {
    id: "office",
    name: "Office Cleaning",
    category: "Commercial",
    icon: "fa-building",
    price: 25000,
    pricingType: "quote",
    shortDesc:
      "CleanConnect quotes this after reviewing the office size and how often you need cleaning.",
    longDesc:
      "Recurring or one-off office cleaning. CleanConnect sends the quotation after reviewing the premises.",
    duration: "3–5 Hours (estimate)",
    included: ["Desk sanitize", "Restrooms", "Kitchenette", "Trash", "Floors", "Common areas"],
    formFields: [
      "property_size",
      "rooms",
      "restrooms",
      "floors",
      "frequency",
      "description",
      "preferred_date",
      "photos",
      "additional_notes",
    ],
  },
  {
    id: "postcon",
    name: "Post Construction Cleaning",
    category: "Specialty",
    icon: "fa-helmet-safety",
    price: 60000,
    pricingType: "quote",
    shortDesc:
      "CleanConnect quotes this after reviewing the debris, the area, and whether an inspection is needed.",
    longDesc:
      "Heavy-duty cleaning after construction. CleanConnect issues the final quotation after reviewing the request.",
    duration: "6–10 Hours (estimate)",
    included: [
      "Dust removal",
      "Paint spots",
      "Debris",
      "Window residue",
      "Floor polish",
      "Sanitize",
    ],
    formFields: [
      "property_type",
      "property_size",
      "floors",
      "debris_level",
      "windows",
      "ready_for_cleaning",
      "description",
      "preferred_date",
      "photos",
      "additional_notes",
    ],
  },
  {
    id: "postreno",
    name: "Post Renovation Cleaning",
    category: "Specialty",
    icon: "fa-paint-roller",
    price: 55000,
    pricingType: "quote",
    shortDesc:
      "CleanConnect quotes this after reviewing the renovation type and the areas affected.",
    longDesc: "Cleaning after painting, flooring, kitchen, bathroom or a full renovation.",
    duration: "5–9 Hours (estimate)",
    included: [
      "Paint residue",
      "Dust & debris",
      "Floor care",
      "Windows",
      "Fixtures",
      "Final sanitize",
    ],
    formFields: [
      "renovation_type",
      "property_size",
      "rooms",
      "debris_level",
      "description",
      "preferred_date",
      "photos",
      "additional_notes",
    ],
  },
  {
    id: "fumigation",
    name: "Fumigation & Pest Control",
    category: "Specialty",
    icon: "fa-bug-slash",
    price: 30000,
    pricingType: "quote",
    shortDesc:
      "CleanConnect quotes the treatment after reviewing the pest type and how severe it is.",
    longDesc:
      "Pest treatment for homes and businesses. Preparation and re-entry instructions are given by the CleanConnect team. No treatment warranty is promised on this page.",
    duration: "2–4 Hours (estimate)",
    included: ["Inspection", "Treatment", "Follow-up plan"],
    formFields: [
      "pest_type",
      "property_type",
      "property_size",
      "infestation",
      "children_or_pets",
      "preferred_date",
      "description",
      "photos",
      "additional_notes",
    ],
  },
  {
    id: "event",
    name: "Event Cleaning",
    category: "Specialty",
    icon: "fa-champagne-glasses",
    price: 45000,
    pricingType: "quote",
    shortDesc:
      "CleanConnect quotes this from the venue size, the number of guests, and the event timing.",
    longDesc: "Cleaning before, during or after an event. CleanConnect decides the team size.",
    duration: "4–8 Hours (estimate)",
    included: ["Trash removal", "Floors", "Furniture reset", "Restrooms", "Kitchen", "Sanitize"],
    formFields: [
      "event_type",
      "attendance",
      "venue_size",
      "preferred_date",
      "event_start",
      "event_finish",
      "event_timing",
      "description",
      "photos",
      "additional_notes",
    ],
  },
  {
    id: "commercial",
    name: "Commercial Cleaning",
    category: "Commercial",
    icon: "fa-city",
    price: 50000,
    pricingType: "quote",
    shortDesc:
      "CleanConnect quotes this after reviewing the premises and how often you need cleaning.",
    longDesc: "Cleaning for shops, gyms, showrooms and other commercial spaces.",
    duration: "4–8 Hours (estimate)",
    included: ["Floors", "Restrooms", "Windows", "Common areas", "Sanitize", "Trash"],
    formFields: [
      "business_type",
      "property_size",
      "floors",
      "restrooms",
      "frequency",
      "description",
      "preferred_date",
      "photos",
      "additional_notes",
    ],
  },
  {
    id: "school",
    name: "School Cleaning",
    category: "Commercial",
    icon: "fa-school",
    price: 55000,
    pricingType: "quote",
    shortDesc:
      "CleanConnect quotes this after reviewing the classrooms, toilets, and how often you need cleaning.",
    longDesc: "Cleaning for nurseries, primary, secondary and tertiary schools.",
    duration: "5–8 Hours (estimate)",
    included: ["Classrooms", "Restrooms", "Cafeteria", "Playground", "Sanitize", "Waste"],
    formFields: [
      "school_type",
      "classrooms",
      "floors",
      "restrooms",
      "frequency",
      "description",
      "preferred_date",
      "photos",
      "additional_notes",
    ],
  },
  {
    id: "hospital",
    name: "Hospital Cleaning",
    category: "Commercial",
    icon: "fa-hospital",
    price: 80000,
    pricingType: "quote",
    shortDesc:
      "CleanConnect quotes this only where it has suitable trained staff. There is no upfront price.",
    longDesc:
      "Clinic, hospital, diagnostic centre or laboratory cleaning. This page does not claim a healthcare certification.",
    duration: "6–10 Hours (estimate)",
    included: ["Disinfect", "Waste handling", "Wards", "Restrooms", "Common areas"],
    formFields: [
      "facility_type",
      "property_size",
      "floors",
      "frequency",
      "description",
      "preferred_date",
      "photos",
      "additional_notes",
    ],
  },
  {
    id: "restaurant",
    name: "Restaurant Cleaning",
    category: "Commercial",
    icon: "fa-utensils",
    price: 40000,
    pricingType: "quote",
    shortDesc:
      "CleanConnect quotes this after reviewing the kitchen and how often you need cleaning.",
    longDesc: "Kitchen and dining cleaning scheduled around service hours.",
    duration: "3–6 Hours (estimate)",
    included: ["Kitchen degrease", "Dining", "Restrooms", "Floors", "Sanitize", "Trash"],
    formFields: [
      "property_size",
      "seating",
      "restrooms",
      "frequency",
      "description",
      "preferred_date",
      "preferred_time",
      "photos",
      "additional_notes",
    ],
  },
  {
    id: "warehouse",
    name: "Warehouse Cleaning",
    category: "Commercial",
    icon: "fa-warehouse",
    price: 90000,
    pricingType: "quote",
    shortDesc:
      "CleanConnect quotes this after reviewing the site. Large sites may need a physical inspection first.",
    longDesc: "Floor, racking and loading-bay cleaning for warehouses.",
    duration: "8–12 Hours (estimate)",
    included: ["Floor scrub", "Dust", "Racking", "Loading bays", "Restrooms", "Waste"],
    formFields: [
      "warehouse_size",
      "floors",
      "floor_condition",
      "description",
      "preferred_date",
      "photos",
      "additional_notes",
    ],
  },
];

export const PACKAGES = [
  { id: "standard", name: "Standard", multiplier: 1 },
  { id: "premium", name: "Premium", multiplier: 1.4 },
  { id: "express", name: "Express", multiplier: 1.7 },
];

export const QUOTE_SERVICES = SERVICE_CATALOG.filter((s) => s.pricingType === "quote");
export const FIXED_SERVICES = SERVICE_CATALOG.filter((s) => s.pricingType === "fixed");

/** Homepage and old links may use a readable slug instead of the catalogue id. */
const SERVICE_ALIASES: Record<string, string> = {
  "deep-cleaning": "deep",
  "house-cleaning": "house",
  "move-in": "movein",
  "move-in-cleaning": "movein",
  "move-out": "moveout",
  "move-out-cleaning": "moveout",
  "sofa-cleaning": "sofa",
  "airbnb-cleaning": "airbnb",
  "laundry-ironing": "laundry",
  "office-cleaning": "office",
  "post-construction": "postcon",
  "post-construction-cleaning": "postcon",
  "post-renovation": "postreno",
  "post-renovation-cleaning": "postreno",
  "fumigation-pest-control": "fumigation",
  "event-cleaning": "event",
  "event-cleanup": "event",
  "commercial-cleaning": "commercial",
  "school-cleaning": "school",
  "hospital-cleaning": "hospital",
  "restaurant-cleaning": "restaurant",
  "warehouse-cleaning": "warehouse",
};

export function resolveServiceId(idOrName?: string | null): string | null {
  const value = (idOrName ?? "").toLowerCase().trim();
  if (!value) return null;
  if (SERVICE_ALIASES[value]) return SERVICE_ALIASES[value];
  const found = SERVICE_CATALOG.find((s) => s.id === value || s.name.toLowerCase() === value);
  return found?.id ?? null;
}

export function findService(idOrName?: string | null): CatalogService {
  const id = resolveServiceId(idOrName);
  return SERVICE_CATALOG.find((s) => s.id === id) ?? SERVICE_CATALOG[0]!;
}

export function isQuoteService(idOrName?: string | null): boolean {
  return findService(idOrName).pricingType === "quote";
}

export function ngn(value: number) {
  return `₦${Math.round(value).toLocaleString("en-NG")}`;
}
