import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FileSpreadsheet, Plus, Search, Settings2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import PaginationBar from "@/components/admin/PaginationBar";
import { useToast } from "@/components/admin/Toaster";
import { invoicesApi } from "@/api/invoices.api";
import { useDebouncedValue } from "@/hooks/admin/useDebouncedValue";
import { usePagination } from "@/hooks/admin/usePagination";
import { useInvoiceMeta, useInvoices } from "@/hooks/admin/useInvoices";
import { useAdminAuth, useCanDownload } from "@/context/AdminAuthContext";
import { isSuperAdmin } from "@/lib/adminAccess";
import { saveBlob } from "@/lib/download";
import { formatDateTime } from "@/lib/format";
import { invoiceQuery, rupeesText } from "@/lib/invoices";
import AdminLayout from "../AdminLayout";

const EMPTY = { from: "", to: "", item: "", source: "", buyerType: "", status: "" };
const fieldClass = "mt-1 block h-9 w-full rounded-lg border border-input bg-white px-2 text-sm text-foreground";

/**
 * Every tax invoice Yulo issued — automatic ones (seller plans and SMS credits, the careers forms)
 * and the ones written here — newest first. The totals cover everything the filters select (all
 * pages), cancelled invoices left out. The Excel tax report lists the same invoices with a Status
 * column (Paid / Unpaid / Cancelled); a cancelled invoice's amounts are 0.
 */
export default function InvoicesList() {
  const canDownload = useCanDownload();
  const navigate = useNavigate();
  const toast = useToast();
  const meta = useInvoiceMeta();
  const { user } = useAdminAuth();
  const [filters, setFilters] = useState(EMPTY);
  const [search, setSearch] = useState("");
  const [rangeError, setRangeError] = useState("");
  const [exporting, setExporting] = useState(false);
  const q = invoiceQuery(filters, useDebouncedValue(search.trim(), 300));
  const { page, limit, setPage, setLimit } = usePagination(20);
  const list = useInvoices({ ...q, page, limit });
  const s = list.data?.summary;

  const set = (k) => (e) => {
    const next = { ...filters, [k]: e.target.value };
    if (next.from && next.to && next.from > next.to) {
      setRangeError("The start date is after the end date.");
      return;
    }
    setRangeError("");
    setFilters(next);
    setPage(1);
  };

  async function downloadReport() {
    setExporting(true);
    try {
      const label = [filters.from, filters.to].filter(Boolean).join("-to-") || new Date().toISOString().slice(0, 10);
      saveBlob(await invoicesApi.taxReport(q), `tax-report-${label}.xlsx`);
    } catch (err) {
      toast.error(err, "Could not download the tax report.");
    } finally {
      setExporting(false);
    }
  }

  const items = meta.data?.settings.items ?? [];
  const select = (key, label, options) => (
    <label className="text-xs text-muted-foreground">
      {label}
      <select aria-label={label} value={filters[key]} onChange={set(key)} className={fieldClass}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
  const date = (key, label) => (
    <label className="text-xs text-muted-foreground">
      {label}
      <input type="date" aria-label={label} value={filters[key]} onChange={set(key)} className={fieldClass} />
    </label>
  );

  return (
    <AdminLayout
      title="Invoices"
      subtitle="Tax invoices for everything Yulo sells. Paid plans, SMS credits and form fees get one automatically."
      action={
        <div className="flex flex-wrap gap-2">
          {isSuperAdmin(user) ? (
            <Button asChild variant="outline">
              <Link to="/invoices/settings">
                <Settings2 aria-hidden="true" /> Settings
              </Link>
            </Button>
          ) : null}
          {canDownload ? (
          <Button variant="outline" onClick={downloadReport} disabled={exporting}>
            <FileSpreadsheet aria-hidden="true" /> {exporting ? "Downloading…" : "Tax report (Excel)"}
          </Button>
          ) : null}
          <Button asChild>
            <Link to="/invoices/new">
              <Plus aria-hidden="true" /> New invoice
            </Link>
          </Button>
        </div>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Invoices" value={s ? s.count.toLocaleString("en-IN") : "—"} />
        <Stat label="Taxable amount" value={s ? rupeesText(s.taxablePaise) : "—"} />
        <Stat label="GST (CGST + SGST + IGST)" value={s ? rupeesText(s.cgstPaise + s.sgstPaise + s.igstPaise) : "—"} />
        <Stat label="Net payable" value={s ? rupeesText(s.totalPaise) : "—"} />
      </div>

      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {date("from", "From")}
        {date("to", "To")}
        {select("item", "Item", [{ value: "", label: "All items" }, ...items.map((i) => ({ value: i.key, label: i.name }))])}
        {select("source", "Created", [{ value: "", label: "Any" }, ...(meta.data?.sources ?? []).map((x) => ({ value: x.key, label: x.label }))])}
        {select("buyerType", "Buyer type", [{ value: "", label: "Any" }, ...(meta.data?.buyerTypes ?? []).map((t) => ({ value: t, label: t }))])}
        {select("status", "Status", [
          { value: "", label: "Any" },
          { value: "issued", label: "Issued" },
          { value: "cancelled", label: "Cancelled" },
        ])}
      </div>
      {rangeError ? (
        <p role="alert" className="text-sm text-brand-maroon">
          {rangeError}
        </p>
      ) : null}

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Search invoice no., business, name, phone, GSTIN…"
          aria-label="Search invoices"
          className="pl-9"
        />
      </div>

      {list.error ? <p className="text-sm text-brand-maroon">{list.error.message}</p> : null}

      <Card>
        <CardContent className="overflow-x-auto p-0">
          <Table>
            <TableHeader>
              <TableRow className="border-brand-cream/60">
                <TableHead className="pl-6">Invoice</TableHead>
                <TableHead>Date &amp; time</TableHead>
                <TableHead>Billed to</TableHead>
                <TableHead>Items</TableHead>
                <TableHead className="text-right">Taxable</TableHead>
                <TableHead className="text-right">GST</TableHead>
                <TableHead className="text-right">Net payable</TableHead>
                <TableHead className="pr-6">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(list.data?.invoices ?? []).map((i) => (
                <TableRow key={i._id} className="cursor-pointer" onClick={() => navigate(`/invoices/${i._id}`)}>
                  <TableCell className="whitespace-nowrap pl-6">
                    <Link to={`/invoices/${i._id}`} className="font-mono font-semibold hover:underline" onClick={(e) => e.stopPropagation()}>
                      {i.invoiceNumber}
                    </Link>
                    <div className="text-xs text-muted-foreground">{i.source.label}</div>
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-muted-foreground">{formatDateTime(i.issuedAt)}</TableCell>
                  <TableCell>
                    <div className="font-medium">{i.buyer.businessName ?? i.buyer.contactName ?? "—"}</div>
                    <div className="text-xs text-muted-foreground">{[i.buyer.type, i.buyer.city].filter(Boolean).join(" · ")}</div>
                  </TableCell>
                  <TableCell className="max-w-[240px] truncate text-muted-foreground">{i.lines.map((l) => l.name).join(", ")}</TableCell>
                  <TableCell className="text-right tabular-nums">{rupeesText(i.taxablePaise)}</TableCell>
                  <TableCell className="text-right tabular-nums">{rupeesText(i.gstPaise)}</TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">{rupeesText(i.totalPaise)}</TableCell>
                  <TableCell className="pr-6">
                    <div className="flex flex-wrap gap-1">
                      {i.status === "cancelled" ? <Badge variant="danger">Cancelled</Badge> : i.payment?.status === "unpaid" ? <Badge variant="warn">Unpaid</Badge> : <Badge variant="ok">Paid</Badge>}
                      {i.edited ? <Badge variant="muted">Edited</Badge> : null}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {!list.isLoading && list.data?.invoices?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="py-10 text-center text-muted-foreground">
                    No invoices match these filters.
                  </TableCell>
                </TableRow>
              ) : null}
              {list.isLoading ? (
                <TableRow>
                  <TableCell colSpan={8} className="py-10 text-center text-muted-foreground">
                    Loading…
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <PaginationBar
        page={list.data?.page ?? page}
        pages={list.data?.pages}
        total={list.data?.total}
        onPageChange={setPage}
        itemLabel="invoices"
        pageSize={limit}
        onPageSizeChange={setLimit}
      />
    </AdminLayout>
  );
}

function Stat({ label, value }) {
  return (
    <Card>
      <CardContent className="p-4">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="mt-1 text-xl font-bold tabular-nums">{value}</p>
      </CardContent>
    </Card>
  );
}
