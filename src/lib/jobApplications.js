// Careers portal applications — the hiring statuses and how they read in the admin portal.
// Keys mirror yulo_backend/server/config/careers.config.js (APPLICATION_STATUSES).

export const JOB_STATUSES = [
  { key: "new", label: "New", variant: "info" },
  { key: "shortlisted", label: "Shortlisted", variant: "warn" },
  { key: "interview", label: "Interview", variant: "warn" },
  { key: "hired", label: "Hired", variant: "ok" },
  { key: "rejected", label: "Rejected", variant: "danger" },
];

export const UNPAID_STATUS = {
  key: "pending_payment",
  label: "Fee unpaid",
  variant: "muted",
};

export function jobStatus(key) {
  return (
    JOB_STATUSES.find((s) => s.key === key) ??
    (key === UNPAID_STATUS.key
      ? UNPAID_STATUS
      : { key, label: key, variant: "muted" })
  );
}

export const GENDER_LABEL = { male: "Male", female: "Female", other: "Other" };

/** "₹15,000 – ₹25,000" (monthly). */
export function salaryRange(min, max) {
  const f = (n) => `₹${Number(n).toLocaleString("en-IN")}`;
  if (min == null && max == null) return "—";
  if (min === max) return f(min);
  return `${f(min)} – ${f(max)}`;
}

/** A calendar date ("2000-11-23") as "23 Nov 2000", without any timezone shift. */
export function calendarDate(iso) {
  if (!iso) return "—";
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

// "Choose your business" applications — keys mirror yulo_backend config/partnerApplication.config.js.
export const PARTNER_STATUSES = [
  { key: "new", label: "New", variant: "info" },
  { key: "contacted", label: "Contacted", variant: "warn" },
  { key: "onboarded", label: "Onboarded", variant: "ok" },
  { key: "rejected", label: "Rejected", variant: "danger" },
];

export function partnerStatus(key) {
  return (
    PARTNER_STATUSES.find((s) => s.key === key) ??
    (key === UNPAID_STATUS.key ? UNPAID_STATUS : { key, label: key, variant: "muted" })
  );
}
