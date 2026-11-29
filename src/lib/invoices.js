// Invoice helpers shared by the invoice screens. The money math mirrors the server
// (yulo_backend services/invoice.service.js priceLine) so the form's preview shows what the
// invoice will say; the server's numbers are the ones saved.

export const BUYER_KIND_LABEL = {
  seller: "Coupon seller",
  restaurant: "Restaurant",
  job_applicant: "Job applicant",
  business_applicant: "Seller applicant",
  other: "Other buyer",
};

export const rupeesText = (paise) =>
  `₹${((paise ?? 0) / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** "1,234.50" typed → 123450 paise; blank/invalid → null. */
export function toPaise(text) {
  const n = Number(String(text ?? "").replace(/,/g, "").trim());
  if (!String(text ?? "").trim() || !Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 100);
}
export const toRupeesInput = (paise) => (paise == null ? "" : String(paise / 100));

const roundHalfUp = (n) => Math.sign(n) * Math.round(Math.abs(n));

export function priceLine(line, intraState) {
  const gross = Math.round((Number(line.quantity) || 0) * (line.unitPricePaise ?? 0));
  const discount = Math.min(line.discountPaise ?? 0, gross);
  const net = gross - discount;
  let taxable;
  let gst;
  if (line.priceIncludesGst) {
    taxable = roundHalfUp((net * 100) / (100 + line.gstPercent));
    gst = net - taxable;
  } else {
    taxable = net;
    gst = roundHalfUp((net * line.gstPercent) / 100);
  }
  const cgst = intraState ? Math.floor(gst / 2) : 0;
  return { gross, discount, taxable, cgst, sgst: intraState ? gst - cgst : 0, igst: intraState ? 0 : gst, total: taxable + gst };
}

const norm = (s) => String(s ?? "").trim().toLowerCase();
export const isIntraState = (supplierState, buyerState) =>
  !norm(supplierState) || !norm(buyerState) || norm(supplierState) === norm(buyerState);

export function totalsOf(lines, intraState) {
  const priced = lines.map((l) => priceLine(l, intraState));
  const sum = (k) => priced.reduce((n, p) => n + p[k], 0);
  return { priced, taxable: sum("taxable"), discount: sum("discount"), cgst: sum("cgst"), sgst: sum("sgst"), igst: sum("igst"), total: sum("total") };
}

/** The filters as the API's query: blanks left out. */
export function invoiceQuery(filters, q = "") {
  const out = {};
  for (const [k, v] of Object.entries(filters)) if (v) out[k] = v;
  if (q) out.q = q;
  return out;
}
