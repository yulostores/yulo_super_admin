// Transactions → Entries, lower half (client answers, 12 Dec 2026):
//   • Bank accounts — Yulo's own accounts; the super admin adds them and picks the primary one.
//     From the moment an account is primary, new money is counted on it; old money stays where it went.
//   • Trial / other Razorpay payments — payments Razorpay took that match no Yulo record. They are
//     brought in by "Sync from Razorpay"; the super admin writes what each one was (e.g. "Trial payment").

import { useEffect, useState } from "react";
import { Pencil, Plus, Star } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import ConfirmDialog from "@/components/admin/ConfirmDialog";
import PaginationBar from "@/components/admin/PaginationBar";
import { useToast } from "@/components/admin/Toaster";
import { paiseToRupees } from "@/components/admin/transactions";
import {
  useAddYuloBankAccount,
  useDescribeRazorpayPayment,
  useMakeYuloBankAccountPrimary,
  useOtherRazorpayPayments,
  useYuloBankAccounts,
} from "@/hooks/admin/useTransactions";
import { useIsSuperAdmin } from "@/context/AdminAuthContext";
import { formatDateTime } from "@/lib/format";

const accountName = (a) => `${a.label || a.bankName} •••• ${a.accountLast4}`;

function AddAccountDialog({ open, onClose }) {
  const toast = useToast();
  const add = useAddYuloBankAccount();
  const [f, setF] = useState({});
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  useEffect(() => {
    if (open) setF({ bankName: "", accountNumber: "", ifsc: "", holderName: "", label: "" });
  }, [open]);
  const errors = {
    bankName: (f.bankName ?? "").trim().length < 2,
    accountNumber: !/^\d{6,20}$/.test((f.accountNumber ?? "").trim()),
    ifsc: !/^[A-Z]{4}0[A-Z0-9]{6}$/.test((f.ifsc ?? "").trim().toUpperCase()),
    holderName: (f.holderName ?? "").trim().length < 2,
  };
  const valid = !Object.values(errors).some(Boolean);
  const save = async () => {
    try {
      const a = await add.mutateAsync({ ...f, ifsc: f.ifsc.trim().toUpperCase() });
      toast.success(`${accountName(a)} added${a.isPrimary ? " as the primary account" : ""}.`);
      onClose();
    } catch (err) {
      toast.error(err, "Could not add the account.");
    }
  };
  const field = (k, label, props = {}) => (
    <div className="space-y-1">
      <Label htmlFor={`acct-${k}`}>{label}</Label>
      <Input id={`acct-${k}`} value={f[k] ?? ""} onChange={set(k)} {...props} />
      {f[k] && errors[k] ? <p className="text-xs text-brand-maroon">{ERR[k]}</p> : null}
    </div>
  );
  return (
    <ConfirmDialog
      open={open}
      title="Add a Yulo bank account"
      description="The first account becomes primary. Make another one primary later to move new money to it."
      confirmLabel={add.isPending ? "Adding…" : "Add account"}
      confirmDisabled={!valid}
      loading={add.isPending}
      onConfirm={save}
      onCancel={onClose}
    >
      <div className="mt-4 grid grid-cols-2 gap-3">
        {field("bankName", "Bank name", { placeholder: "HDFC Bank" })}
        {field("label", "Short name (optional)", { placeholder: "HDFC current", maxLength: 40 })}
        {field("accountNumber", "Account number", { inputMode: "numeric" })}
        {field("ifsc", "IFSC", { placeholder: "HDFC0001234", maxLength: 11 })}
        <div className="col-span-2">{field("holderName", "Account holder name", { placeholder: "Yulo Stores Pvt Ltd" })}</div>
      </div>
    </ConfirmDialog>
  );
}
const ERR = {
  bankName: "Enter the bank name",
  accountNumber: "6 to 20 digits",
  ifsc: "Looks like HDFC0001234",
  holderName: "Enter the holder name",
};

export function BankAccounts() {
  const toast = useToast();
  const isSuperAdmin = useIsSuperAdmin();
  const { data: accounts = [], isLoading } = useYuloBankAccounts();
  const makePrimary = useMakeYuloBankAccountPrimary();
  const [adding, setAdding] = useState(false);
  const [switching, setSwitching] = useState(null);

  const confirmSwitch = async () => {
    try {
      const a = await makePrimary.mutateAsync(switching.id);
      toast.success(`${accountName(a)} is now the primary account.`);
      setSwitching(null);
    } catch (err) {
      toast.error(err, "Could not change the primary account.");
    }
  };

  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-brand-ink">Bank accounts</h2>
            <p className="text-xs text-muted-foreground">New money is counted on the primary account; old money stays on the account it went to.</p>
          </div>
          {isSuperAdmin ? (
            <Button type="button" size="sm" onClick={() => setAdding(true)}>
              <Plus className="mr-1.5 h-4 w-4" /> Add account
            </Button>
          ) : null}
        </div>
        <ul className="mt-3 divide-y divide-brand-cream/60">
          {accounts.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
              <span>
                <span className="flex items-center gap-2 text-sm font-medium text-brand-ink">
                  {a.label}
                  {a.isPrimary ? (
                    <span className="rounded-full bg-brand-green/10 px-2 py-0.5 text-[11px] font-semibold text-brand-green">Primary</span>
                  ) : null}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {a.bankName} · {a.accountNumber} · {a.ifsc} · {a.holderName}
                </span>
              </span>
              {isSuperAdmin && !a.isPrimary ? (
                <Button type="button" size="sm" variant="outline" onClick={() => setSwitching(a)}>
                  <Star className="mr-1.5 h-3.5 w-3.5" /> Make primary
                </Button>
              ) : null}
            </li>
          ))}
          {!accounts.length ? (
            <li className="py-4 text-sm text-muted-foreground">{isLoading ? "Loading…" : "No bank account added yet — the Bank line is one total until you add one."}</li>
          ) : null}
        </ul>
      </CardContent>
      <AddAccountDialog open={adding} onClose={() => setAdding(false)} />
      <ConfirmDialog
        open={Boolean(switching)}
        title={switching ? `Make ${accountName(switching)} the primary account?` : ""}
        description="From now on, Razorpay settlements, money entries and payouts are counted on this account. Everything before stays on the account it went to."
        confirmLabel="Make primary"
        loading={makePrimary.isPending}
        onConfirm={confirmSwitch}
        onCancel={() => setSwitching(null)}
      />
    </Card>
  );
}

export function OtherRazorpayPayments({ from, to }) {
  const toast = useToast();
  const isSuperAdmin = useIsSuperAdmin();
  const [page, setPage] = useState(1);
  const { data, isLoading } = useOtherRazorpayPayments({ from, to, page, limit: 25 });
  const describe = useDescribeRazorpayPayment();
  const [editing, setEditing] = useState(null);
  const [text, setText] = useState("");
  const rows = data?.payments ?? [];

  const save = async () => {
    try {
      await describe.mutateAsync({ paymentId: editing.paymentId, description: text });
      toast.success("Description saved.");
      setEditing(null);
    } catch (err) {
      toast.error(err, "Could not save the description.");
    }
  };

  return (
    <Card>
      <CardContent className="p-0">
        <div className="p-4 pb-2">
          <h2 className="text-base font-bold text-brand-ink">Trial / other Razorpay payments</h2>
          <p className="text-xs text-muted-foreground">
            Payments Razorpay took that match no Yulo record — {data?.total ?? 0} payments, {paiseToRupees(data?.totalPaise ?? 0)}. Not counted in the totals or Net. Brought in by "Sync from Razorpay" on the Summary.
          </p>
        </div>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">Payment</TableHead>
                <TableHead>Paid on</TableHead>
                <TableHead>Description</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead className="pr-4 text-right" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((p) => (
                <TableRow key={p.paymentId}>
                  <TableCell className="pl-4">
                    <span className="block font-mono text-xs">{p.paymentId}</span>
                    <span className="block text-xs text-muted-foreground">
                      {[p.method, p.contact, p.status === "refunded" ? "Refunded" : null].filter(Boolean).join(" · ")}
                    </span>
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-muted-foreground">{formatDateTime(p.paidAt)}</TableCell>
                  <TableCell className="max-w-[280px] text-sm">
                    {p.description ? <span className="block truncate">{p.description}</span> : <span className="text-muted-foreground">No description</span>}
                    {p.gatewayDescription ? <span className="block truncate text-xs text-muted-foreground">Razorpay: {p.gatewayDescription}</span> : null}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {paiseToRupees(p.amountPaise)}
                    {p.amountRefundedPaise ? <span className="block text-xs text-brand-maroon">−{paiseToRupees(p.amountRefundedPaise)} refunded</span> : null}
                  </TableCell>
                  <TableCell className="pr-4 text-right">
                    {isSuperAdmin ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        aria-label={`Edit description of ${p.paymentId}`}
                        onClick={() => {
                          setEditing(p);
                          setText(p.description || "Trial payment");
                        }}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                    ) : null}
                  </TableCell>
                </TableRow>
              ))}
              {!rows.length ? (
                <TableRow>
                  <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
                    {isLoading ? "Loading…" : "No Razorpay payments without a Yulo record for these dates."}
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
        </div>
      </CardContent>
      {data?.pages > 1 ? <PaginationBar page={data.page} pages={data.pages} total={data.total} onPageChange={setPage} itemLabel="payments" /> : null}
      <ConfirmDialog
        open={Boolean(editing)}
        title="Describe this payment"
        description={editing ? `${editing.paymentId} · ${paiseToRupees(editing.amountPaise)} · ${formatDateTime(editing.paidAt)}` : ""}
        confirmLabel={describe.isPending ? "Saving…" : "Save"}
        loading={describe.isPending}
        onConfirm={save}
        onCancel={() => setEditing(null)}
      >
        <div className="mt-4 space-y-1">
          <Label htmlFor="rzp-desc">Description</Label>
          <Input id="rzp-desc" maxLength={200} value={text} onChange={(e) => setText(e.target.value)} />
        </div>
      </ConfirmDialog>
    </Card>
  );
}
