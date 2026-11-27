// What the Transactions card (dashboard) and the Transactions page share: the type labels and
// icons, and how an amount reads — money in green with "+", money out in red with "−".
// Rows come from GET /api/admin/transactions (yulo_backend services/transactions.service.js).

import {
  ArrowDownLeft,
  ArrowUpRight,
  Bike,
  Briefcase,
  CreditCard,
  MessageSquareText,
  ReceiptText,
  RotateCcw,
  ShoppingBag,
  Store,
  TriangleAlert,
  UtensilsCrossed,
} from "lucide-react";

import { formatRupees } from "@/lib/format";
import { cn } from "@/lib/utils";

export const KIND_OPTIONS = [
  { value: "order_payment", label: "Order payments", icon: ShoppingBag },
  { value: "bill_payment", label: "Dine-in bills", icon: UtensilsCrossed },
  { value: "seller_plan", label: "Seller plans", icon: Store },
  { value: "sms_credits", label: "SMS credits", icon: MessageSquareText },
  { value: "job_fee", label: "Job application fees", icon: Briefcase },
  { value: "partner_fee", label: "Seller application fees", icon: Store },
  { value: "stray_payment", label: "Unmatched payments", icon: TriangleAlert },
  { value: "refund", label: "Refunds", icon: RotateCcw },
  { value: "restaurant_payout", label: "Restaurant payouts", icon: CreditCard },
  { value: "rider_payout", label: "Rider payouts", icon: Bike },
];
const ICONS = Object.fromEntries(KIND_OPTIONS.map((k) => [k.value, k.icon]));

// Who holds the money — counter and cash-on-delivery payments never pass through Yulo.
export const CHANNEL_LABEL = {
  online: "Online · Razorpay",
  manual: "Paid to Yulo directly",
  bank: "Bank transfer",
  counter: "At restaurant counter",
  cod: "Cash to rider",
};
const METHOD_LABEL = { cash: "Cash", upi: "UPI", card: "Card", neft: "NEFT", cheque: "Cheque", other: "Other" };

export function methodText(t) {
  const channel = CHANNEL_LABEL[t.channel] ?? t.channel;
  const method = METHOD_LABEL[t.method];
  return method && t.channel !== "online" ? `${channel} · ${method}` : channel;
}

export const paiseToRupees = (p) => formatRupees((p ?? 0) / 100);

export function KindIcon({ kind, direction, className }) {
  const Icon = ICONS[kind] ?? (direction === "out" ? ArrowUpRight : ArrowDownLeft);
  return (
    <span
      className={cn(
        "grid h-8 w-8 shrink-0 place-items-center rounded-[10px]",
        direction === "out" ? "bg-brand-maroon/10 text-brand-maroon" : "bg-brand-green/10 text-brand-green",
        className,
      )}
    >
      <Icon className="h-4 w-4" aria-hidden />
    </span>
  );
}

export function Amount({ t, className }) {
  const out = t.direction === "out";
  // Counter and cash-on-delivery money is real but never reached Yulo — shown muted.
  const direct = !out && (t.channel === "counter" || t.channel === "cod");
  return (
    <span
      className={cn(
        "whitespace-nowrap font-semibold tabular-nums",
        out ? "text-brand-maroon" : direct ? "text-brand-ink2" : "text-brand-green",
        className,
      )}
    >
      {out ? "−" : "+"}
      {paiseToRupees(t.amountPaise)}
    </span>
  );
}
