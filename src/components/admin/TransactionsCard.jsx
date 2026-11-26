// Dashboard "Transactions" card — money in and out today and this month (India time), and the
// latest payments from every source. "View all transactions" opens the full ledger.

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";

import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { useTransactionsSummary } from "@/hooks/admin/useTransactions";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Amount, KindIcon, paiseToRupees } from "./transactions";

const PERIODS = [
  { value: "today", label: "Today" },
  { value: "month", label: "This month" },
];

function Figure({ label, value, tone, sub }) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={cn("mt-0.5 truncate text-lg font-bold tabular-nums", tone)}>{value}</p>
      {sub ? <p className="text-[11px] text-muted-foreground">{sub}</p> : null}
    </div>
  );
}

export default function TransactionsCard() {
  const navigate = useNavigate();
  const [period, setPeriod] = useState("today");
  const { data, isLoading, isError, error } = useTransactionsSummary();
  const totals = data?.[period];

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0 pb-3">
        <div>
          <h2 className="text-base font-bold">Transactions</h2>
          <p className="text-xs text-muted-foreground">Every payment in and out — orders, bills, sellers, job fees, refunds and payouts</p>
        </div>
        <div className="flex gap-1 rounded-lg border border-brand-cream/70 p-1">
          {PERIODS.map((p) => (
            <button
              key={p.value}
              type="button"
              onClick={() => setPeriod(p.value)}
              className={cn(
                "rounded-md px-3 py-1 text-xs font-semibold transition",
                period === p.value ? "bg-brand-orange text-white" : "text-brand-ink2 hover:bg-brand-hover",
              )}
            >
              {p.label}
            </button>
          ))}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {isError ? <p className="text-sm text-brand-maroon">Failed to load transactions: {error.message}</p> : null}

        <div className="grid grid-cols-2 gap-4 rounded-xl bg-brand-surface p-3 sm:grid-cols-4">
          <Figure
            label="Money in"
            value={paiseToRupees(totals?.inPaise)}
            tone="text-brand-green"
            sub={`${totals?.inCount ?? 0} payments`}
          />
          <Figure
            label="Money out"
            value={paiseToRupees(totals?.outPaise)}
            tone="text-brand-maroon"
            sub={`${totals?.outCount ?? 0} refunds & payouts`}
          />
          <Figure label="Net" value={paiseToRupees(totals?.netPaise)} tone={(totals?.netPaise ?? 0) < 0 ? "text-brand-maroon" : "text-brand-ink"} />
          <Figure
            label="At counter / cash to rider"
            value={paiseToRupees(totals?.collectedDirectPaise)}
            tone="text-brand-ink2"
            sub="Not through Yulo"
          />
        </div>

        <div>
          <p className="mb-1 text-xs font-semibold text-muted-foreground">Latest</p>
          {isLoading ? <p className="py-6 text-center text-sm text-muted-foreground">Loading transactions…</p> : null}
          {!isLoading && !data?.latest?.length ? (
            <p className="py-6 text-center text-sm text-muted-foreground">No transactions yet.</p>
          ) : null}
          <ul className="divide-y divide-brand-line">
            {(data?.latest ?? []).map((t) => (
              <li key={t.id}>
                <button
                  type="button"
                  onClick={() => (t.link ? navigate(t.link) : navigate("/transactions"))}
                  className="flex w-full items-center gap-3 py-2.5 text-left transition hover:bg-brand-hover/50"
                >
                  <KindIcon kind={t.kind} direction={t.direction} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-brand-ink">
                      {t.kindLabel}
                      {t.party?.name ? <span className="text-brand-ink2"> · {t.party.name}</span> : null}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {formatDateTime(t.at)}
                      {t.reference ? ` · ${t.reference}` : ""}
                      {t.status === "processing" ? " · Processing" : ""}
                    </span>
                  </span>
                  <Amount t={t} className="text-sm" />
                </button>
              </li>
            ))}
          </ul>
        </div>

        <button
          type="button"
          onClick={() => navigate("/transactions")}
          className="flex w-full items-center justify-center gap-1 rounded-lg border bg-white py-2 text-xs font-semibold text-brand-orange transition"
        >
          View all transactions <ArrowRight className="h-3 w-3" />
        </button>
      </CardContent>
    </Card>
  );
}
