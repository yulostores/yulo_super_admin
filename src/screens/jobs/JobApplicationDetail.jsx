// One careers-portal application: the applicant's details (date of birth with their age), the
// position, salary and optional information, the PDF resume, the form-fee payment, and the hiring
// team's status and notes.

import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Download, FileText, Loader2, Phone, X } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/admin/Toaster";
import { FollowUpCard, SamePhoneCard } from "@/components/admin/ApplicationFollowUp";
import { useConfirm } from "@/components/admin/useConfirm";
import { useApplicationFollowUp } from "@/hooks/admin/useApplicationFollowUp";
import {
  useAddJobApplicationNote,
  useJobApplication,
  useSetJobApplicationStatus,
} from "@/hooks/admin/useJobApplications";
import { adminApi } from "@/api/admin.api";
import { saveBlob } from "@/lib/download";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  GENDER_LABEL,
  JOB_STATUSES,
  calendarDate,
  jobStatus,
  salaryRange,
} from "@/lib/jobApplications";
import AdminLayout from "../AdminLayout";
import { useCanDownload } from "@/context/AdminAuthContext";

function Row({ label, children }) {
  return (
    <div className="grid grid-cols-[150px_1fr] gap-3 py-2 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words font-medium">{children ?? "—"}</dd>
    </div>
  );
}

const rupees = (n) =>
  n == null ? null : `₹${Number(n).toLocaleString("en-IN")}`;

// The resume, fetched through the API as a Blob and shown from an object URL — the storage URL
// is never sent to the browser (see components/admin/DocumentViewer.jsx for why).
function ResumeViewer({ id, resume, onClose }) {
  const canDownload = useCanDownload();
  const [state, setState] = useState({ url: null, blob: null, error: null });
  useEffect(() => {
    let url = null;
    let cancelled = false;
    adminApi
      .getJobApplicationResume(id)
      .then((blob) => {
        if (cancelled) return;
        url = URL.createObjectURL(
          new Blob([blob], { type: "application/pdf" }),
        );
        setState({ url, blob, error: null });
      })
      .catch((err) => {
        if (!cancelled) setState({ url: null, blob: null, error: err });
      });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [id]);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-black/70 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Resume"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="mx-auto flex h-full w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-brand-cream/60 px-4 py-3">
          <p className="truncate text-sm font-semibold">{resume.name}</p>
          <div className="flex items-center gap-2">
            {canDownload ? (
            <Button
              size="sm"
              variant="outline"
              disabled={!state.blob}
              onClick={() => saveBlob(state.blob, resume.name || "resume.pdf")}
            >
              <Download /> Download
            </Button>
            ) : null}
            <Button
              size="icon"
              variant="ghost"
              onClick={onClose}
              aria-label="Close"
            >
              <X />
            </Button>
          </div>
        </div>
        <div className="flex min-h-0 flex-1 items-center justify-center bg-brand-surface">
          {state.url ? (
            <iframe
              title="Resume"
              // Team accounts view only: the browser's PDF toolbar (with its save button) is hidden.
              src={canDownload ? state.url : `${state.url}#toolbar=0`}
              className="h-full w-full"
            />
          ) : state.error ? (
            <p className="px-6 text-center text-sm text-brand-maroon">
              {state.error.code
                ? state.error.message
                : "Sorry, the resume could not be opened right now. Please try again."}
            </p>
          ) : (
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          )}
        </div>
      </div>
    </div>
  );
}

export default function JobApplicationDetail() {
  const { id } = useParams();
  const toast = useToast();
  const navigate = useNavigate();
  const followUp = useApplicationFollowUp("job-applications");
  const confirm = useConfirm();
  const { data: app, isLoading, error } = useJobApplication(id);
  const setStatus = useSetJobApplicationStatus(id);
  const addNote = useAddJobApplicationNote(id);
  const [nextStatus, setNextStatus] = useState("");
  const [statusNote, setStatusNote] = useState("");
  const [note, setNote] = useState("");
  const [viewing, setViewing] = useState(false);

  useEffect(() => {
    if (app) setNextStatus(app.status === "pending_payment" ? "" : app.status);
  }, [app?.status]); // eslint-disable-line react-hooks/exhaustive-deps

  if (isLoading) {
    return (
      <AdminLayout breadcrumb="Job Applications" title="Loading…">
        <p className="text-sm text-muted-foreground">Loading application…</p>
      </AdminLayout>
    );
  }
  if (error || !app) {
    return (
      <AdminLayout breadcrumb="Job Applications" title="Application not found">
        <p className="text-sm text-brand-maroon">
          {error?.message ?? "This application could not be found."}
        </p>
      </AdminLayout>
    );
  }

  const status = jobStatus(app.status);
  const paid = app.payment?.status === "paid";

  async function saveStatus(e) {
    e.preventDefault();
    if (!nextStatus) return;
    try {
      await setStatus.mutateAsync({
        status: nextStatus,
        ...(statusNote.trim() ? { note: statusNote.trim() } : null),
      });
      setStatusNote("");
      toast.success(`Marked ${jobStatus(nextStatus).label.toLowerCase()}.`);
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
      breadcrumb="Job Applications"
      title={app.fullName}
      subtitle={`${app.applicationNumber ?? "Not submitted"} · ${app.roleLabel} (${app.departmentLabel})`}
      action={
        <Badge variant={status.variant} className="px-3 py-1 text-sm">
          {status.label}
        </Badge>
      }
    >
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="flex flex-col gap-6">
          <SamePhoneCard app={app} basePath="/job-applications" />
          <Card>
            <CardHeader className="pb-2">
              <h2 className="font-semibold">Personal details</h2>
            </CardHeader>
            <CardContent>
              <dl className="divide-y divide-brand-cream/60">
                <Row label="Full name">{app.fullName}</Row>
                <Row label="Mobile">
                  <a
                    href={`tel:+91${app.phone}`}
                    className="inline-flex items-center gap-1.5 hover:text-brand-orange"
                  >
                    <Phone className="h-3.5 w-3.5" /> {app.phone}
                  </a>
                </Row>
                <Row label="Alternate mobile">
                  {app.alternatePhone ? (
                    <a
                      href={`tel:+91${app.alternatePhone}`}
                      className="hover:text-brand-orange"
                    >
                      {app.alternatePhone}
                    </a>
                  ) : null}
                </Row>
                <Row label="Date of birth">
                  {calendarDate(app.dateOfBirth)}
                  <span className="ml-2 rounded-full bg-brand-cream/60 px-2 py-0.5 text-xs font-semibold">
                    Age {app.age}
                  </span>
                </Row>
                <Row label="Gender">
                  {GENDER_LABEL[app.gender] ?? app.gender}
                </Row>
                <Row label="City">{app.city}</Row>
                <Row label="State">{app.state ?? "—"}</Row>
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <h2 className="font-semibold">Position & salary</h2>
            </CardHeader>
            <CardContent>
              <dl className="divide-y divide-brand-cream/60">
                <Row label="Position">{app.departmentLabel}</Row>
                <Row label="Role">{app.roleLabel}</Row>
                <Row label="Expected salary">
                  {salaryRange(app.expectedSalaryMin, app.expectedSalaryMax)}{" "}
                  <span className="font-normal text-muted-foreground">
                    / month
                  </span>
                </Row>
                <Row label="Current salary">
                  {app.currentSalary != null ? (
                    <>
                      {rupees(app.currentSalary)}{" "}
                      <span className="font-normal text-muted-foreground">
                        / month
                      </span>
                    </>
                  ) : (
                    "Not employed / not given"
                  )}
                </Row>
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <h2 className="font-semibold">Optional information</h2>
            </CardHeader>
            <CardContent>
              <dl className="divide-y divide-brand-cream/60">
                <Row label="Available from">
                  {app.availableFrom ? calendarDate(app.availableFrom) : null}
                </Row>
                <Row label="Education">{app.educationLabel}</Row>
                <Row label="Experience">
                  {app.experienceYears != null
                    ? `${app.experienceYears} years`
                    : null}
                </Row>
                <Row label="Experience details">
                  {app.experience ? (
                    <span className="whitespace-pre-line font-normal">
                      {app.experience}
                    </span>
                  ) : null}
                </Row>
                <Row label="Resume / CV">
                  {app.resume ? (
                    <button
                      type="button"
                      onClick={() => setViewing(true)}
                      className="inline-flex items-center gap-1.5 text-brand-orange hover:underline"
                    >
                      <FileText className="h-4 w-4" /> {app.resume.name}
                    </button>
                  ) : (
                    "Not uploaded"
                  )}
                </Row>
              </dl>
            </CardContent>
          </Card>
        </div>

        <div className="flex flex-col gap-6">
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
                name={`${app.fullName}'s application`}
                onDeleted={() => navigate("/job-applications")}
                withMark
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <h2 className="font-semibold">Hiring status</h2>
            </CardHeader>
            <CardContent>
              {paid ? (
                <form onSubmit={saveStatus} className="flex flex-col gap-3">
                  <div className="grid grid-cols-2 gap-2">
                    {JOB_STATUSES.map((s) => (
                      <button
                        key={s.key}
                        type="button"
                        onClick={() => setNextStatus(s.key)}
                        aria-pressed={nextStatus === s.key}
                        className={cn(
                          "rounded-lg border px-3 py-2 text-sm font-medium transition",
                          nextStatus === s.key
                            ? "border-brand-orange bg-brand-orange text-white"
                            : "border-brand-cream bg-white hover:bg-brand-cream/40",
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
                    disabled={
                      setStatus.isPending ||
                      !nextStatus ||
                      (nextStatus === app.status && !statusNote.trim())
                    }
                  >
                    {setStatus.isPending ? "Saving…" : "Update status"}
                  </Button>
                  {app.statusChangedAt ? (
                    <p className="text-xs text-muted-foreground">
                      Last changed {formatDateTime(app.statusChangedAt)}
                    </p>
                  ) : null}
                </form>
              ) : (
                <p className="text-sm text-muted-foreground">
                  The applicant hasn&rsquo;t paid the form fee, so this
                  application was never submitted.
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
                <Row label="Amount">
                  {rupees((app.payment?.amountPaise ?? 0) / 100)}
                </Row>
                <Row label="Status">
                  <Badge variant={paid ? "ok" : "muted"}>
                    {paid ? "Paid" : "Unpaid"}
                  </Badge>
                </Row>
                {paid ? (
                  <>
                    <Row label="Paid on">
                      {formatDateTime(app.payment.paidAt)}
                    </Row>
                    <Row label="Razorpay ID">
                      <span className="font-mono text-xs">
                        {app.payment.razorpayPaymentId ?? "—"}
                      </span>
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
                  placeholder="Add a note for the hiring team"
                  rows={2}
                />
                <Button
                  type="submit"
                  variant="outline"
                  disabled={addNote.isPending || !note.trim()}
                >
                  {addNote.isPending ? "Adding…" : "Add note"}
                </Button>
              </form>
              {app.notes.length ? (
                <ul className="flex flex-col gap-3">
                  {app.notes.map((n) => (
                    <li
                      key={n._id}
                      className="rounded-lg bg-brand-surface px-3 py-2 text-sm"
                    >
                      <p className="whitespace-pre-line">{n.text}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {formatDateTime(n.at)}
                        {n.status
                          ? ` · marked ${jobStatus(n.status).label.toLowerCase()}`
                          : ""}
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
      {viewing && app.resume ? (
        <ResumeViewer
          id={id}
          resume={app.resume}
          onClose={() => setViewing(false)}
        />
      ) : null}
    </AdminLayout>
  );
}
