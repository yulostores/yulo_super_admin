// The super admin's follow-up controls on careers entries (job and seller applications):
//
//   CallButton        dials the number and marks the entry called — green once called
//   InterestToggle    Interested (blue) / Not interested (red); tapping the chosen one clears it
//   FollowUpFilters   Called / Not called and Interested / Not interested / Not set
//   DeleteButton      only for an entry whose ₹100 fee is unpaid
//
// Every control stops the click from reaching the table row (which opens the entry).

import { Phone, PhoneCall, Trash2 } from "lucide-react";

import { cn } from "@/lib/utils";

const stop = (e) => e.stopPropagation();

export function CallButton({ phone, called, calledAt, onCall, busy, size = "sm" }) {
  return (
    <a
      href={`tel:+91${phone}`}
      onClick={(e) => {
        stop(e);
        onCall();
      }}
      title={called && calledAt ? `Called ${new Date(calledAt).toLocaleString("en-IN")}` : "Call and mark as called"}
      aria-label={called ? `Called ${phone} — call again` : `Call ${phone}`}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-lg border font-semibold transition",
        size === "sm" ? "px-2.5 py-1 text-xs" : "px-3.5 py-2 text-sm",
        called
          ? "border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700"
          : "border-brand-cream bg-white text-brand-ink2 hover:border-emerald-600 hover:text-emerald-700",
        busy && "pointer-events-none opacity-60",
      )}
    >
      {called ? <PhoneCall className="h-3.5 w-3.5" /> : <Phone className="h-3.5 w-3.5" />}
      {called ? "Called" : "Call"}
    </a>
  );
}

const INTEREST = [
  { key: "interested", label: "Interested", on: "border-blue-600 bg-blue-600 text-white", off: "hover:border-blue-600 hover:text-blue-700" },
  { key: "not_interested", label: "Not interested", on: "border-red-600 bg-red-600 text-white", off: "hover:border-red-600 hover:text-red-700" },
];

export function InterestToggle({ value, onChange, busy, size = "sm" }) {
  return (
    <div className="inline-flex gap-1" role="group" aria-label="Interest" onClick={stop}>
      {INTEREST.map((o) => {
        const on = value === o.key;
        return (
          <button
            key={o.key}
            type="button"
            aria-pressed={on}
            disabled={busy}
            onClick={() => onChange(on ? null : o.key)}
            className={cn(
              "whitespace-nowrap rounded-lg border font-semibold transition disabled:opacity-60",
              size === "sm" ? "px-2 py-1 text-xs" : "px-3 py-2 text-sm",
              on ? o.on : cn("border-brand-cream bg-white text-brand-ink2", o.off),
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

const selectClass = "h-9 rounded-lg border border-input bg-white px-2 text-sm text-foreground";

export function FollowUpFilters({ called, interest, onChange }) {
  return (
    <>
      <select aria-label="Called" value={called} onChange={(e) => onChange("called", e.target.value)} className={selectClass}>
        <option value="">Called or not</option>
        <option value="yes">Called</option>
        <option value="no">Not called</option>
      </select>
      <select aria-label="Interest" value={interest} onChange={(e) => onChange("interest", e.target.value)} className={selectClass}>
        <option value="">Any interest</option>
        <option value="interested">Interested</option>
        <option value="not_interested">Not interested</option>
        <option value="none">Not marked</option>
      </select>
    </>
  );
}

export function DeleteButton({ onDelete, label = "Delete", size = "sm" }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        stop(e);
        onDelete();
      }}
      aria-label={label}
      title="Delete (fee unpaid)"
      className={cn(
        "inline-flex items-center gap-1 rounded-lg border border-brand-cream bg-white font-semibold text-brand-maroon transition hover:border-red-600 hover:bg-red-50",
        size === "sm" ? "px-2 py-1 text-xs" : "px-3.5 py-2 text-sm",
      )}
    >
      <Trash2 className="h-3.5 w-3.5" />
      {size === "sm" ? null : label}
    </button>
  );
}

// The follow-up card on an entry's own page: call, interest, when it came in, and delete (unpaid).
export function FollowUpCard({ app, followUp, toast, confirm, name, onDeleted }) {
  const fmt = (v) => (v ? new Date(v).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—");
  return (
    <div className="flex flex-col gap-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <CallButton
          size="md"
          phone={app.phone}
          called={app.called}
          calledAt={app.calledAt}
          busy={followUp.call.isPending}
          onCall={() => followUp.call.mutate({ id: app._id }, { onError: (err) => toast.error(err, "Could not mark as called.") })}
        />
        {app.called ? (
          <button
            type="button"
            onClick={() => followUp.call.mutate({ id: app._id, called: false }, { onError: (err) => toast.error(err, "Could not save.") })}
            className="text-xs font-semibold text-muted-foreground underline-offset-2 hover:underline"
          >
            Mark not called
          </button>
        ) : null}
      </div>
      {app.called ? <p className="text-xs text-muted-foreground">Called on {fmt(app.calledAt)}</p> : null}
      <InterestToggle
        size="md"
        value={app.interest}
        busy={followUp.interest.isPending}
        onChange={(interest) => followUp.interest.mutate({ id: app._id, interest }, { onError: (err) => toast.error(err, "Could not save.") })}
      />
      <dl className="grid grid-cols-[110px_1fr] gap-y-1 text-xs">
        <dt className="text-muted-foreground">Applied</dt>
        <dd className="font-medium">{fmt(app.createdAt)}</dd>
        <dt className="text-muted-foreground">Fee paid</dt>
        <dd className="font-medium">{app.paid ? fmt(app.submittedAt) : "Not paid"}</dd>
      </dl>
      {!app.paid ? (
        <div>
          <DeleteButton
            size="md"
            label="Delete application"
            onDelete={() =>
              confirm.ask({
                title: `Delete ${name}?`,
                description: "This entry hasn't paid the ₹100 form fee. It will be removed from the list. If they pay later anyway, it comes back as a paid application.",
                confirmLabel: "Delete",
                tone: "danger",
                onConfirm: () =>
                  followUp.remove.mutateAsync(
                    { id: app._id },
                    { onSuccess: () => { toast.success("Application deleted."); onDeleted(); }, onError: (err) => toast.error(err, "Could not delete.") },
                  ),
              })
            }
          />
        </div>
      ) : null}
    </div>
  );
}
