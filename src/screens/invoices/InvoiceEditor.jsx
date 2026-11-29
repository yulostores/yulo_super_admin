import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Plus, Search, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/admin/Toaster";
import { invoicesApi } from "@/api/invoices.api";
import { useDebouncedValue } from "@/hooks/admin/useDebouncedValue";
import { useBuyerSearch, useInvoice, useInvoiceMeta, useSaveInvoice } from "@/hooks/admin/useInvoices";
import { BUYER_KIND_LABEL, isIntraState, rupeesText, toPaise, toRupeesInput, totalsOf } from "@/lib/invoices";
import AdminLayout from "../AdminLayout";

const fieldClass = "mt-1 block h-9 w-full rounded-lg border border-input bg-white px-2 text-sm text-foreground disabled:bg-muted";
const BLANK_BUYER = { kind: "restaurant", refId: null, type: "", businessName: "", contactName: "", phone: "", email: "", gstin: "", address: "", city: "", state: "", pincode: "", storeCode: "" };

// "2026-11-29T15:30" in the browser's time zone, for <input type="datetime-local">.
const localInput = (d) => {
  const x = d ? new Date(d) : new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}T${pad(x.getHours())}:${pad(x.getMinutes())}`;
};

const lineFromItem = (item) => ({
  itemKey: item.key,
  name: item.name,
  description: "",
  hsnSac: item.hsnSac,
  quantity: "1",
  unit: item.unit,
  price: "",
  discount: "",
  gstPercent: item.gstPercent,
  priceIncludesGst: false,
});

const lineFromInvoice = (l) => ({
  itemKey: l.itemKey,
  name: l.name,
  description: l.description ?? "",
  hsnSac: l.hsnSac ?? "",
  quantity: String(l.quantity),
  unit: l.unit,
  price: toRupeesInput(l.unitPricePaise),
  discount: l.discountPaise ? toRupeesInput(l.discountPaise) : "",
  gstPercent: l.gstPercent,
  priceIncludesGst: Boolean(l.priceIncludesGst),
});

/** New invoice (/invoices/new) or edit one (/invoices/:id/edit). */
export default function InvoiceEditor() {
  const { id } = useParams();
  const editing = Boolean(id);
  const navigate = useNavigate();
  const toast = useToast();
  const meta = useInvoiceMeta();
  const existing = useInvoice(id);
  const save = useSaveInvoice(id);

  const [issuedAt, setIssuedAt] = useState(localInput());
  // The date as loaded: sent back only when changed (the field has no seconds).
  const [loadedAt, setLoadedAt] = useState(null);
  const [buyer, setBuyer] = useState(BLANK_BUYER);
  const [lines, setLines] = useState([]);
  const [payment, setPayment] = useState({ status: "paid", method: "", reference: "" });
  const [notes, setNotes] = useState("");
  const [editNote, setEditNote] = useState("");
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);

  const settings = meta.data?.settings;
  const items = settings?.items ?? [];

  // Fill the form once: from the invoice being edited, or one QR-stand line for a new one.
  useEffect(() => {
    if (loaded || !settings) return;
    if (editing) {
      if (!existing.data) return;
      const i = existing.data;
      setIssuedAt(localInput(i.issuedAt));
      setLoadedAt(localInput(i.issuedAt));
      setBuyer({ ...BLANK_BUYER, ...Object.fromEntries(Object.entries(i.buyer).map(([k, v]) => [k, v ?? (k === "refId" ? null : "")])) });
      setLines(i.lines.map(lineFromInvoice));
      setPayment({ status: i.payment?.status ?? "paid", method: i.payment?.method ?? "", reference: i.payment?.reference ?? "" });
      setNotes(i.notes ?? "");
    } else {
      setLines([lineFromItem(items.find((x) => x.key === "qr_stand") ?? items[0])]);
    }
    setLoaded(true);
  }, [loaded, settings, editing, existing.data, items]);

  const parsedLines = lines.map((l) => ({
    ...l,
    quantity: Number(l.quantity),
    unitPricePaise: toPaise(l.price),
    discountPaise: toPaise(l.discount) ?? 0,
  }));
  const intraState = isIntraState(editing ? existing.data?.supplier?.state : settings?.supplier?.state, buyer.state);
  const totals = totalsOf(parsedLines, intraState);

  const setB = (k) => (e) => setBuyer((b) => ({ ...b, [k]: e.target.value }));
  const setLine = (idx, patch) => setLines((ls) => ls.map((l, i) => (i === idx ? { ...l, ...patch } : l)));

  async function submit(e) {
    e.preventDefault();
    setError("");
    const bad = parsedLines.findIndex((l) => !(l.quantity > 0) || l.unitPricePaise == null);
    if (!parsedLines.length) return setError("Add at least one item.");
    if (bad !== -1) return setError(`Item ${bad + 1}: enter a quantity above 0 and a price.`);
    if (!buyer.businessName.trim() && !buyer.contactName.trim()) return setError("Enter the business name or the buyer's name.");
    const clean = (v) => (typeof v === "string" ? v.trim() || null : v);
    const body = {
      ...(editing && issuedAt === loadedAt ? {} : { issuedAt: new Date(issuedAt).toISOString() }),
      buyer: Object.fromEntries(Object.entries(buyer).map(([k, v]) => [k, clean(v)])),
      lines: parsedLines.map((l) => ({
        itemKey: l.itemKey,
        name: l.name.trim() || undefined,
        description: l.description.trim(),
        hsnSac: l.hsnSac.trim(),
        quantity: l.quantity,
        unit: l.unit.trim() || undefined,
        unitPricePaise: l.unitPricePaise,
        discountPaise: l.discountPaise,
        gstPercent: Number(l.gstPercent),
        priceIncludesGst: l.priceIncludesGst,
      })),
      payment: { status: payment.status, method: clean(payment.method), reference: clean(payment.reference) },
      notes: notes.trim(),
      ...(editing && editNote.trim() ? { editNote: editNote.trim() } : {}),
    };
    try {
      const saved = await save.mutateAsync(body);
      toast.success(editing ? `Invoice ${saved.invoiceNumber} saved.` : `Invoice ${saved.invoiceNumber} created.`);
      navigate(`/invoices/${saved._id}`);
    } catch (err) {
      setError(err?.message ?? "Could not save the invoice.");
    }
  }

  const title = editing ? `Edit ${existing.data?.invoiceNumber ?? "invoice"}` : "New invoice";
  const back = (
    <Button asChild variant="outline">
      <Link to={editing ? `/invoices/${id}` : "/invoices"}>Back</Link>
    </Button>
  );
  if (meta.isError || existing.isError)
    return (
      <AdminLayout title={title} breadcrumb="Invoices" action={back}>
        <p role="alert" className="text-sm text-brand-maroon">
          {(meta.error ?? existing.error)?.message ?? "Could not load."}
        </p>
      </AdminLayout>
    );
  if (!loaded)
    return (
      <AdminLayout title={title} breadcrumb="Invoices" action={back}>
        <p className="text-sm text-muted-foreground">Loading…</p>
      </AdminLayout>
    );
  if (editing && existing.data?.status === "cancelled")
    return (
      <AdminLayout title={title} breadcrumb="Invoices" action={back}>
        <p className="text-sm text-muted-foreground">A cancelled invoice can't be edited.</p>
      </AdminLayout>
    );

  const linkedBuyer = editing && ["job_applicant", "business_applicant"].includes(buyer.kind);

  return (
    <AdminLayout title={title} breadcrumb="Invoices" action={back}>
      <form onSubmit={submit} className="mx-auto flex w-full max-w-5xl flex-col gap-5" noValidate>
        <Card>
          <CardContent className="grid gap-4 p-6 sm:grid-cols-3">
            <label className="text-xs text-muted-foreground">
              Date &amp; time
              <input type="datetime-local" required value={issuedAt} onChange={(e) => setIssuedAt(e.target.value)} className={fieldClass} />
            </label>
            {editing ? (
              <div className="text-xs text-muted-foreground sm:col-span-2">
                Invoice number
                <p className="mt-2 font-mono text-sm font-semibold text-foreground">{existing.data.invoiceNumber}</p>
                <p>The number never changes. The date must stay in the same financial year.</p>
              </div>
            ) : (
              <p className="self-end text-xs text-muted-foreground sm:col-span-2">The next invoice number is given when you save.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-4 p-6">
            <h2 className="text-base font-semibold">Bill to</h2>
            {linkedBuyer ? (
              <p className="text-sm text-muted-foreground">{BUYER_KIND_LABEL[buyer.kind]} from the careers portal.</p>
            ) : (
              <BuyerPicker
                kind={buyer.kind}
                onKind={(kind) => setBuyer({ ...BLANK_BUYER, kind })}
                onPick={(b) => setBuyer({ ...BLANK_BUYER, ...Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v ?? (k === "refId" ? null : "")])) })}
                picked={buyer.refId ? buyer.businessName : null}
              />
            )}
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Business name" value={buyer.businessName} onChange={setB("businessName")} />
              <Field label="Contact name" value={buyer.contactName} onChange={setB("contactName")} />
              <label className="text-xs text-muted-foreground">
                Buyer type
                <input list="buyer-types" value={buyer.type} onChange={setB("type")} className={fieldClass} placeholder="Restaurant, Cafe, Salon…" />
                <datalist id="buyer-types">
                  {(meta.data?.buyerTypes ?? []).map((t) => (
                    <option key={t} value={t} />
                  ))}
                </datalist>
              </label>
              <Field label="Buyer GST No." value={buyer.gstin} onChange={(e) => setBuyer((b) => ({ ...b, gstin: e.target.value.toUpperCase() }))} placeholder="Leave blank if not registered" />
              <Field label="Phone" value={buyer.phone} onChange={setB("phone")} />
              <Field label="Email" value={buyer.email} onChange={setB("email")} />
              <Field label="Address" value={buyer.address} onChange={setB("address")} className="sm:col-span-3" />
              <Field label="City" value={buyer.city} onChange={setB("city")} />
              <label className="text-xs text-muted-foreground">
                State
                <select value={buyer.state} onChange={setB("state")} className={fieldClass} aria-label="State">
                  <option value="">Not known</option>
                  {[...new Set([...(meta.data?.states ?? []), ...(buyer.state ? [buyer.state] : [])])].map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
              <Field label="Pincode" value={buyer.pincode} onChange={setB("pincode")} />
              <Field label="Store code" value={buyer.storeCode} onChange={setB("storeCode")} />
            </div>
            <p className="text-xs text-muted-foreground">
              {intraState
                ? `CGST + SGST — the buyer is in ${settings?.supplier?.state || "Yulo's state"}${buyer.state ? "" : " (state not known)"}.`
                : `IGST — the buyer is in ${buyer.state}, Yulo in ${settings?.supplier?.state}.`}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-4 p-6">
            <h2 className="text-base font-semibold">Items</h2>
            {lines.map((l, idx) => {
              const item = items.find((x) => x.key === l.itemKey) ?? items[0];
              const p = totals.priced[idx];
              return (
                <fieldset key={idx} className="grid gap-3 rounded-xl border border-brand-cream/70 p-4 sm:grid-cols-6" aria-label={`Item ${idx + 1}`}>
                  <label className="text-xs text-muted-foreground sm:col-span-2">
                    Item
                    <select
                      value={l.itemKey}
                      onChange={(e) => setLine(idx, lineFromItem(items.find((x) => x.key === e.target.value)))}
                      className={fieldClass}
                      aria-label={`Item ${idx + 1}`}
                    >
                      {items.map((x) => (
                        <option key={x.key} value={x.key}>
                          {x.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <Field label="Name on invoice" value={l.name} onChange={(e) => setLine(idx, { name: e.target.value })} className="sm:col-span-2" />
                  <Field label="HSN / SAC" value={l.hsnSac} onChange={(e) => setLine(idx, { hsnSac: e.target.value.replace(/\D/g, "").slice(0, 8) })} inputMode="numeric" />
                  <label className="text-xs text-muted-foreground">
                    GST %
                    <select value={l.gstPercent} onChange={(e) => setLine(idx, { gstPercent: Number(e.target.value) })} className={fieldClass} aria-label={`GST rate, item ${idx + 1}`}>
                      {[...new Set([...item.gstRates, Number(l.gstPercent)])].sort((a, b) => a - b).map((r) => (
                        <option key={r} value={r}>
                          {r}%
                        </option>
                      ))}
                    </select>
                  </label>
                  <Field label="Description (optional)" value={l.description} onChange={(e) => setLine(idx, { description: e.target.value })} className="sm:col-span-2" placeholder="e.g. Standard plan, Dec 2026" />
                  <Field label="Quantity" value={l.quantity} onChange={(e) => setLine(idx, { quantity: e.target.value })} inputMode="decimal" />
                  <label className="text-xs text-muted-foreground">
                    Unit
                    <input list="units" value={l.unit} onChange={(e) => setLine(idx, { unit: e.target.value })} className={fieldClass} />
                  </label>
                  <Field label={l.priceIncludesGst ? "Price per unit, incl. GST (₹)" : "Price per unit (₹)"} value={l.price} onChange={(e) => setLine(idx, { price: e.target.value })} inputMode="decimal" />
                  <Field label="Discount (₹)" value={l.discount} onChange={(e) => setLine(idx, { discount: e.target.value })} inputMode="decimal" placeholder="0" />
                  <label className="flex items-center gap-2 text-sm sm:col-span-3">
                    <input type="checkbox" checked={l.priceIncludesGst} onChange={(e) => setLine(idx, { priceIncludesGst: e.target.checked })} />
                    Price already includes GST
                  </label>
                  <div className="flex items-center justify-end gap-3 text-sm sm:col-span-3">
                    <span className="text-muted-foreground">
                      Taxable {rupeesText(p.taxable)} · GST {rupeesText(p.cgst + p.sgst + p.igst)}
                    </span>
                    <span className="font-semibold tabular-nums">{rupeesText(p.total)}</span>
                    {lines.length > 1 ? (
                      <Button type="button" variant="ghost" size="icon" aria-label={`Remove item ${idx + 1}`} onClick={() => setLines((ls) => ls.filter((_, i) => i !== idx))}>
                        <Trash2 />
                      </Button>
                    ) : null}
                  </div>
                </fieldset>
              );
            })}
            <datalist id="units">
              {(meta.data?.units ?? []).map((u) => (
                <option key={u} value={u} />
              ))}
            </datalist>
            <Button type="button" variant="outline" onClick={() => setLines((ls) => [...ls, lineFromItem(items[0])])}>
              <Plus aria-hidden="true" /> Add item
            </Button>

            <dl className="ml-auto grid w-full max-w-sm grid-cols-2 gap-y-1 text-sm" aria-label="Invoice totals">
              <dt className="text-muted-foreground">Taxable amount</dt>
              <dd className="text-right tabular-nums">{rupeesText(totals.taxable)}</dd>
              {totals.discount ? (
                <>
                  <dt className="text-muted-foreground">Discount (included)</dt>
                  <dd className="text-right tabular-nums">{rupeesText(totals.discount)}</dd>
                </>
              ) : null}
              {intraState ? (
                <>
                  <dt className="text-muted-foreground">CGST</dt>
                  <dd className="text-right tabular-nums">{rupeesText(totals.cgst)}</dd>
                  <dt className="text-muted-foreground">SGST</dt>
                  <dd className="text-right tabular-nums">{rupeesText(totals.sgst)}</dd>
                </>
              ) : (
                <>
                  <dt className="text-muted-foreground">IGST</dt>
                  <dd className="text-right tabular-nums">{rupeesText(totals.igst)}</dd>
                </>
              )}
              <dt className="border-t pt-1 font-bold">Net payable</dt>
              <dd className="border-t pt-1 text-right font-bold tabular-nums" data-testid="invoice-total">
                {rupeesText(totals.total)}
              </dd>
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="grid gap-3 p-6 sm:grid-cols-3">
            <h2 className="text-base font-semibold sm:col-span-3">Payment and notes</h2>
            <label className="text-xs text-muted-foreground">
              Payment
              <select value={payment.status} onChange={(e) => setPayment((p) => ({ ...p, status: e.target.value }))} className={fieldClass} aria-label="Payment status">
                <option value="paid">Paid</option>
                <option value="unpaid">Not paid yet</option>
              </select>
            </label>
            <Field label="Paid by (UPI, cash, bank transfer…)" value={payment.method} onChange={(e) => setPayment((p) => ({ ...p, method: e.target.value }))} />
            <Field label="Payment reference" value={payment.reference} onChange={(e) => setPayment((p) => ({ ...p, reference: e.target.value }))} />
            <label className="text-xs text-muted-foreground sm:col-span-3">
              Notes printed on the invoice (optional)
              <textarea value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} rows={2} className="mt-1 block w-full rounded-lg border border-input bg-white px-2 py-1.5 text-sm text-foreground" />
            </label>
            {editing ? <Field label="What did you change? (kept in the invoice's history)" value={editNote} onChange={(e) => setEditNote(e.target.value)} className="sm:col-span-3" /> : null}
          </CardContent>
        </Card>

        {error ? (
          <p role="alert" className="text-sm text-brand-maroon">
            {error}
          </p>
        ) : null}
        <div className="flex justify-end gap-2">
          {back}
          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? "Saving…" : editing ? "Save changes" : "Create invoice"}
          </Button>
        </div>
      </form>
    </AdminLayout>
  );
}

function Field({ label, className, ...props }) {
  return (
    <label className={`text-xs text-muted-foreground ${className ?? ""}`}>
      {label}
      <input {...props} className={fieldClass} />
    </label>
  );
}

// Restaurant / coupon seller from the platform (details filled in), or anyone else typed by hand.
function BuyerPicker({ kind, onKind, onPick, picked }) {
  const toast = useToast();
  const [text, setText] = useState("");
  const q = useDebouncedValue(text.trim(), 250);
  const searchable = kind === "restaurant" || kind === "seller";
  const params = useMemo(() => ({ q, kind }), [q, kind]);
  const results = useBuyerSearch(params, searchable && q.length > 0);
  const [loading, setLoading] = useState(false);

  async function pick(b) {
    setLoading(true);
    try {
      onPick(await invoicesApi.buyer(b.kind, b.id));
      setText("");
    } catch (err) {
      toast.error(err, "Could not load the buyer's details.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Buyer">
        {[
          ["restaurant", "Restaurant"],
          ["seller", "Coupon seller"],
          ["other", "Someone else"],
        ].map(([k, label]) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={kind === k}
            onClick={() => onKind(k)}
            className={`rounded-full border px-3 py-1.5 text-sm font-medium ${kind === k ? "border-brand-orange bg-brand-orange text-white" : "border-brand-cream bg-white text-brand-ink2 hover:bg-brand-cream/40"}`}
          >
            {label}
          </button>
        ))}
      </div>
      {searchable ? (
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={kind === "restaurant" ? "Search restaurants by name…" : "Search sellers by name…"}
            aria-label={kind === "restaurant" ? "Search restaurants" : "Search sellers"}
            className="pl-9"
          />
          {q && results.data ? (
            <ul className="absolute z-10 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border bg-white shadow-md" role="listbox">
              {results.data.buyers.length === 0 ? <li className="px-3 py-2 text-sm text-muted-foreground">Nothing found.</li> : null}
              {results.data.buyers.map((b) => (
                <li key={b.id}>
                  <button type="button" role="option" aria-selected="false" disabled={loading} onClick={() => pick(b)} className="w-full px-3 py-2 text-left text-sm hover:bg-brand-cream/40">
                    <span className="font-medium">{b.name}</span>
                    <span className="text-muted-foreground"> · {[b.city, b.storeCode].filter(Boolean).join(" · ")}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
      {picked ? <p className="text-sm">Billing <span className="font-semibold">{picked}</span> — they'll see this invoice in their app. Every detail below can be changed.</p> : null}
      {searchable && !picked ? <p className="text-xs text-muted-foreground">Pick one so it shows in their app, or type the details by hand.</p> : null}
    </div>
  );
}
