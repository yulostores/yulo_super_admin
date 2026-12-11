// Transactions (/transactions). Three views over the same dates:
//   Summary      — Inward / Outward / Net / Cash in hand (TransactionsSummary.jsx)
//   All payments — GET /api/admin/transactions (below)
//   Entries      — the super admin's expenses, GST payments and other money entries
//
// All payments: one ledger of every payment that came in (orders, dine-in bills, seller plans, SMS credits,
// job application fees, unmatched payments) and every payment that went out (refunds, restaurant
// payouts, rider payouts), newest first. Filter by date (India time), direction, type and a search
// over names and references; totals cover the whole filter, not just the page. "Download Excel"
// exports every matching row.

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Download, Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import PaginationBar from "@/components/admin/PaginationBar";
import { useToast } from "@/components/admin/Toaster";
import { Amount, KIND_OPTIONS, KindIcon, methodText, paiseToRupees } from "@/components/admin/transactions";
import { usePagination } from "@/hooks/admin/usePagination";
import { useDebouncedValue } from "@/hooks/admin/useDebouncedValue";
import { useTransactions } from "@/hooks/admin/useTransactions";
import { adminApi } from "@/api/admin.api";
import { saveBlob } from "@/lib/download";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import AdminLayout from "../AdminLayout";
import TransactionsSummary from "./TransactionsSummary";
import FinanceEntries from "./FinanceEntries";
import { useCanDownload } from "@/context/AdminAuthContext";

const selectClass = "h-9 rounded-lg border border-input bg-white px-2 text-sm text-foreground";
const DAY_MS = 86_400_000;

const istDay = (d) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
const shift = (ymd, days) => istDay(new Date(new Date(`${ymd}T12:00:00+05:30`).getTime() + days * DAY_MS));

function presets(today) {
  return [
    { label: "Today", from: today, to: today },
    { label: "Last 7 days", from: shift(today, -6), to: today },
    { label: "This month", from: `${today.slice(0, 8)}01`, to: today },
    { label: "All time", from: "", to: "" },
  ];
}

const VIEWS = [
  { value: "summary", label: "Summary" },
  { value: "payments", label: "All payments" },
  { value: "entries", label: "Entries" },
];

const DIRECTIONS = [
  { value: "", label: "In & out" },
  { value: "in", label: "Money in" },
  { value: "out", label: "Money out" },
];

function Total({ label, value, tone, sub }) {
  return (
    <Card>
      <CardContent className="p-4">
        <p className="text-xs font-semibold text-muted-foreground">{label}</p>
        <p className={cn("mt-1 text-xl font-bold tabular-nums", tone)}>{value}</p>
        {sub ? <p className="mt-0.5 text-[11px] text-muted-foreground">{sub}</p> : null}
      </CardContent>
    </Card>
  );
}

export default function Transactions() {
  const canDownload = useCanDownload();
  const navigate = useNavigate();
  const toast = useToast();
  const today = istDay(new Date());
  const [from, setFrom] = useState(`${today.slice(0, 8)}01`);
  const [to, setTo] = useState(today);
  const [direction, setDirection] = useState("");
  const [kind, setKind] = useState("");
  const [search, setSearch] = useState("");
  const [exporting, setExporting] = useState(false);
  const [view, setView] = useState("summary");
  const q = useDebouncedValue(search.trim());
  const { page, limit, setPage, setLimit } = usePagination(25);

  const badRange = from && to && to < from;
  const filters = { from, to, direction, kind, q };
  const { data, isLoading, isFetching, isError, error } = useTransactions({ ...filters, page, limit }, { enabled: view === "payments" && !badRange });
  const totals = data?.totals;
  const rows = data?.transactions ?? [];

  const update = (setter) => (value) => {
    setter(value);
    setPage(1);
  };
  const pick = (p) => {
    setFrom(p.from);
    setTo(p.to);
    setPage(1);
  };
  const active = presets(today).find((p) => p.from === from && p.to === to);

  const download = async () => {
    setExporting(true);
    try {
      const { blob, filename } = await adminApi.exportTransactions(
        Object.fromEntries(Object.entries(filters).filter(([, v]) => v)),
      );
      saveBlob(blob, filename ?? "transactions.xlsx");
      toast.success("Transactions downloaded.");
    } catch (err) {
      toast.error(err, "Could not download the transactions.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <AdminLayout
      title="Transactions"
      subtitle="Inward, outward and cash in hand — and every payment in and out, with the money entries typed in by the super admin."
    >
      <div role="tablist" aria-label="Transactions view" className="flex w-fit gap-1 rounded-xl border border-brand-cream bg-white p-1">
        {VIEWS.map((v) => (
          <button
            key={v.value}
            type="button"
            role="tab"
            aria-selected={view === v.value}
            onClick={() => setView(v.value)}
            className={cn(
              "rounded-lg px-4 py-1.5 text-sm font-semibold transition",
              view === v.value ? "bg-brand-orange text-white" : "text-brand-ink2 hover:bg-brand-hover",
            )}
          >
            {v.label}
          </button>
        ))}
      </div>

      {view === "payments" ? (
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Total
          label="Money in (through Yulo)"
          value={paiseToRupees(totals?.inPaise)}
          tone="text-brand-green"
          sub={`${totals?.inCount ?? 0} payments`}
        />
        <Total
          label="Money out"
          value={paiseToRupees(totals?.outPaise)}
          tone="text-brand-maroon"
          sub={`${totals?.outCount ?? 0} refunds & payouts`}
        />
        <Total
          label="Net"
          value={paiseToRupees(totals?.netPaise)}
          tone={(totals?.netPaise ?? 0) < 0 ? "text-brand-maroon" : "text-brand-ink"}
          sub="Money in − money out"
        />
        <Total
          label="At counter / cash to rider"
          value={paiseToRupees(totals?.collectedDirectPaise)}
          tone="text-brand-ink2"
          sub="Collected by restaurants & riders, not Yulo"
        />
      </section>
      ) : null}

      <Card>
        <CardContent className="space-y-3 p-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {presets(today).map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => pick(p)}
                className={cn(
                  "rounded-full border px-3.5 py-1.5 text-sm font-medium transition",
                  active?.label === p.label
                    ? "border-brand-orange bg-brand-orange/10 text-brand-orange"
                    : "border-brand-cream bg-white text-brand-ink2 hover:bg-brand-hover",
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <label className="space-y-1 text-xs font-semibold text-muted-foreground">
              From
              <Input type="date" value={from} max={today} onChange={(e) => update(setFrom)(e.target.value)} className="w-40" />
            </label>
            <label className="space-y-1 text-xs font-semibold text-muted-foreground">
              To
              <Input type="date" value={to} min={from || undefined} max={today} onChange={(e) => update(setTo)(e.target.value)} className="w-40" />
            </label>
            {view === "payments" ? (
            <>
            <select aria-label="Direction" value={direction} onChange={(e) => update(setDirection)(e.target.value)} className={selectClass}>
              {DIRECTIONS.map((d) => (
                <option key={d.value || "all"} value={d.value}>
                  {d.label}
                </option>
              ))}
            </select>
            <select aria-label="Type" value={kind} onChange={(e) => update(setKind)(e.target.value)} className={selectClass}>
              <option value="">All types</option>
              {KIND_OPTIONS.map((k) => (
                <option key={k.value} value={k.value}>
                  {k.label}
                </option>
              ))}
            </select>
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => update(setSearch)(e.target.value)}
                placeholder="Name, bill no., payment or bank reference"
                className="pl-9"
              />
            </div>
            {canDownload ? (
            <Button type="button" variant="outline" onClick={download} disabled={exporting || badRange}>
              <Download className="mr-1.5 h-4 w-4" />
              {exporting ? "Preparing…" : "Download Excel"}
            </Button>
            ) : null}
            </>
            ) : null}
          </div>
          {badRange ? <p className="text-sm text-brand-maroon">The "To" date must be on or after the "From" date.</p> : null}
          {isError && !badRange ? <p className="text-sm text-brand-maroon">Failed to load: {error.message}</p> : null}
        </CardContent>
      </Card>

      {view === "summary" && !badRange ? <TransactionsSummary from={from} to={to} /> : null}
      {view === "entries" && !badRange ? <FinanceEntries from={from} to={to} /> : null}

      {view === "payments" ? (
      <>
      <Card className={cn(isFetching && !isLoading && "opacity-70 transition-opacity")}>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-4">Transaction</TableHead>
                  <TableHead>Date & time</TableHead>
                  <TableHead>Reference</TableHead>
                  <TableHead>Method</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="pr-4 text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((t) => (
                  <TableRow
                    key={t.id}
                    className={cn(t.link && "cursor-pointer")}
                    onClick={() => t.link && navigate(t.link)}
                  >
                    <TableCell className="pl-4">
                      <span className="flex items-center gap-3">
                        <KindIcon kind={t.kind} direction={t.direction} />
                        <span className="min-w-0">
                          <span className="block font-medium text-brand-ink">{t.kindLabel}</span>
                          <span className="block max-w-[220px] truncate text-xs text-muted-foreground">{t.party?.name ?? "—"}</span>
                        </span>
                      </span>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">{formatDateTime(t.at)}</TableCell>
                    <TableCell>
                      <span className="block text-sm">{t.reference ?? "—"}</span>
                      {t.gatewayId ? <span className="block max-w-[200px] truncate text-xs text-muted-foreground">{t.gatewayId}</span> : null}
                    </TableCell>
                    <TableCell className="text-sm text-brand-ink2">{methodText(t)}</TableCell>
                    <TableCell>
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-xs font-semibold",
                          t.status === "processing" ? "bg-brand-amber/15 text-brand-orange" : "bg-brand-green/10 text-brand-green",
                        )}
                      >
                        {t.status === "processing" ? "Processing" : "Completed"}
                      </span>
                    </TableCell>
                    <TableCell className="pr-4 text-right">
                      <Amount t={t} />
                    </TableCell>
                  </TableRow>
                ))}
                {!rows.length ? (
                  <TableRow>
                    <TableCell colSpan={6} className="py-10 text-center text-muted-foreground">
                      {isLoading ? "Loading transactions…" : "No transactions match these filters."}
                    </TableCell>
                  </TableRow>
                ) : null}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
      <PaginationBar
        page={data?.page ?? page}
        pages={data?.pages}
        total={totals?.count}
        onPageChange={setPage}
        itemLabel="transactions"
        pageSize={limit}
        onPageSizeChange={setLimit}
        pageSizeOptions={[25, 50, 100]}
      />
      </>
      ) : null}
    </AdminLayout>
  );
}
