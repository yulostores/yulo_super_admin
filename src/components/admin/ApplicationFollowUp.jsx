// The super admin's follow-up controls on careers entries (job and seller applications):
//
//   CallButton        Call / Called (green): a record that the applicant was called — it doesn't
//                     dial; each click switches it
//   MarkButton        Mark / Marked (amber), job applications only; each click switches it
//   InterestToggle    Interested (blue) / Not interested (red); tapping the chosen one clears it
//   FollowUpFilters   Called / Not called, Marked / Not marked (jobs) and Interested / Not interested / Not set
//   DeleteButton      only for an entry whose ₹100 fee is unpaid
//
// Every control stops the click from reaching the table row (which opens the entry).

import { Bookmark, BookmarkCheck, Phone, PhoneCall, Trash2 } from "lucide-react";

import { cn } from "@/lib/utils";

const stop = (e) => e.stopPropagation();

// One on/off follow-up flag as a button: the colour shows it's on, each click switches it.
function FlagButton({ on: value, onToggle, busy, size, onClass, offClass, IconOn, IconOff, labelOn, labelOff, title, ariaLabel }) {
  const on = Boolean(value);
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={(e) => {
        stop(e);
        onToggle(!on);
      }}
      disabled={busy}
      title={title}
      aria-label={ariaLabel}
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border font-semibold transition disabled:opacity-60",
        size === "sm" ? "px-2.5 py-1 text-xs" : "px-3.5 py-2 text-sm",
        on ? onClass : cn("border-brand-cream bg-white text-brand-ink2", offClass),
      )}
    >
      {on ? <IconOn className="h-3.5 w-3.5" /> : <IconOff className="h-3.5 w-3.5" />}
      {on ? labelOn : labelOff}
    </button>
  );
}

const when = (at) => (at ? new Date(at).toLocaleString("en-IN") : "");

/** Call / Called — only records the call (it doesn't dial). `onToggle(next)`. */
export function CallButton({ called, calledAt, onToggle, busy, size = "sm" }) {
  return (
    <FlagButton
      on={called}
      onToggle={onToggle}
      busy={busy}
      size={size}
      onClass="border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700"
      offClass="hover:border-emerald-600 hover:text-emerald-700"
      IconOn={PhoneCall}
      IconOff={Phone}
      labelOn="Called"
      labelOff="Call"
      title={called ? `Called ${when(calledAt)} — click to mark not called` : "Mark as called"}
      ariaLabel={called ? "Called — mark as not called" : "Mark as called"}
    />
  );
}

/** Mark / Marked — job applications only. `onToggle(next)`. */
export function MarkButton({ marked, markedAt, onToggle, busy, size = "sm" }) {
  return (
    <FlagButton
      on={marked}
      onToggle={onToggle}
      busy={busy}
      size={size}
      onClass="border-amber-500 bg-amber-500 text-white hover:bg-amber-600"
      offClass="hover:border-amber-500 hover:text-amber-700"
      IconOn={BookmarkCheck}
      IconOff={Bookmark}
      labelOn="Marked"
      labelOff="Mark"
      title={marked ? `Marked ${when(markedAt)} — click to unmark` : "Mark this application"}
      ariaLabel={marked ? "Marked — unmark" : "Mark"}
    />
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

// `marked` (job applications only): pass it to show the Marked filter.
export function FollowUpFilters({ called, marked, interest, onChange }) {
  return (
    <>
      <select aria-label="Called" value={called} onChange={(e) => onChange("called", e.target.value)} className={selectClass}>
        <option value="">Called or not</option>
        <option value="yes">Called</option>
        <option value="no">Not called</option>
      </select>
      {marked !== undefined ? (
        <select aria-label="Marked" value={marked} onChange={(e) => onChange("marked", e.target.value)} className={selectClass}>
          <option value="">Marked or not</option>
          <option value="yes">Marked</option>
          <option value="no">Not marked</option>
        </select>
      ) : null}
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

// The follow-up card on an entry's own page: call, mark (`withMark`, job applications), interest,
// when it came in, and delete (unpaid).
export function FollowUpCard({ app, followUp, toast, confirm, name, onDeleted, withMark = false }) {
  const fmt = (v) => (v ? new Date(v).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—");
  return (
    <div className="flex flex-col gap-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <CallButton
          size="md"
          called={app.called}
          calledAt={app.calledAt}
          busy={followUp.call.isPending}
          onToggle={(called) => followUp.call.mutate({ id: app._id, called }, { onError: (err) => toast.error(err, "Could not save.") })}
        />
        {withMark ? (
          <MarkButton
            size="md"
            marked={app.marked}
            markedAt={app.markedAt}
            busy={followUp.mark.isPending}
            onToggle={(marked) => followUp.mark.mutate({ id: app._id, marked }, { onError: (err) => toast.error(err, "Could not save.") })}
          />
        ) : null}
      </div>
      {app.called ? <p className="text-xs text-muted-foreground">Called on {fmt(app.calledAt)}</p> : null}
      {withMark && app.marked ? <p className="text-xs text-muted-foreground">Marked on {fmt(app.markedAt)}</p> : null}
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
