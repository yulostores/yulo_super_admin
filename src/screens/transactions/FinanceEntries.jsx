// Transactions → Entries: the money the system can't see by itself, typed in by the super admin
// (client answers, 11 Dec 2026): expenses with their GST, GST paid to the government (challan),
// money received outside Razorpay, bank corrections and the opening bank balance.
// Entries are never edited — a wrong one is removed with a reason and typed again.

import { useEffect, useState } from "react";
import { Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import ConfirmDialog from "@/components/admin/ConfirmDialog";
import PaginationBar from "@/components/admin/PaginationBar";
import { useToast } from "@/components/admin/Toaster";
import { paiseToRupees } from "@/components/admin/transactions";
import { useCreateFinanceEntry, useFinanceEntries, useVoidFinanceEntry, useYuloBankAccounts } from "@/hooks/admin/useTransactions";
import { BankAccounts, OtherRazorpayPayments } from "./BankAndRazorpay";
import { useIsSuperAdmin } from "@/context/AdminAuthContext";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

const selectClass = "h-9 w-full rounded-lg border border-input bg-white px-2 text-sm text-foreground";

export const ENTRY_KINDS = [
  { value: "expense", label: "Expense", hint: "Rent, salary, product purchase… with the GST on it" },
  { value: "gst_payment", label: "GST paid to government", hint: "Lowers GST payable" },
  { value: "money_received", label: "Money received", hint: "Into the bank outside Razorpay" },
  { value: "bank_correction", label: "Bank correction", hint: "Match the bank statement" },
  { value: "opening_balance", label: "Opening bank balance", hint: "Cash in hand is counted from here" },
];
const KIND_LABEL = Object.fromEntries(ENTRY_KINDS.map((k) => [k.value, k.label]));
const EXPENSE_CATEGORIES = [
  ["product", "Product cost"],
  ["salary", "Salary"],
  ["rent", "Rent"],
  ["marketing", "Marketing"],
  ["software", "Software"],
  ["utilities", "Electricity & internet"],
  ["travel", "Travel"],
  ["other", "Other"],
];
const SOURCES = [
  ["seller_transfer", "Seller bank transfer"],
  ["rider_cash", "Rider cash deposit"],
  ["owner_investment", "Owner investment"],
  ["other", "Other"],
];
const MODES = [
  ["bank", "Bank transfer"],
  ["upi", "UPI"],
  ["cash", "Cash"],
  ["cheque", "Cheque"],
  ["other", "Other"],
];

const istToday = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

const toPaise = (v) => (v === "" ? null : Math.round(Number(v) * 100));
const moneyError = (v, { required = true, allowZero = false } = {}) => {
  if (v === "") return required ? "Required" : null;
  if (!/^\d+(\.\d{1,2})?$/.test(v)) return "Enter rupees, up to two decimals";
  if (!allowZero && Number(v) <= 0) return "Must be above ₹0";
  return null;
};

function Field({ label, error, children, htmlFor }) {
  return (
    <div className="space-y-1">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {error ? <p className="text-xs text-brand-maroon">{error}</p> : null}
    </div>
  );
}

function AddEntryDialog({ open, onClose }) {
  const toast = useToast();
  const create = useCreateFinanceEntry();
  const { data: accounts = [] } = useYuloBankAccounts();
  const [f, setF] = useState({});
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  useEffect(() => {
    if (open) setF({ kind: "expense", date: istToday(), amount: "", gst: "0", category: "", mode: "bank", reference: "", note: "", direction: "in", accountId: "" });
  }, [open]);

  const k = f.kind;
  const errors = {
    amount: moneyError(f.amount ?? "", { allowZero: k === "opening_balance" }),
    gst: k === "expense" ? moneyError(f.gst ?? "", { allowZero: true }) : null,
    category: (k === "expense" || k === "money_received") && !f.category ? "Choose one" : null,
    reference: k === "gst_payment" && (f.reference ?? "").trim().length < 3 ? "Enter the challan number" : null,
    note: k === "bank_correction" && (f.note ?? "").trim().length < 3 ? "Say why" : null,
    date: !f.date ? "Choose the date" : f.date > istToday() ? "Can't be in the future" : null,
  };
  const valid = Object.values(errors).every((e) => !e);
  const total = (toPaise(f.amount ?? "") ?? 0) + (k === "expense" ? toPaise(f.gst ?? "") ?? 0 : 0);

  const save = async () => {
    const body = { kind: k, date: f.date, amountPaise: toPaise(f.amount), reference: f.reference?.trim() || undefined, note: f.note?.trim() || undefined };
    if (k === "expense") Object.assign(body, { gstPaise: toPaise(f.gst) ?? 0, category: f.category, mode: f.mode });
    if (k === "gst_payment") Object.assign(body, { mode: f.mode });
    if (k === "money_received") Object.assign(body, { category: f.category, mode: f.mode });
    if (k === "bank_correction") Object.assign(body, { direction: f.direction });
    if (f.accountId && f.mode !== "cash") body.accountId = f.accountId;
    try {
      await create.mutateAsync(body);
      toast.success(`${KIND_LABEL[k]} of ${paiseToRupees(total)} saved.`);
      onClose();
    } catch (err) {
      toast.error(err, "Could not save the entry.");
    }
  };

  return (
    <ConfirmDialog
      open={open}
      title="Add a money entry"
      description={ENTRY_KINDS.find((x) => x.value === k)?.hint}
      confirmLabel={create.isPending ? "Saving…" : "Save entry"}
      confirmDisabled={!valid}
      loading={create.isPending}
      onConfirm={save}
      onCancel={onClose}
    >
      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="col-span-2">
          <Field label="Type of entry" htmlFor="entry-kind">
            <select id="entry-kind" className={selectClass} value={k ?? ""} onChange={set("kind")}>
              {ENTRY_KINDS.map((x) => (
                <option key={x.value} value={x.value}>
                  {x.label}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Date" error={errors.date} htmlFor="entry-date">
          <Input id="entry-date" type="date" max={istToday()} value={f.date ?? ""} onChange={set("date")} />
        </Field>
        <Field label={k === "opening_balance" ? "Bank balance (₹)" : k === "expense" ? "Amount before GST (₹)" : "Amount (₹)"} error={f.amount ? errors.amount : null} htmlFor="entry-amount">
          <Input id="entry-amount" inputMode="decimal" placeholder="0.00" value={f.amount ?? ""} onChange={set("amount")} />
        </Field>
        {k === "expense" ? (
          <Field label="GST on it (₹)" error={errors.gst} htmlFor="entry-gst">
            <Input id="entry-gst" inputMode="decimal" placeholder="0" value={f.gst ?? ""} onChange={set("gst")} />
          </Field>
        ) : null}
        {k === "expense" || k === "money_received" ? (
          <Field label={k === "expense" ? "Category" : "Came from"} htmlFor="entry-category">
            <select id="entry-category" className={selectClass} value={f.category ?? ""} onChange={set("category")}>
              <option value="">Choose…</option>
              {(k === "expense" ? EXPENSE_CATEGORIES : SOURCES).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </Field>
        ) : null}
        {k === "expense" || k === "gst_payment" || k === "money_received" ? (
          <Field label="Paid / received by" htmlFor="entry-mode">
            <select id="entry-mode" className={selectClass} value={f.mode ?? "bank"} onChange={set("mode")}>
              {MODES.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </Field>
        ) : null}
        {k === "bank_correction" ? (
          <Field label="Correction" htmlFor="entry-direction">
            <select id="entry-direction" className={selectClass} value={f.direction ?? "in"} onChange={set("direction")}>
              <option value="in">Add to bank balance</option>
              <option value="out">Subtract from bank balance</option>
            </select>
          </Field>
        ) : null}
        {accounts.length > 0 && !((k === "expense" || k === "gst_payment" || k === "money_received") && f.mode === "cash") ? (
          <div className="col-span-2">
            <Field label="Bank account" htmlFor="entry-account">
              <select id="entry-account" className={selectClass} value={f.accountId ?? ""} onChange={set("accountId")}>
                <option value="">The account primary on that date</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label}
                    {a.isPrimary ? " (primary)" : ""}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        ) : null}
        {k !== "opening_balance" ? (
          <div className="col-span-2">
            <Field label={k === "gst_payment" ? "Challan number" : "Reference (bill no., UTR)"} error={k === "gst_payment" && f.reference ? errors.reference : null} htmlFor="entry-ref">
              <Input id="entry-ref" maxLength={60} value={f.reference ?? ""} onChange={set("reference")} />
            </Field>
          </div>
        ) : null}
        <div className="col-span-2">
          <Field label={k === "bank_correction" ? "Why (required)" : "Note"} htmlFor="entry-note">
            <Input id="entry-note" maxLength={300} value={f.note ?? ""} onChange={set("note")} />
          </Field>
        </div>
      </div>
      {k === "expense" && total > 0 ? (
        <p className="mt-3 text-sm text-brand-ink2">
          Total paid: <span className="font-semibold">{paiseToRupees(total)}</span>
          {toPaise(f.gst) ? " — the GST counts as GST input and lowers GST payable." : " (no GST)"}
        </p>
      ) : null}
    </ConfirmDialog>
  );
}

export default function FinanceEntries({ from, to }) {
  const toast = useToast();
  const isSuperAdmin = useIsSuperAdmin();
  const [kind, setKind] = useState("");
  const [showVoided, setShowVoided] = useState(false);
  const [page, setPage] = useState(1);
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState(null);
  const { data, isLoading, isError, error } = useFinanceEntries({ kind, from, to, includeVoided: showVoided ? "true" : "", page, limit: 25 });
  const voidEntry = useVoidFinanceEntry();
  const rows = data?.entries ?? [];

  const remove = async (reason) => {
    try {
      await voidEntry.mutateAsync({ id: removing.id, reason });
      toast.success("Entry removed.");
      setRemoving(null);
    } catch (err) {
      toast.error(err, "Could not remove the entry.");
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="flex flex-wrap items-center gap-2 p-4">
          <select aria-label="Entry type" className={cn(selectClass, "w-auto")} value={kind} onChange={(e) => { setKind(e.target.value); setPage(1); }}>
            <option value="">All entries</option>
            {ENTRY_KINDS.map((x) => (
              <option key={x.value} value={x.value}>
                {x.label}
              </option>
            ))}
          </select>
          <label className="flex items-center gap-2 text-sm text-brand-ink2">
            <input type="checkbox" checked={showVoided} onChange={(e) => { setShowVoided(e.target.checked); setPage(1); }} />
            Show removed
          </label>
          <span className="flex-1" />
          {isSuperAdmin ? (
            <Button type="button" onClick={() => setAdding(true)}>
              <Plus className="mr-1.5 h-4 w-4" /> Add entry
            </Button>
          ) : null}
        </CardContent>
      </Card>
      {isError ? <p className="text-sm text-brand-maroon">Failed to load: {error.message}</p> : null}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-4">Entry</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Reference / note</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead className="text-right">GST</TableHead>
                  <TableHead className="pr-4 text-right" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((e) => (
                  <TableRow key={e.id} className={cn(e.voided && "opacity-50")}>
                    <TableCell className="pl-4">
                      <span className="block font-medium text-brand-ink">
                        {KIND_LABEL[e.kind]}
                        {e.categoryLabel ? ` · ${e.categoryLabel}` : ""}
                        {e.kind === "bank_correction" ? (e.direction === "in" ? " · add" : " · subtract") : ""}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {e.createdBy ? `By ${e.createdBy}` : ""}
                        {e.mode ? ` · ${MODES.find(([v]) => v === e.mode)?.[1] ?? e.mode}` : ""}
                        {e.voided ? ` · Removed: ${e.voidReason}` : ""}
                      </span>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">{formatDate(e.date)}</TableCell>
                    <TableCell className="max-w-[260px] text-sm">
                      <span className="block truncate">{e.reference || "—"}</span>
                      {e.note ? <span className="block truncate text-xs text-muted-foreground">{e.note}</span> : null}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{paiseToRupees(e.amountPaise)}</TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">{e.kind === "expense" ? paiseToRupees(e.gstPaise) : "—"}</TableCell>
                    <TableCell className="pr-4 text-right">
                      {isSuperAdmin && !e.voided ? (
                        <Button type="button" size="sm" variant="ghost" className="text-brand-maroon" onClick={() => setRemoving(e)}>
                          Remove
                        </Button>
                      ) : null}
                    </TableCell>
                  </TableRow>
                ))}
                {!rows.length ? (
                  <TableRow>
                    <TableCell colSpan={6} className="py-10 text-center text-muted-foreground">
                      {isLoading ? "Loading entries…" : "No entries for these dates."}
                    </TableCell>
                  </TableRow>
                ) : null}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
      <PaginationBar page={data?.page ?? page} pages={data?.pages} total={data?.total} onPageChange={setPage} itemLabel="entries" />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_2fr]">
        <BankAccounts />
        <OtherRazorpayPayments from={from} to={to} />
      </div>

      <AddEntryDialog open={adding} onClose={() => setAdding(false)} />
      <ConfirmDialog
        open={Boolean(removing)}
        title="Remove this entry?"
        description={removing ? `${KIND_LABEL[removing.kind]} of ${paiseToRupees(removing.amountPaise + (removing.gstPaise ?? 0))} on ${formatDate(removing.date)}. It stays in the list as removed and stops counting in the totals.` : ""}
        requireReason
        minReasonLength={3}
        reasonLabel="Why are you removing it?"
        confirmLabel="Remove entry"
        tone="danger"
        loading={voidEntry.isPending}
        onConfirm={remove}
        onCancel={() => setRemoving(null)}
      />
    </div>
  );
}
