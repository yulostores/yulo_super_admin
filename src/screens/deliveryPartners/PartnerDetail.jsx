import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Bike,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  FileCheck2,
  Landmark,
  Mail,
  Package,
  Phone,
  ShieldCheck,
  Star,
  Wallet,
  Trash2,
  User,
  XCircle,
} from "lucide-react";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import EditableCard from "@/components/admin/EditableCard";
import ConfirmDialog from "@/components/admin/ConfirmDialog";
import { useConfirm } from "@/components/admin/useConfirm";
import { useToast } from "@/components/admin/Toaster";
import {
  useAdjustPayout,
  useDeliveryPartner,
  useDeliveryPartners,
  usePartnerOrders,
  usePayouts,
  useMarkOrderDelivered,
  useReassignOrderPartner,
  useRemoveDeliveryPartner,
  useUpdateDeliveryPartner,
  useVerifyDeliveryPartner,
  useVerifyPartnerDocument,
  useRecordSecurityFee,
  useSetSecurityFeeWaiver,
  useSetDocumentRequirements,
} from "@/hooks/admin/useDeliveryPartners";
import {
  ACCOUNT_TYPES,
  DOCUMENT_STATUS_VARIANT,
  PARTNER_DOCUMENT_TYPES,
  PARTNER_STATUS_VARIANT,
  PARTNER_STATUSES,
  PARTNER_VERIFICATION_LABEL,
  PARTNER_VERIFICATION_VARIANT,
  PAYOUT_STATUS_VARIANT,
  VEHICLE_TYPES,
  fleetLabel,
} from "@/lib/constants";
import ReadOnlyField from "@/components/admin/ReadOnlyField";
import { fileNameOf, formatDateTime, formatRupees, initials } from "@/lib/format";
import AdminLayout, {
  formatDate,
  formatNumber,
  formatPrice,
} from "../AdminLayout";

function PayoutDetails({ partnerId, partnerName }) {
  const [period, setPeriod] = useState("weekly");
  const { data, isLoading } = usePayouts(partnerId, { period });
  const adjust = useAdjustPayout(partnerId);
  const confirm = useConfirm();
  const toast = useToast();
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({ incentives: "0", deductions: "0", notes: "" });
  const [formError, setFormError] = useState(null);

  function beginEdit(payout) {
    setEditingId(payout._id);
    setFormError(null);
    setForm({
      incentives: String(payout.incentives ?? 0),
      deductions: String(payout.deductions ?? 0),
      notes: payout.notes ?? "",
    });
  }

  // Changes what the rider is paid for the period — confirmed with the before/after figures.
  function save(payout) {
    const incentives = Number(form.incentives) || 0;
    const deductions = Number(form.deductions) || 0;
    // Both are amounts (₹0 or more): a deduction is entered as a deduction, never as a
    // negative incentive — the server refuses negatives, so say so before the confirm step.
    if (incentives < 0 || deductions < 0) {
      setFormError("Enter amounts of ₹0 or more — use Deductions to take money off.");
      return;
    }
    setFormError(null);
    const notes = form.notes.trim();
    const oldIncentives = Number(payout.incentives) || 0;
    const oldDeductions = Number(payout.deductions) || 0;
    if (incentives === oldIncentives && deductions === oldDeductions && notes === (payout.notes ?? "")) {
      setEditingId(null);
      return;
    }
    const delta = incentives - oldIncentives - (deductions - oldDeductions);
    const newNet = (Number(payout.netPayable) || 0) + delta;
    confirm.ask({
      title: `Adjust ${partnerName ?? "this rider"}'s payout?`,
      description: `${formatDate(payout.periodStart)} – ${formatDate(payout.periodEnd)}: incentives ${formatRupees(oldIncentives)} → ${formatRupees(incentives)}, deductions ${formatRupees(oldDeductions)} → ${formatRupees(deductions)}. Net payable goes from ${formatRupees(payout.netPayable)} to about ${formatRupees(newNet)}. You can adjust it again until it is paid.`,
      confirmLabel: "Save adjustment",
      onConfirm: () =>
        adjust.mutateAsync(
          { payoutId: payout._id, body: { incentives, deductions, ...(notes ? { notes } : {}) } },
          {
            onSuccess: () => {
              setEditingId(null);
              toast.success("Payout adjusted.");
            },
            onError: (err) => toast.error(err, "Could not adjust the payout."),
          },
        ),
    });
  }

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
        <h2 className="text-base font-bold">Payout Details</h2>
        <div className="flex gap-1 rounded-lg border border-brand-cream/70 p-1">
          {["weekly", "monthly"].map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={`rounded-md px-3 py-1 text-xs font-semibold capitalize transition ${
                period === p
                  ? "bg-brand-orange text-white"
                  : "text-muted-foreground hover:bg-brand-cream/40"
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading payouts…</p>
        ) : null}
        {(data?.rows ?? []).map((payout) => (
          <div
            key={payout._id}
            className="rounded-xl border border-brand-cream/70 p-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold">
                  {formatDate(payout.periodStart)} –{" "}
                  {formatDate(payout.periodEnd)}
                </p>
                <p className="text-xs text-muted-foreground">
                  {payout.deliveriesCount} deliveries
                </p>
              </div>
              <Badge
                variant={PAYOUT_STATUS_VARIANT[payout.status] ?? "muted"}
                className="capitalize"
              >
                {payout.status}
              </Badge>
            </div>

            {editingId === payout._id ? (
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="space-y-1.5">
                  <Label>Incentives</Label>
                  <Input
                    type="number"
                    min={0}
                    value={form.incentives}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, incentives: e.target.value }))
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Deductions</Label>
                  <Input
                    type="number"
                    min={0}
                    value={form.deductions}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, deductions: e.target.value }))
                    }
                  />
                </div>
                <div className="flex items-end gap-2">
                  <button
                    type="button"
                    onClick={() => save(payout)}
                    disabled={adjust.isPending}
                    className="rounded-lg bg-brand-orange px-3 py-2 text-xs font-semibold text-white"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingId(null)}
                    className="rounded-lg border border-brand-cream px-3 py-2 text-xs font-semibold"
                  >
                    Cancel
                  </button>
                </div>
                <div className="col-span-2 space-y-1.5 sm:col-span-4">
                  <Label>Reason (kept with the payout)</Label>
                  <Input
                    value={form.notes}
                    maxLength={500}
                    placeholder="e.g. Order #F746A1 paid for a wrong distance"
                    onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                  />
                </div>
                {formError ? (
                  <p role="alert" className="col-span-2 text-xs font-semibold text-brand-maroon sm:col-span-4">
                    {formError}
                  </p>
                ) : null}
              </div>
            ) : (
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {/* Gross = base + distance pay + distance incentive; tips are the customers', passed through in
                    full — so Net Payable = gross + tips + incentives − deductions adds up here. */}
                <ReadOnlyField
                  label="Base Pay"
                  value={formatPrice(payout.basePay)}
                />
                <ReadOnlyField
                  label="Distance Pay"
                  value={formatPrice(payout.distancePay)}
                />
                <ReadOnlyField
                  label="Distance Incentive"
                  value={formatPrice(payout.distanceIncentive ?? 0)}
                />
                <ReadOnlyField
                  label="Gross Earnings"
                  value={formatPrice(payout.grossEarnings)}
                />
                <ReadOnlyField
                  label="Tips (100% to rider)"
                  value={formatPrice(payout.tips)}
                />
                <ReadOnlyField
                  label="Incentives (added by hand)"
                  value={formatPrice(payout.incentives)}
                />
                <ReadOnlyField
                  label="Deductions"
                  value={formatPrice(payout.deductions)}
                />
                <ReadOnlyField
                  label="Net Payable"
                  value={formatPrice(payout.netPayable)}
                />
              </div>
            )}

            {editingId !== payout._id && payout.notes ? (
              <p className="mt-2 text-xs text-muted-foreground">Reason: {payout.notes}</p>
            ) : null}
            {editingId !== payout._id ? (
              <button
                type="button"
                onClick={() => beginEdit(payout)}
                className="mt-2 text-xs font-semibold text-brand-orange"
              >
                Adjust incentives/deductions
              </button>
            ) : null}
          </div>
        ))}
        {!isLoading && data?.rows?.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            No payout periods yet.
          </p>
        ) : null}
      </CardContent>
      {confirm.dialog}
    </Card>
  );
}

function DeliveryAssignments({ partnerId, partnerName }) {
  const { data, isLoading } = usePartnerOrders(partnerId, { limit: 10 });
  const { data: activePartners } = useDeliveryPartners({
    status: "active",
    limit: 50,
  });
  const reassign = useReassignOrderPartner();
  const markDelivered = useMarkOrderDelivered();
  const confirm = useConfirm();
  const toast = useToast();

  function askReassign(order, newPartnerId) {
    const target = (activePartners?.partners ?? []).find(
      (p) => p._id === newPartnerId,
    );
    const targetName = target?.fullName ?? "the selected rider";
    confirm.ask({
      title: `Reassign this order to ${targetName}?`,
      description: `The ${order.restaurantId?.name ?? "restaurant"} order from ${formatDate(order.createdAt)} moves from ${partnerName ?? "this rider"} to ${targetName} immediately. To undo it you would have to reassign it back.`,
      confirmLabel: "Reassign order",
      onConfirm: () =>
        reassign.mutateAsync(
          { orderId: order._id, partnerId: newPartnerId },
          {
            onSuccess: () => toast.success(`Order reassigned to ${targetName}.`),
            onError: (err) => toast.error(err, "Could not reassign the order."),
          },
        ),
    });
  }

  // The support fallback for the customer's delivery code: the rider has the food but can't
  // close the order (customer unreachable, or locked out after wrong codes).
  function askMarkDelivered(order) {
    confirm.ask({
      title: "Mark this order delivered?",
      description: `Only when you have confirmed the ${order.restaurantId?.name ?? "restaurant"} order reached the customer — the rider couldn't close it with the customer's delivery code. The restaurant is credited and the rider paid as for any delivery. Your reason is logged.`,
      requireReason: true,
      reasonLabel: "How was the delivery confirmed?",
      confirmLabel: "Mark delivered",
      onConfirm: (reason) =>
        markDelivered.mutateAsync(
          { orderId: order._id, reason },
          {
            onSuccess: () => toast.success("Order marked delivered."),
            onError: (err) => toast.error(err, "Could not mark the order delivered."),
          },
        ),
    });
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <h2 className="text-base font-bold">Delivery Assignments</h2>
      </CardHeader>
      <CardContent className="space-y-3">
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading assignments…</p>
        ) : null}
        {(data?.orders ?? []).map((order) => (
          <div
            key={order._id}
            className="flex flex-wrap items-center justify-between gap-3 border-b border-brand-line pb-2.5 last:border-0 last:pb-0"
          >
            <div>
              <p className="text-sm font-semibold">
                {order.restaurantId?.name ?? "—"}
              </p>
              <p className="text-xs text-muted-foreground">
                {formatDate(order.createdAt)} · {order.items?.length ?? 0} items
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge
                variant={
                  order.deliveryAssignment?.status === "delivered"
                    ? "ok"
                    : "warn"
                }
                className="capitalize"
              >
                {order.deliveryAssignment?.status?.replace(/_/g, " ")}
              </Badge>
              {order.deliveryAssignment?.status === "picked_up" ? (
                <Button size="sm" variant="outline" onClick={() => askMarkDelivered(order)}>
                  Mark delivered
                </Button>
              ) : null}
              {order.deliveryAssignment?.status !== "delivered" ? (
                <Select
                  // Controlled and always empty: picking a rider only opens the confirm,
                  // so a cancelled pick must not stay shown as if it had happened.
                  value=""
                  onValueChange={(newPartnerId) =>
                    askReassign(order, newPartnerId)
                  }
                >
                  <SelectTrigger className="w-[150px]">
                    <SelectValue placeholder="Reassign…" />
                  </SelectTrigger>
                  <SelectContent>
                    {(activePartners?.partners ?? [])
                      .filter((p) => p._id !== partnerId)
                      .map((p) => (
                        <SelectItem key={p._id} value={p._id}>
                          {p.fullName}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              ) : null}
            </div>
          </div>
        ))}
        {!isLoading && data?.orders?.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            No delivery assignments yet.
          </p>
        ) : null}
      </CardContent>
      {confirm.dialog}
    </Card>
  );
}

const DOC_LABELS = Object.fromEntries(
  PARTNER_DOCUMENT_TYPES.map((d) => [d.type, d.label]),
);

function SummaryRow({ icon: Icon, label, value, dot }) {
  return (
    <div className="flex items-center justify-between gap-8">
      <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Icon className="h-3.5 w-3.5" /> {label}
      </span>
      <span className="flex items-center gap-1.5 text-sm font-semibold">
        {dot ? (
          <span className="h-1.5 w-1.5 rounded-full bg-brand-green" />
        ) : null}
        {value}
      </span>
    </div>
  );
}

const IMAGE_EXTENSIONS = ["jpg", "jpeg", "png", "webp", "gif"];

function isImageDoc(doc) {
  const ext = doc.url?.split(".").pop()?.toLowerCase();
  return doc.type === "profile_photo" || IMAGE_EXTENSIONS.includes(ext ?? "");
}

// Documents required for every rider unless set otherwise for that rider (client, 2026-12-16).
// The server is the source of truth (GET /admin/delivery-partners/:id → documentRequirements);
// this is only the fallback while it hasn't said.
const DEFAULT_REQUIRED_DOCUMENTS = ["aadhar_card", "profile_photo"];

// Required / optional for this rider: the server's list, else the rider's own overrides on top of
// the default.
function requirementsOf(partner) {
  if (partner.requirementList?.length) return partner.requirementList;
  return PARTNER_DOCUMENT_TYPES.map(({ type, label }) => {
    const override = partner.documentRequirements?.[type];
    const defaultRequired = DEFAULT_REQUIRED_DOCUMENTS.includes(type);
    const set = typeof override === "boolean";
    return {
      type,
      label,
      required: set ? override : defaultRequired,
      source: set ? "admin" : "default",
      defaultRequired,
    };
  });
}

const isRequiredFor = (partner, type) =>
  requirementsOf(partner).find((r) => r.type === type)?.required ?? false;

// Which documents this rider must have verified to be approved and keep working. Each row is
// "Default (required / optional)", "Required" or "Optional" for this rider only
// (PATCH /admin/delivery-partners/:id/document-requirements).
function DocumentRequirementsPanel({ partnerId, partner }) {
  const save = useSetDocumentRequirements(partnerId);
  const confirm = useConfirm();
  const toast = useToast();
  const name = partner.fullName ?? "this partner";
  const rows = requirementsOf(partner);
  const docOf = (type) => (partner.documents ?? []).find((d) => d.type === type);
  const approved = partner.verificationStatus === "approved";

  function change(row, value) {
    const next = value === "default" ? null : value === "required";
    const current = row.source === "default" ? null : row.required;
    if (next === current) return;
    const willRequire = next ?? row.defaultRequired;
    const label = DOC_LABELS[row.type] ?? row.label ?? row.type;
    const doc = docOf(row.type);
    let effect;
    if (willRequire === row.required) {
      effect = `Nothing changes for ${name} right now: ${label.toLowerCase()} stays ${willRequire ? "required" : "optional"}.`;
    } else if (!willRequire) {
      effect =
        doc?.status === "rejected" && partner.pausedForDocuments
          ? `${name} no longer needs a ${label.toLowerCase()}. If it was the only thing keeping them offline, they can go online again straight away.`
          : `${name} no longer needs a ${label.toLowerCase()} to be approved or to keep working.`;
    } else if (doc?.status === "rejected" && approved) {
      effect = `${name}'s ${label.toLowerCase()} was rejected. They keep working, are told, and get 3 working days to upload a new one, or go offline.`;
    } else if (!doc && approved) {
      effect = `${name} is already approved and keeps working. Ask them to upload a ${label.toLowerCase()} from Profile > Documents.`;
    } else {
      effect = `${name} can't be approved until their ${label.toLowerCase()} is verified.`;
    }
    confirm.ask({
      title: `Make ${label} ${next === null ? `the default (${row.defaultRequired ? "required" : "optional"})` : willRequire ? "required" : "optional"} for ${name}?`,
      description: effect,
      confirmLabel: "Save",
      onConfirm: () =>
        save.mutateAsync(
          { [row.type]: next },
          {
            onSuccess: (res) =>
              toast.success(
                res?.data?.data?.released
                  ? `Saved. ${name} can go online again.`
                  : `${label} is now ${willRequire ? "required" : "optional"} for ${name}.`,
              ),
            onError: (err) => toast.error(err, "Could not save the document rules."),
          },
        ),
    });
  }

  return (
    <Card>
      <CardHeader className="flex-row items-center gap-2 space-y-0 pb-3">
        <FileCheck2 className="h-4 w-4 text-brand-orange" />
        <h2 className="text-base font-bold">Required documents</h2>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">
          Required documents must be verified before {name} is approved, and a rejected one
          has to be replaced within 3 working days. Optional ones never block. Default:
          Aadhaar and selfie required, the rest optional.
        </p>
        <div className="divide-y divide-brand-cream/60 rounded-xl border border-brand-cream/70">
          {rows.map((row) => {
            const label = DOC_LABELS[row.type] ?? row.label ?? row.type;
            const value = row.source === "default" ? "default" : row.required ? "required" : "optional";
            return (
              <div key={row.type} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold">{label}</span>
                  <Badge variant={row.required ? "warn" : "muted"}>
                    {row.required ? "Required" : "Optional"}
                  </Badge>
                </div>
                <Select
                  value={value}
                  onValueChange={(v) => change(row, v)}
                  disabled={save.isPending}
                >
                  <SelectTrigger className="w-[190px]" aria-label={`${label} requirement`}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="default">
                      Default ({row.defaultRequired ? "required" : "optional"})
                    </SelectItem>
                    <SelectItem value="required">Required</SelectItem>
                    <SelectItem value="optional">Optional</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            );
          })}
        </div>
      </CardContent>
      {confirm.dialog}
    </Card>
  );
}

const FEE_METHOD_LABEL = {
  online: "Paid in the app",
  cash: "Cash",
  upi: "UPI",
  bank_transfer: "Bank transfer",
};

// The ₹1,000 food safety fee: unpaid riders can't go online. Paid in the app, or recorded here
// when the rider paid in cash / UPI / bank transfer (POST /admin/delivery-partners/:id/security-fee).
// Bypassing it for a trusted rider is a separate "Waived" state: no payment is recorded.
function SecurityFeePanel({ partnerId, partner }) {
  const record = useRecordSecurityFee(partnerId);
  const setWaiver = useSetSecurityFeeWaiver(partnerId);
  const confirm = useConfirm();
  const toast = useToast();
  const fee = partner.securityFee ?? {};
  const paid = fee.status === "paid";
  const waived = fee.status === "waived";
  const name = partner.fullName ?? "this partner";
  const [method, setMethod] = useState("cash");
  const [reference, setReference] = useState("");

  const askRecord = () =>
    confirm.ask({
      title: `Record ${name}'s food safety fee as paid?`,
      description: `₹1,000 paid by ${FEE_METHOD_LABEL[method].toLowerCase()}${reference.trim() ? ` (reference ${reference.trim()})` : ""}. ${name} can go online straight away. Only do this once the money has arrived.`,
      confirmLabel: "Record payment",
      onConfirm: () =>
        record.mutateAsync(
          { method, ...(reference.trim() ? { reference: reference.trim() } : {}) },
          {
            onSuccess: () => toast.success(`Fee recorded for ${name}.`),
            onError: (err) => toast.error(err, "Could not record the fee."),
          },
        ),
    });

  const askWaive = () =>
    confirm.ask({
      title: `Bypass the food safety fee for ${name}?`,
      description: `${name} will not have to pay the ₹1,000 and can go online once approved. No payment is recorded, so it will not count as money received. You can undo this later.`,
      confirmLabel: "Bypass fee",
      onConfirm: () =>
        setWaiver.mutateAsync(true, {
          onSuccess: () => toast.success(`Fee bypassed for ${name}.`),
          onError: (err) => toast.error(err, "Could not bypass the fee."),
        }),
    });

  const askUndoWaiver = () =>
    confirm.ask({
      title: `Ask ${name} for the food safety fee again?`,
      description: `The ₹1,000 will be due again. If ${name} is online they go offline, and they can't take new orders until it is paid. A delivery in progress can still be finished.`,
      confirmLabel: "Remove bypass",
      tone: "danger",
      onConfirm: () =>
        setWaiver.mutateAsync(false, {
          onSuccess: () => toast.success(`${name} has to pay the fee again.`),
          onError: (err) => toast.error(err, "Could not remove the bypass."),
        }),
    });

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
        <h2 className="flex items-center gap-2 text-base font-bold">
          <Wallet className="h-4 w-4 text-brand-orange" />
          Food safety fee
        </h2>
        <Badge variant={paid ? "ok" : waived ? "warn" : "danger"}>
          {paid ? "Paid" : waived ? "Waived" : "Unpaid"}
        </Badge>
      </CardHeader>
      <CardContent className="space-y-3">
        {paid ? (
          <p className="text-sm">
            {formatRupees((fee.amountPaise ?? 100000) / 100)} ·{" "}
            {FEE_METHOD_LABEL[fee.method] ?? fee.method} ·{" "}
            {formatDateTime(fee.paidAt)}
            {fee.reference ? ` · Ref ${fee.reference}` : ""}
            {fee.razorpayPaymentId ? ` · ${fee.razorpayPaymentId}` : ""}
          </p>
        ) : waived ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              Bypassed{fee.waivedBy?.name ? ` by ${fee.waivedBy.name}` : ""}
              {fee.waivedAt ? ` · ${formatDateTime(fee.waivedAt)}` : ""}. {name}{" "}
              can work without paying, and no payment is recorded.
            </p>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={setWaiver.isPending}
              onClick={askUndoWaiver}
            >
              Remove bypass
            </Button>
          </div>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">
              ₹1,000 not paid yet, so {name} can't go online. They can pay in the
              app, or record a cash / UPI payment here.
            </p>
            <div className="flex flex-wrap items-end gap-2">
              <div className="flex flex-col gap-1.5">
                <Label className="text-xs text-muted-foreground">Paid by</Label>
                <Select value={method} onValueChange={setMethod}>
                  <SelectTrigger className="w-[160px]" aria-label="Paid by">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cash">Cash</SelectItem>
                    <SelectItem value="upi">UPI</SelectItem>
                    <SelectItem value="bank_transfer">Bank transfer</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="fee-ref" className="text-xs text-muted-foreground">
                  Reference (optional)
                </Label>
                <Input
                  id="fee-ref"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  placeholder="Receipt no. / UTR"
                  className="w-[200px]"
                />
              </div>
              <Button
                type="button"
                size="sm"
                disabled={record.isPending}
                onClick={askRecord}
                className="bg-brand-orange text-white hover:brightness-105"
              >
                Record payment
              </Button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-brand-cream/60 pt-3">
              <p className="text-sm text-muted-foreground">
                Trusted rider? Let {name} work without paying.
              </p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={setWaiver.isPending}
                onClick={askWaive}
              >
                Bypass fee
              </Button>
            </div>
          </>
        )}
      </CardContent>
      {confirm.dialog}
    </Card>
  );
}

// PATCH /admin/delivery-partners/:id/verify — the KYC decision, separate from
// the duty `status` select in the header. `notes` is required by the server for
// anything other than an outright approval.
function VerificationPanel({ partnerId, partner }) {
  const verify = useVerifyDeliveryPartner(partnerId);
  const confirm = useConfirm();
  const toast = useToast();

  const current = partner.verificationStatus ?? "pending_documents";
  const approved = current === "approved";
  const name = partner.fullName ?? "this partner";
  // Approval needs every document required for this rider verified (the server answers 409
  // otherwise). Optional documents never block.
  const notVerified = requirementsOf(partner)
    .filter((r) => r.required)
    .filter(
      ({ type }) => (partner.documents ?? []).find((d) => d.type === type)?.status !== "verified",
    )
    .map(({ type }) => {
    const doc = (partner.documents ?? []).find((d) => d.type === type);
    return `${DOC_LABELS[type] ?? type} (${doc ? doc.status ?? "pending" : "missing"})`;
  });

  // Every KYC decision goes through a confirm; reject and resubmission also take the note
  // the server requires (shown to the partner).
  const decide = (decision, done) => (notes) =>
    verify.mutateAsync(
      { decision, notes },
      {
        onSuccess: () => toast.success(done),
        onError: (err) => toast.error(err, "Could not save the KYC decision."),
      },
    );

  const askApprove = () =>
    confirm.ask({
      title: `Approve ${name}'s KYC?`,
      description: `${name} is marked KYC-approved. Check the documents below first — the decision is logged under your name.`,
      confirmLabel: "Approve partner",
      onConfirm: decide("approve", `${name} approved.`),
    });

  const askReject = () =>
    confirm.ask({
      title: `Reject ${name}'s KYC?`,
      description: `${name} can't take deliveries. The reason is shown to the partner.`,
      requireReason: true,
      reasonLabel: "Why is this partner being rejected?",
      confirmLabel: "Reject partner",
      tone: "danger",
      onConfirm: decide("reject", `${name} rejected.`),
    });

  const askResubmission = () =>
    confirm.ask({
      title: `Ask ${name} to resubmit documents?`,
      description: `${name}'s verification goes back to the partner until they upload again. Your note is shown to them.`,
      requireReason: true,
      reasonLabel: "What needs to be resubmitted?",
      confirmLabel: "Request resubmission",
      onConfirm: decide(
        "request_resubmission",
        `Resubmission requested from ${name}.`,
      ),
    });

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
        <h2 className="flex items-center gap-2 text-base font-bold">
          <ShieldCheck className="h-4 w-4 text-brand-orange" />
          KYC Verification
        </h2>
        <Badge
          variant={PARTNER_VERIFICATION_VARIANT[current] ?? "muted"}
          className="capitalize"
        >
          {PARTNER_VERIFICATION_LABEL[current] ?? current}
        </Badge>
      </CardHeader>
      <CardContent className="space-y-3">
        {partner.verificationNotes ? (
          <p className="rounded-lg bg-brand-cream/20 px-3 py-2 text-sm">
            <span className="text-muted-foreground">Last note: </span>
            {partner.verificationNotes}
          </p>
        ) : null}

        {partner.verifiedAt ? (
          <p className="text-xs text-muted-foreground">
            Approved on {formatDate(partner.verifiedAt)}
          </p>
        ) : null}

        {verify.isError ? (
          <p className="text-sm text-brand-maroon">{verify.error.message}</p>
        ) : null}

        {!approved && notVerified.length ? (
          <p className="rounded-lg bg-status-warn-bg px-3 py-2 text-sm">
            Verify every required document before approving. Still open: {notVerified.join(", ")}.
          </p>
        ) : null}

        <div className="flex flex-wrap gap-2">
          {!approved ? (
            <Button
              type="button"
              size="sm"
              disabled={verify.isPending || notVerified.length > 0}
              title={notVerified.length ? "Verify every required document first" : undefined}
              onClick={askApprove}
              className="gap-1.5 bg-brand-orange text-white hover:brightness-105"
            >
              <CheckCircle2 className="h-4 w-4" /> Approve
            </Button>
          ) : null}
          {current !== "rejected" ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={verify.isPending}
              onClick={askReject}
              className="gap-1.5 text-brand-maroon"
            >
              <XCircle className="h-4 w-4" /> Reject
            </Button>
          ) : null}
          {current !== "resubmission_required" ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={verify.isPending}
              onClick={askResubmission}
            >
              Request resubmission
            </Button>
          ) : null}
        </div>
      </CardContent>
      {confirm.dialog}
    </Card>
  );
}

export default function PartnerDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: partner, isLoading, error } = useDeliveryPartner(id);
  const update = useUpdateDeliveryPartner(id);
  const remove = useRemoveDeliveryPartner();
  const verifyDoc = useVerifyPartnerDocument(id);
  const confirm = useConfirm();
  const toast = useToast();

  const [removeOpen, setRemoveOpen] = useState(false);
  const [editingPersonal, setEditingPersonal] = useState(false);
  const [personalForm, setPersonalForm] = useState({});
  const [editingVehicle, setEditingVehicle] = useState(false);
  const [vehicleForm, setVehicleForm] = useState({});
  const [editingBank, setEditingBank] = useState(false);
  const [bankForm, setBankForm] = useState({});

  useEffect(() => {
    if (!partner) return;
    setPersonalForm({
      fullName: partner.fullName ?? "",
      phone: partner.phone ?? "",
      emergencyPhone: partner.emergencyPhone ?? "",
      aadharNumber: partner.aadharNumber ?? "",
      panNumber: partner.panNumber ?? "",
    });
    setVehicleForm(partner.vehicle ?? {});
    setBankForm(partner.bankDetails ?? {});
  }, [partner]);

  if (isLoading) {
    return (
      <AdminLayout breadcrumb="Delivery Partners" title="Loading…">
        <p className="text-sm text-muted-foreground">
          Loading delivery partner…
        </p>
      </AdminLayout>
    );
  }
  if (error || !partner) {
    return (
      <AdminLayout breadcrumb="Delivery Partners" title="Partner not found">
        <p className="text-sm text-brand-maroon">
          {error?.message ?? "This delivery partner could not be found."}
        </p>
      </AdminLayout>
    );
  }

  const name = partner.fullName ?? "this partner";

  // Duty status: active ⇄ busy is routine, but taking a rider off the platform (suspended /
  // inactive) or bringing one back is confirmed.
  const OFF = ["suspended", "inactive"];
  function changeStatus(next) {
    if (next === partner.status) return;
    const run = () =>
      update.mutateAsync(
        { status: next },
        {
          onSuccess: () => toast.success(`${name} is now ${next}.`),
          onError: (err) => toast.error(err, "Could not change the status."),
        },
      );
    if (!OFF.includes(next) && !OFF.includes(partner.status)) {
      run().catch(() => {});
      return;
    }
    const goingOff = OFF.includes(next);
    confirm.ask({
      title: goingOff
        ? `${next === "suspended" ? "Suspend" : "Deactivate"} ${name}?`
        : `Reactivate ${name}?`,
      description: goingOff
        ? `${name} stops receiving delivery requests until you set them active again.`
        : `${name} goes from ${partner.status} to ${next} and can receive delivery requests again. You can suspend them again later.`,
      confirmLabel: goingOff
        ? next === "suspended"
          ? "Suspend partner"
          : "Deactivate partner"
        : "Reactivate partner",
      tone: goingOff ? "danger" : undefined,
      onConfirm: run,
    });
  }

  function askDocument(doc, decision) {
    const label = DOC_LABELS[doc.type] ?? doc.type;
    const verifying = decision === "verified";
    const required = isRequiredFor(partner, doc.type);
    const status = partner.verificationStatus;
    let rejectText = `${name} is told why and has to upload it again.`;
    if (!required) {
      rejectText = `${label} is optional: ${name} is only told why, and keeps working.`;
    } else if (status === "approved") {
      rejectText = `${name} is told why and keeps working, with 3 working days to upload a new ${label.toLowerCase()}. After that they go offline until they do.`;
    } else if (status === "under_review") {
      rejectText = `${name}'s application goes back to them to upload a new ${label.toLowerCase()}.`;
    }
    confirm.ask({
      title: `${verifying ? "Verify" : "Reject"} ${name}'s ${label}?`,
      description: verifying
        ? "Marks the document as verified. Check it against the partner's details first."
        : rejectText,
      requireReason: !verifying,
      reasonLabel: "Why is it rejected? The rider sees this.",
      reasonPlaceholder: "e.g. Photo is blurry, policy number not readable",
      confirmLabel: verifying ? "Verify document" : "Reject document",
      tone: verifying ? undefined : "danger",
      onConfirm: (reason) =>
        verifyDoc.mutateAsync(
          { docType: doc.type, status: decision, reason },
          {
            onSuccess: (res) => {
              const out = res?.data?.data;
              toast.success(
                verifying
                  ? `${label} verified.`
                  : out?.outcome === "deadline"
                    ? `${label} rejected. ${name} has until ${formatDateTime(out.reuploadBy)} to upload a new one.`
                    : `${label} rejected.`,
              );
            },
            onError: (err) => toast.error(err, "Could not update the document."),
          },
        ),
    });
  }

  // Payouts go to this account — confirmed with the account it will be paid to.
  function askSaveBank() {
    const last4 = String(bankForm.accountNumber ?? "").slice(-4);
    confirm.ask({
      title: `Change ${name}'s payout account?`,
      description: `Future payouts for ${name} go to ${bankForm.bankName || "the bank"} account ending ${last4 || "—"}${bankForm.ifscCode ? ` (IFSC ${bankForm.ifscCode})` : ""}${bankForm.upiId ? ` / UPI ${bankForm.upiId}` : ""}. Check it against the partner's proof first — money sent to a wrong account is hard to recover.`,
      confirmLabel: "Save bank details",
      onConfirm: () =>
        update.mutateAsync(
          { bankDetails: bankForm },
          {
            onSuccess: () => {
              setEditingBank(false);
              toast.success("Bank details saved.");
            },
            onError: (err) => toast.error(err, "Could not save the bank details."),
          },
        ),
    });
  }

  return (
    <AdminLayout
      breadcrumb="Delivery Partners > Delivery Partner Details"
      title="Delivery Partner Details"
      action={
        <div className="flex items-center gap-2">
          <Select
            value={partner.status}
            onValueChange={changeStatus}
          >
            <SelectTrigger className="w-[150px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PARTNER_STATUSES.map((s) => (
                <SelectItem key={s} value={s} className="capitalize">
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <button
            type="button"
            onClick={() => setRemoveOpen(true)}
            className="flex items-center gap-1.5 rounded-lg border border-brand-maroon/40 px-3 py-2 text-xs font-semibold text-brand-maroon hover:bg-brand-maroon/5"
          >
            <Trash2 className="h-3.5 w-3.5" /> Remove
          </button>
        </div>
      }
    >
      <Card>
        <CardContent className="flex flex-wrap items-start justify-between gap-6 p-5">
          <div className="flex items-start gap-4">
            <Avatar className="h-20 w-20">
              <AvatarFallback className="bg-brand-orange text-xl font-semibold text-white">
                {initials(partner.fullName)}
              </AvatarFallback>
            </Avatar>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-lg font-bold">{partner.fullName}</p>
                <Badge variant="warn">
                  ID: {partner._id.slice(-6).toUpperCase()}
                </Badge>
              </div>
              <p className="mt-1.5 flex items-center gap-1.5 text-sm text-muted-foreground">
                <Mail className="h-3.5 w-3.5" /> {partner.email}
              </p>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                <Phone className="h-3.5 w-3.5" /> {partner.phone}
              </p>
              <Badge
                variant={PARTNER_STATUS_VARIANT[partner.status] ?? "muted"}
                className="mt-3 capitalize"
              >
                {partner.status}
              </Badge>
            </div>
          </div>
          <div className="flex flex-col gap-2.5">
            <SummaryRow
              icon={Calendar}
              label="Joined On"
              value={formatDate(partner.joinedOn ?? partner.createdAt)}
            />
            <SummaryRow
              icon={Package}
              label="Total Deliveries"
              value={formatNumber(partner.totalDeliveries)}
            />
            <SummaryRow
              icon={Star}
              label="Average Rating"
              value={`★ ${partner.rating?.toFixed?.(1) ?? "—"}`}
            />
            {/* No lastActive/online-status field exists on the DeliveryPartner
                model or API yet — render the label with a placeholder instead
                of fabricating a timestamp. */}
            <SummaryRow icon={Clock} label="Last Active" value="—" />
          </div>
        </CardContent>
      </Card>

      <VerificationPanel partnerId={id} partner={partner} />
      <DocumentRequirementsPanel partnerId={id} partner={partner} />
      <SecurityFeePanel partnerId={id} partner={partner} />
      <PayoutDetails partnerId={id} partnerName={partner.fullName} />
      <DeliveryAssignments partnerId={id} partnerName={partner.fullName} />

      <EditableCard
        title="Personal Information"
        icon={User}
        contentClassName="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
        editing={editingPersonal}
        saving={update.isPending}
        onEdit={() => setEditingPersonal(true)}
        onCancel={() => setEditingPersonal(false)}
        onSave={() =>
          update.mutate(personalForm, {
            onSuccess: () => setEditingPersonal(false),
            onError: (err) => toast.error(err, "Could not save the personal details."),
          })
        }
        editChildren={
          <>
            <div className="space-y-1.5">
              <Label>Full Name</Label>
              <Input
                value={personalForm.fullName ?? ""}
                onChange={(e) =>
                  setPersonalForm((f) => ({ ...f, fullName: e.target.value }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label>Phone</Label>
              <Input
                value={personalForm.phone ?? ""}
                onChange={(e) =>
                  setPersonalForm((f) => ({ ...f, phone: e.target.value }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label>Emergency Phone</Label>
              <Input
                value={personalForm.emergencyPhone ?? ""}
                onChange={(e) =>
                  setPersonalForm((f) => ({
                    ...f,
                    emergencyPhone: e.target.value,
                  }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label>Aadhar Number</Label>
              <Input
                value={personalForm.aadharNumber ?? ""}
                onChange={(e) =>
                  setPersonalForm((f) => ({
                    ...f,
                    aadharNumber: e.target.value,
                  }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label>PAN Number</Label>
              <Input
                value={personalForm.panNumber ?? ""}
                onChange={(e) =>
                  setPersonalForm((f) => ({ ...f, panNumber: e.target.value }))
                }
              />
            </div>
          </>
        }
      >
        <ReadOnlyField label="Full Name" value={partner.fullName} />
        <ReadOnlyField label="Email Address" value={partner.email} />
        <ReadOnlyField label="Phone Number" value={partner.phone} />
        <ReadOnlyField
          label="Date of Birth"
          value={partner.dateOfBirth ? formatDate(partner.dateOfBirth) : "—"}
        />
        <ReadOnlyField
          label="Gender"
          value={
            partner.gender ? (
              <span className="capitalize">{partner.gender}</span>
            ) : (
              "—"
            )
          }
        />
        <ReadOnlyField label="Emergency Phone" value={partner.emergencyPhone} />
        <ReadOnlyField label="Aadhar Number" value={partner.aadharNumber} />
        <ReadOnlyField label="PAN Number" value={partner.panNumber} />
      </EditableCard>

      <EditableCard
        title="Vehicle Information"
        icon={Bike}
        contentClassName="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
        editing={editingVehicle}
        saving={update.isPending}
        onEdit={() => setEditingVehicle(true)}
        onCancel={() => setEditingVehicle(false)}
        onSave={() =>
          update.mutate(
            { vehicle: vehicleForm },
            {
              onSuccess: () => setEditingVehicle(false),
              onError: (err) => toast.error(err, "Could not save the vehicle details."),
            },
          )
        }
        editChildren={
          <>
            <div className="space-y-1.5">
              <Label>Vehicle Model</Label>
              <Input
                value={vehicleForm.model ?? ""}
                onChange={(e) =>
                  setVehicleForm((f) => ({ ...f, model: e.target.value }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label>Vehicle Number</Label>
              <Input
                value={vehicleForm.number ?? ""}
                onChange={(e) =>
                  setVehicleForm((f) => ({ ...f, number: e.target.value }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label>Vehicle Type</Label>
              <Select
                value={vehicleForm.type ?? ""}
                onValueChange={(v) =>
                  setVehicleForm((f) => ({ ...f, type: v }))
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  {VEHICLE_TYPES.map((v) => (
                    <SelectItem key={v.value} value={v.value}>
                      {v.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>RC Number</Label>
              <Input
                value={vehicleForm.rcNumber ?? ""}
                onChange={(e) =>
                  setVehicleForm((f) => ({ ...f, rcNumber: e.target.value }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label>Insurance Provider</Label>
              <Input
                value={vehicleForm.insuranceProvider ?? ""}
                onChange={(e) =>
                  setVehicleForm((f) => ({
                    ...f,
                    insuranceProvider: e.target.value,
                  }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label>Insurance Number</Label>
              <Input
                value={vehicleForm.insuranceNumber ?? ""}
                onChange={(e) =>
                  setVehicleForm((f) => ({
                    ...f,
                    insuranceNumber: e.target.value,
                  }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label>Insurance Validity</Label>
              <Input
                type="date"
                value={
                  vehicleForm.insuranceValidTill
                    ? String(vehicleForm.insuranceValidTill).slice(0, 10)
                    : ""
                }
                onChange={(e) =>
                  setVehicleForm((f) => ({
                    ...f,
                    insuranceValidTill: e.target.value,
                  }))
                }
              />
            </div>
          </>
        }
      >
        <ReadOnlyField label="Fleet" value={fleetLabel(partner.fleetType)} />
        <ReadOnlyField label="Vehicle Model" value={partner.vehicle?.model} />
        <ReadOnlyField label="Vehicle Number" value={partner.vehicle?.number} />
        <ReadOnlyField
          label="Vehicle Type"
          value={
            partner.vehicle?.type ? (
              <span className="capitalize">
                {partner.vehicle.type.replace(/_/g, " ")}
              </span>
            ) : (
              "—"
            )
          }
        />
        <ReadOnlyField label="RC Number" value={partner.vehicle?.rcNumber} />
        <ReadOnlyField
          label="Insurance Provider"
          value={partner.vehicle?.insuranceProvider}
        />
        <ReadOnlyField
          label="Insurance Number"
          value={partner.vehicle?.insuranceNumber}
        />
        <ReadOnlyField
          label="Insurance Validity"
          value={
            partner.vehicle?.insuranceValidTill
              ? formatDate(partner.vehicle.insuranceValidTill)
              : "—"
          }
        />
      </EditableCard>

      <Card>
        <CardHeader className="flex-row items-center gap-2 space-y-0 pb-3">
          <FileText className="h-4 w-4 text-brand-orange" />
          <h2 className="text-base font-bold">Document Information</h2>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {(partner.documents ?? []).map((doc) => (
            <div
              key={doc.type}
              className="rounded-xl border border-brand-cream/70 p-3"
            >
              <span
                className={`inline-block rounded-md px-2 py-0.5 text-[11px] font-bold ${
                  isImageDoc(doc)
                    ? "bg-brand-green/10 text-brand-green"
                    : "bg-brand-orange/10 text-brand-orange"
                }`}
              >
                {isImageDoc(doc) ? "IMG" : "PDF"}
              </span>
              <p className="mt-2 text-sm font-semibold">
                {DOC_LABELS[doc.type] ?? doc.type}
              </p>
              <p className="text-[11px] font-semibold text-muted-foreground">
                {isRequiredFor(partner, doc.type) ? "Required" : "Optional"}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {fileNameOf(doc.url) ?? "—"}
              </p>
              <div className="mt-2 flex items-center justify-between gap-2">
                <p className="text-xs text-muted-foreground">
                  {formatDate(doc.uploadedAt)}
                </p>
                {doc.url ? (
                  <a
                    href={doc.url}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`Open ${DOC_LABELS[doc.type] ?? doc.type}`}
                    className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-brand-cream/70 text-brand-orange hover:bg-brand-cream/20"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </a>
                ) : null}
              </div>
              <div className="mt-2 flex items-center justify-between gap-2 border-t border-brand-cream/60 pt-2">
                <Badge
                  variant={DOCUMENT_STATUS_VARIANT[doc.status] ?? "muted"}
                  className="capitalize"
                >
                  {doc.status ?? "pending"}
                </Badge>
                <div className="flex items-center gap-1">
                  {doc.status !== "verified" ? (
                    <button
                      type="button"
                      title="Mark verified"
                      disabled={verifyDoc.isPending}
                      onClick={() => askDocument(doc, "verified")}
                      className="grid h-6 w-6 place-items-center rounded-full bg-status-ok-bg text-status-ok disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                  {doc.status !== "rejected" ? (
                    <button
                      type="button"
                      title="Reject"
                      disabled={verifyDoc.isPending}
                      onClick={() => askDocument(doc, "rejected")}
                      className="grid h-6 w-6 place-items-center rounded-full bg-status-danger-bg text-brand-maroon disabled:opacity-50"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </div>
              </div>
              {doc.status === "rejected" && doc.rejectionReason ? (
                <p className="mt-1.5 text-xs text-brand-maroon">
                  Reason: {doc.rejectionReason}
                </p>
              ) : null}
              {doc.status === "rejected" && doc.reuploadBy ? (
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {new Date(doc.reuploadBy) < new Date()
                    ? "Re-upload overdue — rider is offline"
                    : `Re-upload by ${formatDateTime(doc.reuploadBy)}`}
                </p>
              ) : null}
            </div>
          ))}
          {(partner.documents ?? []).length === 0 ? (
            <p className="col-span-full py-4 text-center text-sm text-muted-foreground">
              No documents uploaded.
            </p>
          ) : null}
        </CardContent>
      </Card>

      <EditableCard
        title="Bank Details"
        icon={Landmark}
        contentClassName="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
        editing={editingBank}
        saving={update.isPending}
        onEdit={() => setEditingBank(true)}
        onCancel={() => setEditingBank(false)}
        onSave={askSaveBank}
        editChildren={
          <>
            <div className="space-y-1.5">
              <Label>Bank Name</Label>
              <Input
                value={bankForm.bankName ?? ""}
                onChange={(e) =>
                  setBankForm((f) => ({ ...f, bankName: e.target.value }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label>Account Holder Name</Label>
              <Input
                value={bankForm.accountHolderName ?? ""}
                onChange={(e) =>
                  setBankForm((f) => ({
                    ...f,
                    accountHolderName: e.target.value,
                  }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label>Account Number</Label>
              <Input
                value={bankForm.accountNumber ?? ""}
                onChange={(e) =>
                  setBankForm((f) => ({ ...f, accountNumber: e.target.value }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label>Account Type</Label>
              <Select
                value={bankForm.accountType ?? ""}
                onValueChange={(v) =>
                  setBankForm((f) => ({ ...f, accountType: v }))
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  {ACCOUNT_TYPES.map((a) => (
                    <SelectItem key={a.value} value={a.value}>
                      {a.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>IFSC Code</Label>
              <Input
                value={bankForm.ifscCode ?? ""}
                onChange={(e) =>
                  setBankForm((f) => ({ ...f, ifscCode: e.target.value }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label>Branch Name</Label>
              <Input
                value={bankForm.branchName ?? ""}
                onChange={(e) =>
                  setBankForm((f) => ({ ...f, branchName: e.target.value }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label>UPI ID</Label>
              <Input
                value={bankForm.upiId ?? ""}
                onChange={(e) =>
                  setBankForm((f) => ({ ...f, upiId: e.target.value }))
                }
              />
            </div>
          </>
        }
      >
        <ReadOnlyField
          label="Bank Name"
          value={partner.bankDetails?.bankName}
        />
        <ReadOnlyField
          label="Account Holder Name"
          value={partner.bankDetails?.accountHolderName}
        />
        <ReadOnlyField
          label="Account Number"
          value={partner.bankDetails?.accountNumber}
        />
        <ReadOnlyField
          label="Account Type"
          value={
            partner.bankDetails?.accountType ? (
              <span className="capitalize">
                {partner.bankDetails.accountType}
              </span>
            ) : (
              "—"
            )
          }
        />
        <ReadOnlyField
          label="IFSC Code"
          value={partner.bankDetails?.ifscCode}
        />
        <ReadOnlyField
          label="Branch Name"
          value={partner.bankDetails?.branchName}
        />
        <ReadOnlyField label="UPI ID" value={partner.bankDetails?.upiId} />
        {/* "Payment Preference" appears in the Figma reference but there is
            no corresponding field on the DeliveryPartner.bankDetails schema
            (server/models/DeliveryPartner.js) — intentionally omitted rather
            than showing fabricated data. */}
      </EditableCard>

      <ConfirmDialog
        open={removeOpen}
        title={`Remove ${name} permanently?`}
        description="This permanently deletes the partner record — this cannot be undone."
        confirmLabel="Remove Permanently"
        confirmVariant="destructive"
        loading={remove.isPending}
        onCancel={() => setRemoveOpen(false)}
        onConfirm={() =>
          remove.mutate(id, {
            onSuccess: () => {
              setRemoveOpen(false);
              toast.success(`${name} removed.`);
              navigate("/delivery-partners");
            },
            onError: (err) => {
              setRemoveOpen(false);
              toast.error(err, "Could not remove the partner.");
            },
          })
        }
      />
      {confirm.dialog}
    </AdminLayout>
  );
}
