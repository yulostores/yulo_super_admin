import client from "./client";

// Yulo's tax invoices — /api/admin/invoices (yulo_backend services/invoice.service.js). Every call
// resolves to the response's `data`; failures reject with the client's Error.
const data = (p) => p.then((r) => r.data.data);
const blob = (p) => p.then((r) => r.data);

export const invoicesApi = {
  /** { invoices, total, page, pages, limit, summary } — filters q, from, to, item, source, buyerKind, buyerType, status */
  list: (params = {}) => data(client.get("/admin/invoices", { params })),
  /** { settings, gstRates, units, buyerTypes, states, sources } */
  meta: () => data(client.get("/admin/invoices/meta")),
  get: (id) => data(client.get(`/admin/invoices/${id}`)).then((d) => d.invoice),
  create: (body) => data(client.post("/admin/invoices", body)).then((d) => d.invoice),
  update: (id, body) => data(client.patch(`/admin/invoices/${id}`, body)).then((d) => d.invoice),
  cancel: (id, reason) => data(client.post(`/admin/invoices/${id}/cancel`, { reason })).then((d) => d.invoice),
  pdf: (id) => blob(client.get(`/admin/invoices/${id}/pdf`, { responseType: "blob" })),
  /** The GST tax report as Excel (Blob), for the same filters. */
  taxReport: (params = {}) => blob(client.get("/admin/invoices/tax-report.xlsx", { params, responseType: "blob" })),
  /** Sellers and restaurants for "Bill to": { buyers: [{ kind, id, name, city, storeCode }] } */
  searchBuyers: (params = {}) => data(client.get("/admin/invoices/buyers", { params })),
  buyer: (kind, id) => data(client.get(`/admin/invoices/buyers/${kind}/${id}`)).then((d) => d.buyer),
  /** Yulo's current details onto every invoice already issued: { updated, total } */
  applySupplierToAll: () => data(client.post("/admin/invoices/settings/apply-to-all")),
  saveSettings: (body) => data(client.put("/admin/invoices/settings", body)).then((d) => d.settings),
};
