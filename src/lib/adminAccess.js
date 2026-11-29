// Which portal pages a signed-in account may open. The super admin ('admin') opens everything; a
// team account ('admin_member', phone + PIN) only the pages its role grants. Keys mirror
// yulo_backend server/config/adminSections.js — the server enforces the same rules on every API
// call, this only decides what the sidebar shows and where the app sends people.

// Most specific prefix first (/coupons/complimentary before /coupons).
const SUPER_ONLY = "__super_admin";

const ROUTE_SECTIONS = [
  // Invoice settings (Yulo's GSTIN, number prefix, tax rates): super admin only.
  ["/invoices/settings", SUPER_ONLY],
  ["/coupons/complimentary", "complimentary"],
  ["/coupons", "coupons"],
  ["/stores", "stores"],
  ["/finance", "finance"],
  ["/money", "money"],
  ["/transactions", "transactions"],
  ["/weekly-report", "weekly_report"],
  ["/bills", "bills"],
  ["/invoices", "invoices"],
  ["/customers", "customers"],
  ["/payouts", "payouts"],
  ["/delivery-partners", "delivery_partners"],
  ["/tickets", "tickets"],
  ["/job-applications", "job_applications"],
  ["/sellers", "sellers"],
  ["/partner-applications", "seller_applications"],
  ["/coupon-offers", "coupon_offers"],
  ["/coupon-plans", "coupon_plans"],
  ["/coupon-categories", "coupon_categories"],
  ["/coupon-reports", "coupon_reports"],
  ["/seller-bills", "seller_bills"],
  ["/reminder-campaigns", "reminder_campaigns"],
  ["/coupon-settings", "coupon_settings"],
];


/** The section a portal path belongs to ("/" is the dashboard; unknown paths are super admin only). */
export function sectionForPath(path) {
  if (path === "/" || path === "") return "dashboard";
  const hit = ROUTE_SECTIONS.find(([prefix]) => path === prefix || path.startsWith(`${prefix}/`));
  return hit ? hit[1] : SUPER_ONLY;
}

export const isSuperAdmin = (user) => user?.role === "admin";

/** May this account open `path`? */
export function canOpen(user, path) {
  if (!user) return false;
  if (isSuperAdmin(user)) return true;
  const section = sectionForPath(path);
  return section !== SUPER_ONLY && (user.sections ?? []).includes(section);
}

/** Where a team account lands: its first allowed sidebar page, or null if it has none. */
export function firstAllowedPath(user, navPaths) {
  return navPaths.find((p) => canOpen(user, p)) ?? null;
}
