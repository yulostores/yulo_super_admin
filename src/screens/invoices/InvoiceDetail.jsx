import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Ban, Download, Pencil } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/components/admin/Toaster";
import { useConfirm } from "@/components/admin/useConfirm";
import { invoicesApi } from "@/api/invoices.api";
import { useCancelInvoice, useInvoice } from "@/hooks/admin/useInvoices";
import { saveBlob } from "@/lib/download";
import { formatDateTime } from "@/lib/format";
import { BUYER_KIND_LABEL, rupeesText } from "@/lib/invoices";
import AdminLayout from "../AdminLayout";
import { useCanDownload } from "@/context/AdminAuthContext";

const FIELD_LABEL = { issuedAt: "date", buyer: "billed-to details", lines: "items", payment: "payment", notes: "notes", supplier: "Yulo's details" };
const qty = (n) => (Number.isInteger(n) ? n : n.toFixed(2));

/** One tax invoice as issued, with Download PDF, Edit and Cancel, and its edit history. */
export default function InvoiceDetail() {
  const canDownload = useCanDownload();
  const { id } = useParams();
  const toast = useToast();
  const confirm = useConfirm();
  const invoice = useInvoice(id);
  const cancel = useCancelInvoice(id);
  const [downloading, setDownloading] = useState(false);
  const back = (
    <Button asChild variant="outline">
      <Link to="/invoices">All invoices</Link>
    </Button>
  );

  if (invoice.isError)
    return (
      <AdminLayout title="Invoice" breadcrumb="Invoices" action={back}>
        <p role="alert" className="text-sm text-brand-maroon">
          {invoice.error?.status === 404 ? "This invoice doesn't exist." : (invoice.error?.message ?? "Could not load the invoice.")}
        </p>
      </AdminLayout>
    );
  if (invoice.isLoading)
    return (
      <AdminLayout title="Invoice" breadcrumb="Invoices" action={back}>
        <p className="text-sm text-muted-foreground">Loading…</p>
      </AdminLayout>
    );

  const i = invoice.data;
  const b = i.buyer;
  const cancelled = i.status === "cancelled";

  async function download() {
    setDownloading(true);
    try {
      saveBlob(await invoicesApi.pdf(i._id), `invoice-${i.invoiceNumber.replace(/\//g, "-")}.pdf`);
    } catch (err) {
      toast.error(err, "Could not download the invoice.");
    } finally {
      setDownloading(false);
    }
  }

  const askCancel = () =>
    confirm.ask({
      title: `Cancel invoice ${i.invoiceNumber}?`,
      description: "It keeps its number and stays in the list marked Cancelled. It is left out of the totals, and the tax report shows it as Cancelled with amounts of 0. This can't be undone.",
      confirmLabel: "Cancel invoice",
      tone: "danger",
      requireReason: true,
      reasonLabel: "Why is it cancelled?",
      minReasonLength: 3,
      onConfirm: (reason) =>
        cancel.mutateAsync(reason, {
          onSuccess: () => toast.success(`Invoice ${i.invoiceNumber} cancelled.`),
          onError: (err) => toast.error(err, "Could not cancel the invoice."),
        }),
    });

  return (
    <AdminLayout
      title={`Invoice ${i.invoiceNumber}`}
      breadcrumb="Invoices"
      subtitle={`${b.businessName ?? b.contactName ?? "—"} · ${i.source.label} · ${formatDateTime(i.issuedAt)}`}
      action={
        <div className="flex flex-wrap gap-2">
          {back}
          {!cancelled ? (
            <>
              <Button variant="outline" onClick={askCancel}>
                <Ban aria-hidden="true" /> Cancel invoice
              </Button>
              <Button asChild variant="outline">
                <Link to={`/invoices/${i._id}/edit`}>
                  <Pencil aria-hidden="true" /> Edit
                </Link>
              </Button>
            </>
          ) : null}
          {canDownload ? (
          <Button onClick={download} disabled={downloading}>
            <Download aria-hidden="true" /> {downloading ? "Downloading…" : "Download PDF"}
          </Button>
          ) : null}
        </div>
      }
    >
      {cancelled ? (
        <p role="status" className="rounded-lg border border-brand-maroon/30 bg-status-danger-bg px-4 py-3 text-sm text-brand-maroon">
          Cancelled {formatDateTime(i.cancelledAt)}{i.cancelReason ? `: ${i.cancelReason}` : ""}. It is left out of the totals; the tax report shows it as Cancelled with amounts of 0.
        </p>
      ) : null}
      <Card className="mx-auto w-full max-w-4xl">
        <CardContent className="space-y-6 p-6" data-testid="invoice">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-lg font-bold">{i.supplier.legalName}</p>
              {i.supplier.gstin ? <p className="text-xs text-muted-foreground">GSTIN {i.supplier.gstin}</p> : <p className="text-xs text-brand-orange">No GSTIN set — add it in Invoices → Settings.</p>}
              {i.supplier.address ? <p className="text-xs text-muted-foreground">{i.supplier.address}</p> : null}
              {i.supplier.state ? <p className="text-xs text-muted-foreground">{i.supplier.state}</p> : null}
            </div>
            <div className="text-right">
              <p className="text-xs text-muted-foreground">Tax invoice</p>
              <p className="font-mono text-base font-bold">{i.invoiceNumber}</p>
              <p className="text-xs text-muted-foreground">{formatDateTime(i.issuedAt)}</p>
              <div className="mt-1 flex justify-end gap-1">
                {cancelled ? <Badge variant="danger">Cancelled</Badge> : i.payment?.status === "unpaid" ? <Badge variant="warn">Unpaid</Badge> : <Badge variant="ok">Paid</Badge>}
                {i.edited ? <Badge variant="muted">Edited</Badge> : null}
              </div>
            </div>
          </div>

          <div className="grid gap-4 rounded-xl bg-secondary/40 p-4 text-sm sm:grid-cols-2">
            <div>
              <p className="text-xs font-semibold text-muted-foreground">Billed to · {BUYER_KIND_LABEL[b.kind]}</p>
              <p className="mt-1 font-semibold">{b.businessName ?? b.contactName ?? "—"}</p>
              {b.businessName && b.contactName ? <p>{b.contactName}</p> : null}
              <p className="text-muted-foreground">{[b.address, b.city, b.state, b.pincode].filter(Boolean).join(", ") || "—"}</p>
              <p className="text-muted-foreground">{[b.phone, b.email].filter(Boolean).join(" · ")}</p>
            </div>
            <dl className="grid grid-cols-2 gap-x-3 gap-y-1">
              <dt className="text-muted-foreground">Buyer type</dt>
              <dd>{b.type ?? "—"}</dd>
              <dt className="text-muted-foreground">Buyer GST No.</dt>
              <dd className="font-mono">{b.gstin ?? "Not registered"}</dd>
              <dt className="text-muted-foreground">Store code</dt>
              <dd className="font-mono">{b.storeCode ?? "—"}</dd>
              <dt className="text-muted-foreground">Tax</dt>
              <dd>{i.intraState ? "CGST + SGST" : "IGST"}</dd>
            </dl>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm" aria-label="Invoice items">
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th className="py-2 font-medium">Item</th>
                  <th className="py-2 font-medium">HSN/SAC</th>
                  <th className="py-2 text-right font-medium">Qty</th>
                  <th className="py-2 text-right font-medium">Rate</th>
                  <th className="py-2 text-right font-medium">Discount</th>
                  <th className="py-2 text-right font-medium">Taxable</th>
                  <th className="py-2 text-right font-medium">GST</th>
                  <th className="py-2 text-right font-medium">Amount</th>
                </tr>
              </thead>
              <tbody>
                {i.lines.map((l, idx) => (
                  <tr key={idx} className="border-b last:border-0 align-top">
                    <td className="py-2">
                      <div className="font-medium">{l.name}</div>
                      {l.description ? <div className="text-xs text-muted-foreground">{l.description}</div> : null}
                      {l.priceIncludesGst ? <div className="text-xs text-muted-foreground">Price includes GST</div> : null}
                    </td>
                    <td className="py-2 font-mono">{l.hsnSac || "—"}</td>
                    <td className="py-2 text-right tabular-nums">
                      {qty(l.quantity)} {l.unit}
                    </td>
                    <td className="py-2 text-right tabular-nums">{rupeesText(l.unitPricePaise)}</td>
                    <td className="py-2 text-right tabular-nums">{l.discountPaise ? rupeesText(l.discountPaise) : "—"}</td>
                    <td className="py-2 text-right tabular-nums">{rupeesText(l.taxablePaise)}</td>
                    <td className="py-2 text-right tabular-nums">
                      {l.gstPercent}%<div className="text-xs text-muted-foreground">{rupeesText(l.cgstPaise + l.sgstPaise + l.igstPaise)}</div>
                    </td>
                    <td className="py-2 text-right font-medium tabular-nums">{rupeesText(l.totalPaise)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <dl className="ml-auto grid w-full max-w-sm grid-cols-2 gap-y-1 text-sm" aria-label="Invoice totals">
            <dt className="text-muted-foreground">Taxable amount</dt>
            <dd className="text-right tabular-nums">{rupeesText(i.taxablePaise)}</dd>
            {i.discountPaise ? (
              <>
                <dt className="text-muted-foreground">Discount (included)</dt>
                <dd className="text-right tabular-nums">{rupeesText(i.discountPaise)}</dd>
              </>
            ) : null}
            {i.intraState ? (
              <>
                <dt className="text-muted-foreground">CGST</dt>
                <dd className="text-right tabular-nums">{rupeesText(i.cgstPaise)}</dd>
                <dt className="text-muted-foreground">SGST</dt>
                <dd className="text-right tabular-nums">{rupeesText(i.sgstPaise)}</dd>
              </>
            ) : (
              <>
                <dt className="text-muted-foreground">IGST</dt>
                <dd className="text-right tabular-nums">{rupeesText(i.igstPaise)}</dd>
              </>
            )}
            <dt className="border-t-2 border-foreground pt-2 text-base font-bold">Net payable</dt>
            <dd className="border-t-2 border-foreground pt-2 text-right text-base font-bold tabular-nums" data-testid="invoice-total">
              {rupeesText(i.totalPaise)}
            </dd>
          </dl>

          <div className="grid gap-2 rounded-xl border p-4 text-sm sm:grid-cols-3">
            <Fact label="Payment">{i.payment?.status === "unpaid" ? "Not paid yet" : "Paid"}</Fact>
            <Fact label="Paid by">{i.payment?.method ?? "—"}</Fact>
            <Fact label="Reference">
              <span className="font-mono">{i.payment?.reference ?? "—"}</span>
            </Fact>
            {i.notes ? <Fact label="Notes">{i.notes}</Fact> : null}
          </div>
        </CardContent>
      </Card>

      {i.edits?.length ? (
        <Card className="mx-auto w-full max-w-4xl">
          <CardContent className="p-6">
            <h2 className="text-base font-semibold">History</h2>
            <ul className="mt-2 space-y-1 text-sm">
              {i.edits.map((e, idx) => (
                <li key={idx}>
                  <span className="text-muted-foreground">{formatDateTime(e.at)}</span> · {e.fields.includes("status") ? "" : `Changed ${e.fields.map((f) => FIELD_LABEL[f] ?? f).join(", ")}`}
                  {e.note ? `${e.fields.includes("status") ? "" : " — "}${e.note}` : ""}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : null}
      {confirm.dialog}
    </AdminLayout>
  );
}

function Fact({ label, children }) {
  return (
    <div>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-0.5 font-medium">{children}</div>
    </div>
  );
}
