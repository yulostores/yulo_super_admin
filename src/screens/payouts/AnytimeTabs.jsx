// Restaurant Payouts — paying restaurants any day, in full or in part (replaces the weekly batch).
//
//   Balances & pay   what every restaurant is owed now (and how much of it is still clearing),
//                    with "Pay" → the full balance or any part of it
//   Daily report     day by day for one day or a range: earned, deducted, paid, balance owed
//   Payments made    every payment recorded, with its UTR
//
// Server: /api/admin/finance/restaurant-payouts/* (services/restaurantPayouts.service.js).
// Amounts are paise from the server; the only sum done here is the amount typed into the form.

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Download, Search, Store, Wallet, Clock, BadgeCheck } from "lucide-react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { Badge, Button, Card, CardContent, Input, Label, Table, TableBody, TableCell, TableHead, TableHeader, TableRow, Textarea } from "./ui";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui";
import { InfoBox, KpiCard, PayoutModal, SummaryBox, WarnBox, saveBlob } from "./parts";
import PaginationBar from "@/components/admin/PaginationBar";
import { useToast } from "@/components/admin/Toaster";
import { useDebouncedValue } from "@/hooks/admin/useDebouncedValue";
import { adminApi } from "@/api/admin.api";
import { dayMonthYear, rupees, todayIso } from "@/lib/payouts";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useCanDownload } from "@/context/AdminAuthContext";

const MODES = [
  { value: "neft", label: "NEFT" },
  { value: "imps", label: "IMPS" },
  { value: "rtgs", label: "RTGS" },
  { value: "upi", label: "UPI" },
  { value: "cash", label: "Cash" },
  { value: "cheque", label: "Cheque" },
  { value: "other", label: "Other" },
];
const BANK_MODES = ["neft", "imps", "rtgs"];
const DAY_MS = 86_400_000;

const keys = {
  all: ["admin", "restaurant-payouts"],
  balances: (p) => ["admin", "restaurant-payouts", "balances", p],
  balance: (id) => ["admin", "restaurant-payouts", "balance", id],
  payments: (p) => ["admin", "restaurant-payouts", "payments", p],
  daily: (p) => ["admin", "restaurant-payouts", "daily", p],
};
const clean = (p) => Object.fromEntries(Object.entries(p).filter(([, v]) => v !== "" && v != null));

const shift = (iso, days) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(new Date(`${iso}T12:00:00+05:30`).getTime() + days * DAY_MS));
const istLabel = (iso) => dayMonthYear(`${iso}T12:00:00+05:30`);

function accountLine(a) {
  if (!a?.accountNumberLast4) return "No bank account on file";
  return `${a.bankName ?? "Bank"} ••${a.accountNumberLast4}`;
}
function AccountBadge({ account }) {
  if (account?.status === "verified") return <Badge variant="ok">Verified</Badge>;
  if (!account?.accountNumberLast4) return <Badge variant="muted">No account</Badge>;
  return <Badge variant="warn">Not verified</Badge>;
}

// ── Pay dialog ───────────────────────────────────────────────────────────────────────────────

export function PayRestaurantModal({ restaurantId, onClose }) {
  const toast = useToast();
  const qc = useQueryClient();
  const { data, isLoading, error } = useQuery({
    queryKey: keys.balance(restaurantId),
    queryFn: () => adminApi.getRestaurantBalance(restaurantId).then((r) => r.data.data),
    enabled: !!restaurantId,
    staleTime: 0,
  });
  const [kind, setKind] = useState("full");
  const [amount, setAmount] = useState("");
  const [mode, setMode] = useState("neft");
  const [reference, setReference] = useState("");
  const [paidOn, setPaidOn] = useState(todayIso());
  const [note, setNote] = useState("");
  const [tried, setTried] = useState(false);

  const pay = useMutation({
    mutationFn: (body) => adminApi.payRestaurant(restaurantId, body).then((r) => r.data.data),
    onSettled: () => qc.invalidateQueries({ queryKey: keys.all }),
  });

  const balance = data?.balancePaise ?? 0;
  const amountPaise = kind === "full" ? balance : Math.round(Number(amount) * 100);
  const bankNeedsVerified = BANK_MODES.includes(mode) && data?.account?.status !== "verified";
  const errors = {
    amount:
      kind === "part" && (!amount || !Number.isFinite(amountPaise) || amountPaise < 100)
        ? "Enter at least ₹1"
        : kind === "part" && amountPaise > balance
          ? `At most ${rupees(balance)}`
          : null,
    reference: reference.trim().length < 3 ? "Enter the UTR / payment reference" : null,
    paidOn: !paidOn || paidOn > todayIso() ? "Pick today or an earlier day" : null,
  };
  const invalid = Object.values(errors).some(Boolean) || bankNeedsVerified || balance < 100;
  const clearingPaid = Math.max(0, amountPaise - (data?.clearedPaise ?? 0));

  async function confirm() {
    try {
      const res = await pay.mutateAsync({
        ...(kind === "full" ? { full: true } : { amountPaise }),
        mode,
        reference: reference.trim(),
        paidOn,
        note: note.trim() || undefined,
        expectedBalancePaise: balance,
      });
      toast.success(`${rupees(res.payment.amountPaise)} paid to ${data.name} · ${res.payment.paymentNumber}`);
      onClose();
    } catch (err) {
      toast.error(err, "Couldn't record the payment.");
    }
  }

  return (
    <PayoutModal
      open
      title="Pay restaurant"
      subtitle={data?.name}
      confirmLabel={kind === "full" ? `Pay ${rupees(balance)}` : `Pay ${Number.isFinite(amountPaise) && amountPaise > 0 ? rupees(amountPaise) : ""}`}
      confirmDisabled={isLoading || !!error || invalid}
      loading={pay.isPending}
      validate={() => {
        setTried(true);
        return !invalid;
      }}
      review={{
        title: `Record ${rupees(amountPaise)} paid to ${data?.name ?? "this restaurant"}?`,
        description: `${MODES.find((m) => m.value === mode)?.label} · ${reference.trim()} · paid on ${istLabel(paidOn)}. Only record money you have already sent — this can't be undone, only corrected with an adjustment.`,
        confirmLabel: "Record payment",
      }}
      onConfirm={confirm}
      onClose={onClose}
    >
      {isLoading ? <p className="text-sm text-pay-ink2">Loading balance…</p> : null}
      {error ? <WarnBox>Couldn't load this restaurant's balance. Close and try again.</WarnBox> : null}
      {data ? (
        <>
          <SummaryBox
            rows={[
              ["Balance owed", rupees(data.balancePaise)],
              ["Cleared", rupees(data.clearedPaise)],
              ["Still clearing", rupees(data.clearingPaise)],
              ["Pay to", `${accountLine(data.account)}${data.account?.holderName ? ` · ${data.account.holderName}` : ""}`],
              ["IFSC", data.account?.ifsc ?? "—"],
            ]}
          />
          {balance < 100 ? <InfoBox>Nothing is owed to this restaurant right now.</InfoBox> : null}

          <div className="space-y-2">
            <Label>Amount</Label>
            <div className="flex gap-2">
              {[
                { value: "full", label: `Full balance · ${rupees(balance)}` },
                { value: "part", label: "Part of it" },
              ].map((k) => (
                <button
                  key={k.value}
                  type="button"
                  onClick={() => setKind(k.value)}
                  aria-pressed={kind === k.value}
                  className={cn(
                    "h-11 flex-1 rounded-full border px-4 text-sm font-semibold transition",
                    kind === k.value ? "border-pay-accent bg-pay-tint text-pay-accent" : "border-pay-line bg-white text-pay-ink2",
                  )}
                >
                  {k.label}
                </button>
              ))}
            </div>
            {kind === "part" ? (
              <div>
                <Input
                  inputMode="decimal"
                  placeholder="Amount in ₹"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))}
                  aria-invalid={tried && !!errors.amount}
                  autoFocus
                />
                {tried && errors.amount ? <p className="mt-1 text-sm text-pay-danger">{errors.amount}</p> : null}
                {amountPaise > 0 && amountPaise <= balance ? (
                  <p className="mt-1 text-sm text-pay-ink2">{rupees(balance - amountPaise)} stays owed after this payment.</p>
                ) : null}
              </div>
            ) : null}
            {clearingPaid > 0 && amountPaise <= balance ? (
              <WarnBox>
                {rupees(clearingPaid)} of this hasn't cleared yet — Razorpay hasn't settled it to Yulo. You're paying it in advance.
              </WarnBox>
            ) : null}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Sent by</Label>
              <Select value={mode} onValueChange={setMode}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MODES.map((m) => (
                    <SelectItem key={m.value} value={m.value}>
                      {m.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="pay-on">Paid on</Label>
              <Input id="pay-on" type="date" value={paidOn} max={todayIso()} onChange={(e) => setPaidOn(e.target.value)} />
            </div>
          </div>
          {bankNeedsVerified ? (
            <WarnBox>This restaurant's bank account isn't verified. Verify it before paying by bank transfer.</WarnBox>
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="pay-ref">UTR / payment reference</Label>
            <Input id="pay-ref" value={reference} onChange={(e) => setReference(e.target.value)} maxLength={60} aria-invalid={tried && !!errors.reference} />
            {tried && errors.reference ? <p className="text-sm text-pay-danger">{errors.reference}</p> : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="pay-note">Note (only admins see it)</Label>
            <Textarea id="pay-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} />
          </div>
        </>
      ) : null}
    </PayoutModal>
  );
}

// ── Balances & pay ───────────────────────────────────────────────────────────────────────────

export function BalancesTab() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [dueOnly, setDueOnly] = useState(true);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [paying, setPaying] = useState(null);
  const q = useDebouncedValue(search.trim());
  const params = clean({ q, due: dueOnly ? "1" : "", page, limit });
  const { data, isLoading, error } = useQuery({
    queryKey: keys.balances(params),
    queryFn: () => adminApi.getRestaurantBalances(params).then((r) => r.data.data),
    placeholderData: keepPreviousData,
    staleTime: 10_000,
  });
  const t = data?.totals;

  return (
    <div className="space-y-6">
      <section className="grid gap-4 md:grid-cols-3">
        <KpiCard icon={Wallet} label="Owed to restaurants" value={rupees(t?.balancePaise ?? 0)} sub={`${t?.restaurantsDue ?? 0} ${t?.restaurantsDue === 1 ? "restaurant" : "restaurants"} with a balance`} />
        <KpiCard icon={BadgeCheck} label="Cleared" value={rupees(t?.clearedPaise ?? 0)} sub="Razorpay has settled it to Yulo" />
        <KpiCard icon={Clock} label="Still clearing" value={rupees(t?.clearingPaise ?? 0)} sub="Can be paid in advance" />
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-pay-ink3" />
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search restaurant"
            className="pl-10"
          />
        </div>
        <label className="flex items-center gap-2 text-sm text-pay-ink2">
          <input
            type="checkbox"
            checked={dueOnly}
            onChange={(e) => {
              setDueOnly(e.target.checked);
              setPage(1);
            }}
            className="h-4 w-4 accent-[#FF5F00]"
          />
          Only restaurants owed money
        </label>
      </div>

      {error ? <WarnBox>Couldn't load balances. Refresh to try again.</WarnBox> : null}
      <Card className="overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Restaurant</TableHead>
              <TableHead className="text-right">Balance owed</TableHead>
              <TableHead className="text-right">Still clearing</TableHead>
              <TableHead>Bank account</TableHead>
              <TableHead>Last paid</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(data?.rows ?? []).map((r) => (
              <TableRow key={r.restaurantId}>
                <TableCell>
                  <button type="button" onClick={() => navigate(`/stores/${r.restaurantId}`)} className="flex items-center gap-2 font-semibold hover:underline">
                    <Store className="h-4 w-4 text-pay-ink3" /> {r.name}
                  </button>
                </TableCell>
                <TableCell className={cn("text-right font-semibold tabular-nums", r.balancePaise < 0 && "text-pay-danger")}>{rupees(r.balancePaise)}</TableCell>
                <TableCell className="text-right tabular-nums text-pay-ink2">{rupees(r.clearingPaise)}</TableCell>
                <TableCell>
                  <span className="flex items-center gap-2 text-sm">
                    {accountLine(r.account)} <AccountBadge account={r.account} />
                  </span>
                </TableCell>
                <TableCell className="text-sm text-pay-ink2">
                  {r.lastPayment ? `${rupees(r.lastPayment.amountPaise)} · ${dayMonthYear(r.lastPayment.paidAt)}` : "—"}
                </TableCell>
                <TableCell className="text-right">
                  <Button type="button" size="sm" disabled={r.balancePaise < 100} onClick={() => setPaying(r.restaurantId)}>
                    Pay
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {!data?.rows?.length ? (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center text-pay-ink2">
                  {isLoading ? "Loading…" : dueOnly ? "No restaurant is owed money right now." : "No restaurants found."}
                </TableCell>
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
      </Card>
      <PaginationBar page={data?.page ?? page} pages={data?.pages} total={data?.total} onPageChange={setPage} itemLabel="restaurants" pageSize={limit} onPageSizeChange={(n) => { setLimit(n); setPage(1); }} />
      {paying ? <PayRestaurantModal restaurantId={paying} onClose={() => setPaying(null)} /> : null}
    </div>
  );
}

// ── Date range + restaurant pickers shared by the report and the payments list ───────────────

function presets(today) {
  return [
    { label: "Today", from: today, to: today },
    { label: "Yesterday", from: shift(today, -1), to: shift(today, -1) },
    { label: "Last 7 days", from: shift(today, -6), to: today },
    { label: "This month", from: `${today.slice(0, 8)}01`, to: today },
  ];
}

function RangeBar({ from, to, onChange, restaurantId, onRestaurant, extra }) {
  const today = todayIso();
  const { data: options } = useQuery({
    queryKey: ["admin", "restaurant-payouts", "restaurant-options"],
    queryFn: () => adminApi.getRestaurantBalances({ limit: 100 }).then((r) => r.data.data.rows),
    staleTime: 60_000,
  });
  const active = presets(today).find((p) => p.from === from && p.to === to);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {presets(today).map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => onChange(p.from, p.to)}
            className={cn(
              "h-9 rounded-full border px-4 text-sm font-semibold transition",
              active?.label === p.label ? "border-pay-accent bg-pay-tint text-pay-accent" : "border-pay-line bg-white text-pay-ink2",
            )}
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <Label htmlFor="r-from">From</Label>
          <Input id="r-from" type="date" value={from} max={today} onChange={(e) => onChange(e.target.value, to < e.target.value ? e.target.value : to)} className="w-44" />
        </div>
        <div className="space-y-1">
          <Label htmlFor="r-to">To</Label>
          <Input id="r-to" type="date" value={to} min={from} max={today} onChange={(e) => onChange(from, e.target.value)} className="w-44" />
        </div>
        <div className="min-w-[220px] space-y-1">
          <Label>Restaurant</Label>
          <Select value={restaurantId || "all"} onValueChange={(v) => onRestaurant(v === "all" ? "" : v)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All restaurants</SelectItem>
              {(options ?? []).map((o) => (
                <SelectItem key={o.restaurantId} value={String(o.restaurantId)}>
                  {o.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {extra}
      </div>
    </div>
  );
}

// ── Daily report ─────────────────────────────────────────────────────────────────────────────

export function DailyReportTab() {
  const canDownload = useCanDownload();
  const toast = useToast();
  const today = todayIso();
  const [from, setFrom] = useState(shift(today, -6));
  const [to, setTo] = useState(today);
  const [restaurantId, setRestaurantId] = useState("");
  const [exporting, setExporting] = useState(false);
  const params = clean({ from, to, restaurantId });
  const { data, isLoading, error } = useQuery({
    queryKey: keys.daily(params),
    queryFn: () => adminApi.getDailyPayoutReport(params).then((r) => r.data.data),
    placeholderData: keepPreviousData,
    staleTime: 10_000,
  });
  const t = data?.totals;

  async function download() {
    setExporting(true);
    try {
      const { blob, filename } = await adminApi.exportDailyPayoutReport(params);
      saveBlob(blob, filename ?? `payouts-${from}-to-${to}.xlsx`);
      toast.success("Report downloaded");
    } catch (err) {
      toast.error(err, "Couldn't download the report.");
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardContent>
          <RangeBar
            from={from}
            to={to}
            onChange={(f, t2) => {
              setFrom(f);
              setTo(t2);
            }}
            restaurantId={restaurantId}
            onRestaurant={setRestaurantId}
            extra={
              canDownload ? (
                <Button type="button" variant="outline" onClick={download} disabled={exporting}>
                  <Download /> {exporting ? "Preparing…" : "Download Excel"}
                </Button>
              ) : null
            }
          />
        </CardContent>
      </Card>

      {error ? <WarnBox>{error.message ?? "Couldn't load the report."}</WarnBox> : null}

      <section className="grid gap-4 md:grid-cols-4">
        <Figure label="Net earned" value={rupees(t?.netEarnedPaise ?? 0)} sub={`${t?.entries ?? 0} orders & bills`} />
        <Figure label="Paid to restaurants" value={rupees(t?.paidPaise ?? 0)} sub={`${t?.payments ?? 0} payments`} />
        <Figure label="Owed at the start" value={rupees(data?.openingBalancePaise ?? 0)} sub={from ? istLabel(from) : ""} />
        <Figure label="Owed at the end" value={rupees(data?.closingBalancePaise ?? 0)} sub={to ? istLabel(to) : ""} strong />
      </section>

      <Card className="overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead className="text-right">Orders & bills</TableHead>
              <TableHead className="text-right">Earnings</TableHead>
              <TableHead className="text-right">Deductions</TableHead>
              <TableHead className="text-right">Adjustments</TableHead>
              <TableHead className="text-right">Net earned</TableHead>
              <TableHead className="text-right">Paid</TableHead>
              <TableHead className="text-right">Owed at day end</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(data?.days ?? []).map((d) => (
              <TableRow key={d.date}>
                <TableCell className="whitespace-nowrap font-medium">{istLabel(d.date)}</TableCell>
                <TableCell className="text-right tabular-nums">{d.entries}</TableCell>
                <TableCell className="text-right tabular-nums">{rupees(d.earningsPaise)}</TableCell>
                <TableCell className="text-right tabular-nums text-pay-ink2">{d.deductionsPaise ? `−${rupees(d.deductionsPaise)}` : rupees(0)}</TableCell>
                <TableCell className="text-right tabular-nums text-pay-ink2">{rupees(d.adjustmentsPaise)}</TableCell>
                <TableCell className="text-right font-semibold tabular-nums">{rupees(d.netEarnedPaise)}</TableCell>
                <TableCell className={cn("text-right tabular-nums", d.paidPaise && "font-semibold text-pay-pos")}>{rupees(d.paidPaise)}</TableCell>
                <TableCell className="text-right font-semibold tabular-nums">{rupees(d.closingBalancePaise)}</TableCell>
              </TableRow>
            ))}
            {!data?.days?.length ? (
              <TableRow>
                <TableCell colSpan={8} className="py-10 text-center text-pay-ink2">{isLoading ? "Loading…" : "No days in this range."}</TableCell>
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
      </Card>

      {data?.restaurants?.length ? (
        <Card className="overflow-hidden">
          <CardContent className="pb-0">
            <h3 className="text-lg font-bold">By restaurant</h3>
            <p className="text-sm text-pay-ink2">Earned and paid in this range, and what each is owed now.</p>
          </CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Restaurant</TableHead>
                <TableHead className="text-right">Net earned</TableHead>
                <TableHead className="text-right">Paid</TableHead>
                <TableHead className="text-right">Owed now</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.restaurants.map((r) => (
                <TableRow key={r.restaurantId} className="cursor-pointer" onClick={() => setRestaurantId(String(r.restaurantId))}>
                  <TableCell className="font-semibold">{r.name ?? "—"}</TableCell>
                  <TableCell className="text-right tabular-nums">{rupees(r.netEarnedPaise)}</TableCell>
                  <TableCell className="text-right tabular-nums">{rupees(r.paidPaise)}</TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">{rupees(r.balanceNowPaise)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      ) : null}
    </div>
  );
}

function Figure({ label, value, sub, strong }) {
  return (
    <Card>
      <CardContent>
        <p className="text-sm text-pay-ink2">{label}</p>
        <p className={cn("mt-1 text-2xl font-bold tabular-nums", strong ? "text-pay-accent" : "text-pay-ink")}>{value}</p>
        {sub ? <p className="mt-0.5 text-xs text-pay-ink3">{sub}</p> : null}
      </CardContent>
    </Card>
  );
}

// ── Payments made ────────────────────────────────────────────────────────────────────────────

export function PaymentsMadeTab() {
  const today = todayIso();
  const [from, setFrom] = useState(`${today.slice(0, 8)}01`);
  const [to, setTo] = useState(today);
  const [restaurantId, setRestaurantId] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const params = clean({ from, to, restaurantId, page, limit });
  const { data, isLoading, error } = useQuery({
    queryKey: keys.payments(params),
    queryFn: () => adminApi.getRestaurantPayments(params).then((r) => r.data.data),
    placeholderData: keepPreviousData,
    staleTime: 10_000,
  });

  return (
    <div className="space-y-6">
      <Card>
        <CardContent>
          <RangeBar
            from={from}
            to={to}
            onChange={(f, t2) => {
              setFrom(f);
              setTo(t2);
              setPage(1);
            }}
            restaurantId={restaurantId}
            onRestaurant={(v) => {
              setRestaurantId(v);
              setPage(1);
            }}
            extra={
              <p className="pb-2 text-sm text-pay-ink2">
                {data?.totals?.count ?? 0} payments · <strong className="text-pay-ink">{rupees(data?.totals?.amountPaise ?? 0)}</strong>
              </p>
            }
          />
        </CardContent>
      </Card>
      {error ? <WarnBox>Couldn't load payments.</WarnBox> : null}
      <Card className="overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Payment</TableHead>
              <TableHead>Restaurant</TableHead>
              <TableHead>Paid on</TableHead>
              <TableHead>Mode · reference</TableHead>
              <TableHead>To account</TableHead>
              <TableHead className="text-right">Amount</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(data?.payments ?? []).map((p) => (
              <TableRow key={p._id}>
                <TableCell>
                  <span className="block font-semibold">{p.paymentNumber}</span>
                  <Badge variant={p.kind === "full" ? "ok" : "muted"}>{p.kind === "full" ? "Full" : "Part"}</Badge>
                </TableCell>
                <TableCell className="font-medium">{p.restaurantName ?? "—"}</TableCell>
                <TableCell className="whitespace-nowrap text-sm text-pay-ink2">{formatDateTime(p.paidAt)}</TableCell>
                <TableCell className="text-sm">
                  {p.modeLabel} · <span className="font-mono">{p.reference}</span>
                  {p.note ? <span className="block max-w-[260px] truncate text-xs text-pay-ink3">{p.note}</span> : null}
                </TableCell>
                <TableCell className="text-sm text-pay-ink2">{p.beneficiary?.accountNumberLast4 ? `${p.beneficiary.bankName ?? "Bank"} ••${p.beneficiary.accountNumberLast4}` : "—"}</TableCell>
                <TableCell className="text-right font-semibold tabular-nums">{rupees(p.amountPaise)}</TableCell>
              </TableRow>
            ))}
            {!data?.payments?.length ? (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center text-pay-ink2">{isLoading ? "Loading…" : "No payments in this range."}</TableCell>
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
      </Card>
      <PaginationBar page={data?.page ?? page} pages={data?.pages} total={data?.totals?.count} onPageChange={setPage} itemLabel="payments" pageSize={limit} onPageSizeChange={(n) => { setLimit(n); setPage(1); }} />
    </div>
  );
}
