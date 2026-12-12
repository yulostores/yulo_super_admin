// Transactions → Summary: Inward, Outward, Net and Cash in hand for the chosen dates
// (GET /api/admin/transactions/overview). Line by line as the client asked (answers of
// 11 Dec 2026): every line shows its total including GST, with a light note under it
// ("₹100 + 18% GST ₹18") and, where useful, the parts it is made of.

import { useState } from "react";
import { ChevronDown, RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/components/admin/Toaster";
import { paiseToRupees } from "@/components/admin/transactions";
import { useSyncRazorpaySettlements, useTransactionsOverview } from "@/hooks/admin/useTransactions";
import { useIsSuperAdmin } from "@/context/AdminAuthContext";
import { formatDate, formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

function gstNote(l) {
  if (!l.gstPaise || l.key === "gst_collected" || l.key === "gst") return null;
  const rate = l.gstPercent ? `${l.gstPercent}% ` : "";
  return `${paiseToRupees(l.basePaise)} + ${rate}GST ${paiseToRupees(l.gstPaise)}`;
}

// "30 payments", "3 stands", "2 entries" — what the count on a line is counting.
const UNITS = {
  qr_stand: ["stand", "stands"],
  restaurant_penalty: ["penalty", "penalties"],
  product_cost: ["entry", "entries"],
  expenses: ["entry", "entries"],
  gst: ["challan", "challans"],
  rider_payment: ["delivery", "deliveries"],
  yps: ["order", "orders"],
  refund_fees: ["refund", "refunds"],
  refunds: ["refund", "refunds"],
  restaurant_payouts: ["payout", "payouts"],
};
const countText = (l) => {
  const [one, many] = UNITS[l.key] ?? ["payment", "payments"];
  return `${l.count} ${l.count === 1 ? one : many}`;
};

function Line({ l }) {
  const [open, setOpen] = useState(false);
  const parts = (l.parts ?? []).filter((p) => p.totalPaise !== 0 || l.key === "gst" || l.key === "rider_payment");
  const note = [gstNote(l), l.count ? countText(l) : null].filter(Boolean).join(" · ");
  return (
    <li className={cn("py-2.5", !l.counted && "rounded-lg bg-brand-cream/30 px-2")}>
      <button
        type="button"
        className="flex w-full items-start justify-between gap-3 text-left disabled:cursor-default"
        onClick={() => setOpen((o) => !o)}
        disabled={!parts.length}
        aria-expanded={parts.length ? open : undefined}
      >
        <span className="min-w-0">
          <span className={cn("flex items-center gap-1 text-sm font-medium", l.live ? "text-brand-ink" : "text-muted-foreground")}>
            {l.label}
            {parts.length ? <ChevronDown className={cn("h-3.5 w-3.5 text-muted-foreground transition", open && "rotate-180")} /> : null}
          </span>
          {note ? <span className="block text-[11px] text-muted-foreground">{note}</span> : null}
          {l.note ? <span className="block text-[11px] text-muted-foreground">{l.note}</span> : null}
        </span>
        <span className={cn("shrink-0 text-sm font-semibold tabular-nums", !l.live && "text-muted-foreground", l.totalPaise < 0 && "text-brand-maroon")}>
          {l.live ? paiseToRupees(l.totalPaise) : "Not set up"}
        </span>
      </button>
      {open && parts.length ? (
        <ul className="mt-1.5 space-y-1 border-l-2 border-brand-cream pl-3">
          {parts.map((p) => (
            <li key={p.label} className="flex justify-between gap-3 text-xs text-brand-ink2">
              <span>
                {p.label}
                {p.count ? <span className="text-muted-foreground"> · {p.count}</span> : null}
              </span>
              <span className={cn("tabular-nums", p.totalPaise < 0 && "text-brand-maroon")}>{paiseToRupees(p.totalPaise)}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </li>
  );
}

function Section({ title, tone, totalPaise, totalLabel, lines, footer, action }) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-bold text-brand-ink">{title}</h2>
          {action}
        </div>
        <ul className="mt-2 divide-y divide-brand-cream/60">
          {lines.map((l) => (
            <Line key={l.key} l={l} />
          ))}
        </ul>
        {totalLabel ? (
          <div className="mt-2 flex items-center justify-between border-t-2 border-brand-cream pt-3">
            <span className="text-sm font-bold">{totalLabel}</span>
            <span className={cn("text-lg font-bold tabular-nums", tone)}>{paiseToRupees(totalPaise)}</span>
          </div>
        ) : null}
        {footer}
      </CardContent>
    </Card>
  );
}

export default function TransactionsSummary({ from, to }) {
  const toast = useToast();
  const isSuperAdmin = useIsSuperAdmin();
  const { data, isLoading, isError, error, isFetching } = useTransactionsOverview({ from, to });
  const sync = useSyncRazorpaySettlements();

  if (isLoading) return <p className="py-10 text-center text-muted-foreground">Loading the summary…</p>;
  if (isError) return <p className="text-sm text-brand-maroon">Failed to load: {error.message}</p>;
  if (!data) return null;

  const doSync = async () => {
    try {
      const r = await sync.mutateAsync();
      toast.success(`Synced ${r.payments} payment${r.payments === 1 ? "" : "s"} and ${r.settlements} settlement${r.settlements === 1 ? "" : "s"} from Razorpay since ${formatDate(r.since)}.`);
    } catch (err) {
      toast.error(err, "Could not sync from Razorpay.");
    }
  };

  const cash = data.cashInHand;
  return (
    <div className={cn("space-y-4", isFetching && "opacity-70 transition-opacity")}>
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[
          ["Inward", data.inward.totalPaise, "text-brand-green"],
          ["Outward", data.outward.totalPaise, "text-brand-maroon"],
          ["Net (profit)", data.netPaise, data.netPaise < 0 ? "text-brand-maroon" : "text-brand-ink"],
        ].map(([label, v, tone]) => (
          <Card key={label}>
            <CardContent className="p-4">
              <p className="text-xs font-semibold text-muted-foreground">{label}</p>
              <p className={cn("mt-1 text-xl font-bold tabular-nums", tone)}>{paiseToRupees(v)}</p>
              {label.startsWith("Net") ? <p className="mt-0.5 text-[11px] text-muted-foreground">Inward − Outward for these dates</p> : null}
            </CardContent>
          </Card>
        ))}
      </section>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Section title="Inward" tone="text-brand-green" totalLabel="Total inward" totalPaise={data.inward.totalPaise} lines={data.inward.lines} />
        <div className="space-y-4">
          <Section title="Outward" tone="text-brand-maroon" totalLabel="Total outward" totalPaise={data.outward.totalPaise} lines={data.outward.lines} />
          <Section
            title="Cash in hand"
            lines={cash.lines}
            action={
              isSuperAdmin ? (
                <Button type="button" size="sm" variant="outline" onClick={doSync} disabled={sync.isPending}>
                  <RefreshCw className={cn("mr-1.5 h-3.5 w-3.5", sync.isPending && "animate-spin")} />
                  {sync.isPending ? "Syncing…" : "Sync from Razorpay"}
                </Button>
              ) : null
            }
            footer={
              <p className="mt-3 text-[11px] text-muted-foreground">
                Balances up to the "To" date, counted from{" "}
                {cash.opening ? `the opening balance of ${paiseToRupees(cash.opening.amountPaise)} on ${formatDate(cash.opening.date)}` : `₹0 on ${formatDate(cash.countedFrom)}`}.
                {cash.settlementsSyncedAt ? ` Razorpay settlements last synced ${formatDateTime(cash.settlementsSyncedAt)}.` : ""}
              </p>
            }
          />
        </div>
      </div>
    </div>
  );
}
