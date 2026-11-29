import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/components/admin/Toaster";
import { useApplySupplierToAll, useInvoiceMeta, useSaveInvoiceSettings } from "@/hooks/admin/useInvoices";
import { useConfirm } from "@/components/admin/useConfirm";
import AdminLayout from "../AdminLayout";

const fieldClass = "mt-1 block h-9 w-full rounded-lg border border-input bg-white px-2 text-sm text-foreground";

/**
 * How invoices are issued: Yulo's details printed on every invoice, the number prefix, and each
 * item's name, HSN/SAC code, unit and GST rate. Changes apply to invoices issued from now on.
 */
export default function InvoiceSettings() {
  const toast = useToast();
  const meta = useInvoiceMeta();
  const save = useSaveInvoiceSettings();
  const applyAll = useApplySupplierToAll();
  const confirm = useConfirm();
  const [dirty, setDirty] = useState(false);
  const [form, setForm] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!form && meta.data) {
      const s = meta.data.settings;
      setForm({
        prefix: s.prefix,
        supplier: Object.fromEntries(["legalName", "gstin", "address", "state", "email", "phone"].map((k) => [k, s.supplier[k] ?? ""])),
        items: s.items.map(({ key, name, hsnSac, unit, gstPercent, gstRates }) => ({ key, name, hsnSac, unit, gstPercent, gstRates })),
      });
    }
  }, [form, meta.data]);

  const back = (
    <Button asChild variant="outline">
      <Link to="/invoices">All invoices</Link>
    </Button>
  );
  if (!form)
    return (
      <AdminLayout title="Invoice settings" breadcrumb="Invoices" action={back}>
        <p className="text-sm text-muted-foreground">{meta.isError ? meta.error.message : "Loading…"}</p>
      </AdminLayout>
    );

  const askApplyAll = () =>
    confirm.ask({
      title: "Put these details on every invoice already issued?",
      description:
        "Every existing invoice gets Yulo's name, GSTIN, address and state as saved here. If the state changed, each invoice's tax is split again (CGST + SGST or IGST); amounts and numbers stay the same. Each invoice records the change in its history.",
      confirmLabel: "Update all invoices",
      onConfirm: () =>
        applyAll.mutateAsync(undefined, {
          onSuccess: (r) => toast.success(r.updated ? `Updated ${r.updated} of ${r.total} invoices.` : "Every invoice already has these details."),
          onError: (err) => toast.error(err, "Could not update the invoices."),
        }),
    });

  const setS = (k) => (e) => {
    setDirty(true);
    setForm((f) => ({ ...f, supplier: { ...f.supplier, [k]: k === "gstin" ? e.target.value.toUpperCase() : e.target.value } }));
  };
  const setItem = (idx, patch) => setForm((f) => ({ ...f, items: f.items.map((it, i) => (i === idx ? { ...it, ...patch } : it)) }));

  async function submit(e) {
    e.preventDefault();
    setError("");
    const t = (v) => v.trim() || null;
    try {
      await save.mutateAsync({
        prefix: form.prefix.trim(),
        supplier: { legalName: form.supplier.legalName.trim(), gstin: t(form.supplier.gstin), address: t(form.supplier.address), state: t(form.supplier.state), email: t(form.supplier.email), phone: t(form.supplier.phone) },
        items: form.items.map(({ key, name, hsnSac, unit, gstPercent }) => ({ key, name: name.trim(), hsnSac: hsnSac.trim(), unit: unit.trim(), gstPercent: Number(gstPercent) })),
      });
      toast.success("Invoice settings saved.");
      setDirty(false);
    } catch (err) {
      setError(err?.message ?? "Could not save.");
    }
  }

  return (
    <AdminLayout title="Invoice settings" breadcrumb="Invoices" subtitle="Applies to invoices issued from now on. Invoices already issued keep what they were issued with." action={back}>
      <form onSubmit={submit} className="mx-auto flex w-full max-w-4xl flex-col gap-5" noValidate>
        <Card>
          <CardContent className="grid gap-3 p-6 sm:grid-cols-2">
            <h2 className="text-base font-semibold sm:col-span-2">Yulo's details on every invoice</h2>
            <Field label="Legal name" value={form.supplier.legalName} onChange={setS("legalName")} />
            <Field label="GSTIN" value={form.supplier.gstin} onChange={setS("gstin")} placeholder="15 characters" />
            <Field label="Registered address" value={form.supplier.address} onChange={setS("address")} className="sm:col-span-2" />
            <label className="text-xs text-muted-foreground">
              State (decides CGST + SGST or IGST)
              <select value={form.supplier.state} onChange={setS("state")} className={fieldClass} aria-label="Yulo's state">
                <option value="">From the GSTIN</option>
                {(meta.data.states ?? []).map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            <Field label="Email" value={form.supplier.email} onChange={setS("email")} />
            <Field label="Phone" value={form.supplier.phone} onChange={setS("phone")} />
            <Field label="Invoice number prefix (up to 4 letters)" value={form.prefix} onChange={(e) => setForm((f) => ({ ...f, prefix: e.target.value.toUpperCase().slice(0, 4) }))} hint={`Numbers look like ${form.prefix || "YS"}/2627/00001 and restart each financial year.`} />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-3 p-6">
            <h2 className="text-base font-semibold">What Yulo sells</h2>
            <p className="text-xs text-muted-foreground">Check the HSN / SAC codes with your CA.</p>
            {form.items.map((it, idx) => (
              <div key={it.key} className="grid gap-3 rounded-xl border border-brand-cream/70 p-3 sm:grid-cols-4">
                <Field label="Name" value={it.name} onChange={(e) => setItem(idx, { name: e.target.value })} />
                <Field label="HSN / SAC" value={it.hsnSac} onChange={(e) => setItem(idx, { hsnSac: e.target.value.replace(/\D/g, "").slice(0, 8) })} inputMode="numeric" />
                <Field label="Unit" value={it.unit} onChange={(e) => setItem(idx, { unit: e.target.value })} />
                <label className="text-xs text-muted-foreground">
                  Default GST %
                  <select value={it.gstPercent} onChange={(e) => setItem(idx, { gstPercent: Number(e.target.value) })} className={fieldClass} aria-label={`GST rate for ${it.name}`}>
                    {it.gstRates.map((r) => (
                      <option key={r} value={r}>
                        {r}%
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-6">
            <div className="max-w-xl">
              <h2 className="text-base font-semibold">Invoices already issued</h2>
              <p className="text-sm text-muted-foreground">
                Each invoice keeps the details it was issued with. To correct them everywhere (say after a change of address), save the details above, then update all invoices.
              </p>
            </div>
            <Button type="button" variant="outline" onClick={askApplyAll} disabled={dirty || applyAll.isPending} title={dirty ? "Save the settings first" : undefined}>
              {applyAll.isPending ? "Updating…" : "Update all invoices"}
            </Button>
          </CardContent>
        </Card>

        {error ? (
          <p role="alert" className="text-sm text-brand-maroon">
            {error}
          </p>
        ) : null}
        <div className="flex justify-end">
          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? "Saving…" : "Save settings"}
          </Button>
        </div>
      </form>
      {confirm.dialog}
    </AdminLayout>
  );
}

function Field({ label, hint, className, ...props }) {
  return (
    <label className={`text-xs text-muted-foreground ${className ?? ""}`}>
      {label}
      <input {...props} className={fieldClass} />
      {hint ? <span className="mt-1 block">{hint}</span> : null}
    </label>
  );
}
