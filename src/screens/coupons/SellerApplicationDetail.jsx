// One "Choose your business" application: the business and owner details, their questions, the
// form-fee payment, and the partnerships team's status and notes.

import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Phone } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/admin/Toaster";
import { FollowUpCard, SamePhoneCard } from "@/components/admin/ApplicationFollowUp";
import { useConfirm } from "@/components/admin/useConfirm";
import { useApplicationFollowUp } from "@/hooks/admin/useApplicationFollowUp";
import {
  useAddPartnerApplicationNote,
  usePartnerApplication,
  useSetPartnerApplicationStatus,
  useSetPartnerApplicationReference,
} from "@/hooks/admin/usePartnerApplications";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { PARTNER_STATUSES, partnerStatus } from "@/lib/jobApplications";
import { useAdminAuth } from "@/context/AdminAuthContext";
import { Input } from "@/components/ui/input";
import AdminLayout from "../AdminLayout";

function Row({ label, children }) {
  return (
    <div className="grid grid-cols-[150px_1fr] gap-3 py-2 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words font-medium">{children ?? "—"}</dd>
    </div>
  );
}

const PhoneLink = ({ number }) =>
  number ? (
    <a href={`tel:+91${number}`} className="inline-flex items-center gap-1.5 hover:text-brand-orange">
      <Phone className="h-3.5 w-3.5" /> {number}
    </a>
  ) : null;

// Who referred the business: the employee ID of a Yulo team member (Team & roles). The applicant
// may have typed it; the super admin can add, change or remove it. Team accounts only see it.
function ReferenceCard({ app, toast }) {
  const { user } = useAdminAuth();
  const isSuper = user?.role === "admin";
  const save = useSetPartnerApplicationReference(app._id);
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(app.referenceId ?? "");
  const [error, setError] = useState(null);
  useEffect(() => setValue(app.referenceId ?? ""), [app.referenceId]);

  async function submit(e) {
    e.preventDefault();
    setError(null);
    const code = value.trim().toUpperCase();
    try {
      await save.mutateAsync(code || null);
      toast.success(code ? "Reference ID saved." : "Reference ID removed.");
      setEditing(false);
    } catch (err) {
      setError(err?.details?.fieldErrors?.referenceId?.[0] ?? err.message);
    }
  }

  return (
    <div className="flex flex-col gap-2 text-sm">
      {editing ? (
        <form onSubmit={submit} className="flex flex-col gap-2">
          <Input
            aria-label="Reference ID"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            maxLength={20}
            placeholder="Employee ID, e.g. YS001"
            className="uppercase"
            autoFocus
          />
          {error ? <p role="alert" className="text-xs text-brand-maroon">{error}</p> : null}
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={save.isPending}>{save.isPending ? "Saving…" : "Save"}</Button>
            <Button type="button" size="sm" variant="outline" onClick={() => { setEditing(false); setValue(app.referenceId ?? ""); setError(null); }}>
              Cancel
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">Leave it empty and save to remove it.</p>
        </form>
      ) : (
        <>
          {app.referenceId ? (
            <div>
              <p className="font-mono text-base font-semibold">{app.referenceId}</p>
              <p className="text-muted-foreground">
                {app.referredBy ? app.referredBy.name : "No team member has this employee ID now"}
                {app.referenceSetBy === "admin" ? " · added by super admin" : app.referenceSetBy === "applicant" ? " · given by the applicant" : ""}
              </p>
            </div>
          ) : (
            <p className="text-muted-foreground">No Reference ID.</p>
          )}
          {isSuper ? (
            <Button type="button" size="sm" variant="outline" className="self-start" onClick={() => setEditing(true)}>
              {app.referenceId ? "Change" : "Add Reference ID"}
            </Button>
          ) : null}
        </>
      )}
    </div>
  );
}

export default function SellerApplicationDetail() {
  const { id } = useParams();
  const toast = useToast();
  const navigate = useNavigate();
  const followUp = useApplicationFollowUp("partner-applications");
  const confirm = useConfirm();
  const { data: app, isLoading, error } = usePartnerApplication(id);
  const setStatus = useSetPartnerApplicationStatus(id);
  const addNote = useAddPartnerApplicationNote(id);
  const [nextStatus, setNextStatus] = useState("");
  const [statusNote, setStatusNote] = useState("");
  const [note, setNote] = useState("");

  useEffect(() => {
    if (app) setNextStatus(app.status === "pending_payment" ? "" : app.status);
  }, [app?.status]); // eslint-disable-line react-hooks/exhaustive-deps

  if (isLoading) {
    return (
      <AdminLayout breadcrumb="Seller Applications" title="Loading…">
        <p className="text-sm text-muted-foreground">Loading application…</p>
      </AdminLayout>
    );
  }
  if (error || !app) {
    return (
      <AdminLayout breadcrumb="Seller Applications" title="Application not found">
        <p className="text-sm text-brand-maroon">{error?.message ?? "This application could not be found."}</p>
      </AdminLayout>
    );
  }

  const status = partnerStatus(app.status);
  const paid = app.payment?.status === "paid";

  async function saveStatus(e) {
    e.preventDefault();
    if (!nextStatus) return;
    try {
      await setStatus.mutateAsync({ status: nextStatus, ...(statusNote.trim() ? { note: statusNote.trim() } : null) });
      setStatusNote("");
      toast.success(`Marked ${partnerStatus(nextStatus).label.toLowerCase()}.`);
    } catch (err) {
      toast.error(err, "Could not update the status.");
    }
  }

  async function saveNote(e) {
    e.preventDefault();
    if (!note.trim()) return;
    try {
      await addNote.mutateAsync(note.trim());
      setNote("");
    } catch (err) {
      toast.error(err, "Could not add the note.");
    }
  }

  return (
    <AdminLayout
      breadcrumb="Seller Applications"
      title={app.businessName}
      subtitle={`${app.applicationNumber ?? "Not submitted"} · ${app.categoryLabel} · ${app.city}`}
      action={
        <Badge variant={status.variant} className="px-3 py-1 text-sm">
          {status.label}
        </Badge>
      }
    >
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="flex flex-col gap-6">
          <SamePhoneCard app={app} basePath="/partner-applications" />
          <Card>
            <CardHeader className="pb-2">
              <h2 className="font-semibold">Business details</h2>
            </CardHeader>
            <CardContent>
              <dl className="divide-y divide-brand-cream/60">
                <Row label="Business name">{app.businessName}</Row>
                <Row label="Category">{app.categoryLabel}</Row>
                <Row label="Address">
                  <span className="whitespace-pre-line">{app.address}</span>
                </Row>
                <Row label="City">{app.city}</Row>
                <Row label="State">{app.state ?? "—"}</Row>
                <Row label="GST number">{app.hasGst ? (app.gstNumber ?? "Yes, has GST (number not given)") : "No GST"}</Row>
                <Row label="Employees">{app.employees}</Row>
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <h2 className="font-semibold">Owner</h2>
            </CardHeader>
            <CardContent>
              <dl className="divide-y divide-brand-cream/60">
                <Row label="Owner name">{app.ownerName}</Row>
                <Row label="Contact number">
                  <PhoneLink number={app.phone} />
                </Row>
                <Row label="Alternate number">
                  <PhoneLink number={app.alternatePhone} />
                </Row>
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <h2 className="font-semibold">Their questions</h2>
            </CardHeader>
            <CardContent>
              {app.questions ? (
                <p className="whitespace-pre-line text-sm">{app.questions}</p>
              ) : (
                <p className="text-sm text-muted-foreground">No questions asked.</p>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader className="pb-2">
              <h2 className="font-semibold">Reference</h2>
            </CardHeader>
            <CardContent>
              <ReferenceCard app={app} toast={toast} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <h2 className="font-semibold">Follow-up</h2>
            </CardHeader>
            <CardContent>
              <FollowUpCard
                app={app}
                followUp={followUp}
                toast={toast}
                confirm={confirm}
                name={`${app.businessName}'s application`}
                onDeleted={() => navigate("/partner-applications")}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <h2 className="font-semibold">Status</h2>
            </CardHeader>
            <CardContent>
              {paid ? (
                <form onSubmit={saveStatus} className="flex flex-col gap-3">
                  <div className="grid grid-cols-2 gap-2">
                    {PARTNER_STATUSES.map((s) => (
                      <button
                        key={s.key}
                        type="button"
                        onClick={() => setNextStatus(s.key)}
                        aria-pressed={nextStatus === s.key}
                        className={cn(
                          "rounded-lg border px-3 py-2 text-sm font-medium transition",
                          nextStatus === s.key ? "border-brand-orange bg-brand-orange text-white" : "border-brand-cream bg-white hover:bg-brand-cream/40",
                        )}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                  <Textarea
                    value={statusNote}
                    onChange={(e) => setStatusNote(e.target.value)}
                    maxLength={1000}
                    placeholder="Note with this change (optional)"
                    rows={2}
                  />
                  <Button
                    type="submit"
                    disabled={setStatus.isPending || !nextStatus || (nextStatus === app.status && !statusNote.trim())}
                  >
                    {setStatus.isPending ? "Saving…" : "Update status"}
                  </Button>
                  {app.statusChangedAt ? (
                    <p className="text-xs text-muted-foreground">Last changed {formatDateTime(app.statusChangedAt)}</p>
                  ) : null}
                </form>
              ) : (
                <p className="text-sm text-muted-foreground">
                  The form fee hasn&rsquo;t been paid, so this application was never submitted.
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <h2 className="font-semibold">Form fee</h2>
            </CardHeader>
            <CardContent>
              <dl className="divide-y divide-brand-cream/60">
                <Row label="Amount">₹{Math.round((app.payment?.amountPaise ?? 0) / 100).toLocaleString("en-IN")}</Row>
                <Row label="Status">
                  <Badge variant={paid ? "ok" : "muted"}>{paid ? "Paid" : "Unpaid"}</Badge>
                </Row>
                {paid ? (
                  <>
                    <Row label="Paid on">{formatDateTime(app.payment.paidAt)}</Row>
                    <Row label="Razorpay ID">
                      <span className="font-mono text-xs">{app.payment.razorpayPaymentId ?? "—"}</span>
                    </Row>
                  </>
                ) : null}
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <h2 className="font-semibold">Notes</h2>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <form onSubmit={saveNote} className="flex flex-col gap-2">
                <Textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  maxLength={1000}
                  placeholder="Add a note for the partnerships team"
                  rows={2}
                />
                <Button type="submit" variant="outline" disabled={addNote.isPending || !note.trim()}>
                  {addNote.isPending ? "Adding…" : "Add note"}
                </Button>
              </form>
              {app.notes.length ? (
                <ul className="flex flex-col gap-3">
                  {app.notes.map((n) => (
                    <li key={n._id} className="rounded-lg bg-brand-surface px-3 py-2 text-sm">
                      <p className="whitespace-pre-line">{n.text}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {formatDateTime(n.at)}
                        {n.status ? ` · marked ${partnerStatus(n.status).label.toLowerCase()}` : ""}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">No notes yet.</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
      {confirm.dialog}
    </AdminLayout>
  );
}
