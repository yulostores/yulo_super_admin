// Enums and badge mappings mirrored from the backend models. Keeping them in
// one module stops the four copies of each *_VARIANT map from drifting apart.

// Restaurant.approvalStatus — server/models/Restaurant.js
export const STORE_STATUSES = [
  "pending",
  "active",
  "suspended",
  "rejected",
  "expired",
];

export const STORE_STATUS_VARIANT = {
  pending: "warn",
  active: "ok",
  suspended: "danger",
  rejected: "danger",
  expired: "muted",
};

export const STORE_STATUS_LABEL = {
  pending: "Pending Approval",
  active: "Approved",
  suspended: "Suspended",
  rejected: "Rejected",
  expired: "Expired",
};

export const STORE_PLANS = ["trial", "basic", "standard", "premium"];

// SupportTicket — server/models/SupportTicket.js. Since B12 the server stores and returns
// open → in_review → (awaiting_restaurant) → resolved; it still accepts the old in_progress /
// closed on input. awaiting_restaurant is only reached by asking the restaurant for
// information (Payouts → Payment issues), never set directly — hence TICKET_SETTABLE_STATUSES.
export const TICKET_STATUSES = [
  "open",
  "in_review",
  "awaiting_restaurant",
  "resolved",
];
export const TICKET_SETTABLE_STATUSES = ["open", "in_review", "resolved"];
export const TICKET_STATUS_LABEL = {
  open: "Open",
  in_review: "In review",
  awaiting_restaurant: "Awaiting restaurant",
  resolved: "Resolved",
  in_progress: "In review",
  closed: "Resolved",
};
export const TICKET_KINDS = [
  { value: "payment", label: "Payment issues" },
  { value: "general", label: "General" },
];
export const TICKET_PRIORITIES = ["low", "medium", "high"];
// Every category a ticket can carry (yulo_backend models/SupportTicket.js) — the customer
// app's Help & Support rows included — with how each reads in the portal.
export const TICKET_CATEGORY_LABELS = {
  order_delayed: "Order delayed",
  wrong_missing_items: "Wrong or missing items",
  veg_fleet_issue: "Veg-fleet delivery",
  payment_refund: "Payment or refund",
  billing: "Billing",
  technical: "Technical",
  account: "Account",
  delivery: "Delivery",
  payout: "Payout",
  other: "Other",
};
export const TICKET_CATEGORIES = Object.keys(TICKET_CATEGORY_LABELS);
export const ticketCategoryLabel = (c) => TICKET_CATEGORY_LABELS[c] ?? String(c ?? "—").replace(/_/g, " ");

export const TICKET_STATUS_VARIANT = {
  open: "danger",
  in_review: "info",
  awaiting_restaurant: "warn",
  resolved: "ok",
  in_progress: "info",
  closed: "muted",
};

export const TICKET_PRIORITY_VARIANT = {
  low: "muted",
  medium: "warn",
  high: "danger",
};

// DeliveryPartner.status — duty/eligibility, not KYC.
export const PARTNER_STATUSES = ["active", "busy", "inactive", "suspended"];

export const PARTNER_STATUS_VARIANT = {
  active: "ok",
  busy: "warn",
  inactive: "muted",
  suspended: "danger",
};

// DeliveryPartner.verificationStatus — KYC, independent of duty status.
export const PARTNER_VERIFICATION_VARIANT = {
  pending_documents: "muted",
  under_review: "warn",
  approved: "ok",
  rejected: "danger",
  resubmission_required: "warn",
};

export const PARTNER_VERIFICATION_LABEL = {
  pending_documents: "Pending documents",
  under_review: "Under review",
  approved: "Approved",
  rejected: "Rejected",
  resubmission_required: "Resubmission required",
};

export const PAYOUT_STATUS_VARIANT = {
  pending: "warn",
  processing: "info",
  paid: "ok",
};

export const DOCUMENT_STATUS_VARIANT = {
  pending: "warn",
  verified: "ok",
  rejected: "danger",
};

export const VEHICLE_TYPES = [
  { value: "2_wheeler", label: "2 Wheeler" },
  { value: "ev_2_wheeler", label: "EV 2 Wheeler" },
  { value: "non_rto_2_wheeler", label: "Non-RTO 2 Wheeler" },
];

// A rider's fleet: Veg = Veg-Only Fleet (veg orders, dedicated bag); Non-veg = Standard Fleet
// (all orders). The server's values are 'veg' and 'standard'.
export const FLEET_TYPES = [
  { value: "veg", label: "Veg (Veg-Only Fleet)" },
  { value: "standard", label: "Non-veg (Standard Fleet)" },
];
export const fleetLabel = (value) =>
  FLEET_TYPES.find((f) => f.value === value)?.label ?? "Non-veg (Standard Fleet)";

export const ACCOUNT_TYPES = [
  { value: "savings", label: "Savings" },
  { value: "current", label: "Current" },
];

export const GENDERS = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "other", label: "Other" },
];

// Restaurant document types the admin console reviews.
export const STORE_DOCUMENT_TYPES = [
  { type: "fssai_license", label: "FSSAI License" },
  { type: "business_registration", label: "Business Registration" },
  { type: "gst_certificate", label: "GST Certificate" },
  { type: "pan_card", label: "Identity Proof (PAN)" },
  { type: "address_proof", label: "Address Proof" },
  { type: "bank_statement", label: "Bank Statement" },
];

// DeliveryPartner document types — the `docType` path segment used by
// PATCH /admin/delivery-partners/:id/documents/:docType/verify.
export const PARTNER_DOCUMENT_TYPES = [
  { type: "aadhar_card", label: "Aadhaar Card" },
  { type: "driving_license", label: "Driving License" },
  { type: "vehicle_rc", label: "Vehicle RC" },
  { type: "insurance_document", label: "Insurance Document" },
  { type: "profile_photo", label: "Profile Photo" },
];

export const DAYS = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
];

export const MAX_UPLOAD_MB = 5;

// Delivery geography — mirrors server/config/delivery.config.js. Shown on the store detail
// so an admin can tell "this store is out of range for that customer" from "this store has
// no usable map point at all", which used to look identical (invisible) from here.
export const DISCOVERY_RADIUS_KM = 25;
export const DEFAULT_DELIVERY_RADIUS_KM = DISCOVERY_RADIUS_KM;
export const MAX_DELIVERY_RADIUS_KM = DISCOVERY_RADIUS_KM;

// The envelope services/address.service.js validates customer pins against. Used here only
// to flag a store whose coordinates fall outside it — almost always a reversed [lat, lng].
export const INDIA_BBOX = { minLng: 68, maxLng: 98, minLat: 6, maxLat: 38 };
