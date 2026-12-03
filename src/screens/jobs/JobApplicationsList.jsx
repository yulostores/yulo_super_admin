// Careers portal applications: everyone who applied, newest first — paid or not (an unpaid one
// is marked "Fee unpaid" and has its own tab).
// Filters by position, role, status, gender and city; the same filters drive the CSV export.

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Download, Search } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import PaginationBar from "@/components/admin/PaginationBar";
import { useToast } from "@/components/admin/Toaster";
import { usePagination } from "@/hooks/admin/usePagination";
import { useDebouncedValue } from "@/hooks/admin/useDebouncedValue";
import {
  useJobApplications,
  useJobPositions,
} from "@/hooks/admin/useJobApplications";
import { adminApi } from "@/api/admin.api";
import { saveBlob } from "@/lib/download";
import { CallButton, DeleteButton, FollowUpFilters, InterestToggle, MarkButton, SamePhoneBadge } from "@/components/admin/ApplicationFollowUp";
import { useConfirm } from "@/components/admin/useConfirm";
import { useApplicationFollowUp } from "@/hooks/admin/useApplicationFollowUp";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  GENDER_LABEL,
  JOB_STATUSES,
  UNPAID_STATUS,
  calendarDate,
  jobStatus,
  salaryRange,
} from "@/lib/jobApplications";
import AdminLayout from "../AdminLayout";
import { useCanDownload } from "@/context/AdminAuthContext";

const selectClass =
  "h-9 rounded-lg border border-input bg-white px-2 text-sm text-foreground";

export default function JobApplicationsList() {
  const canDownload = useCanDownload();
  const navigate = useNavigate();
  const toast = useToast();
  const positions = useJobPositions();
  const [search, setSearch] = useState("");
  const [city, setCity] = useState("");
  const [filters, setFilters] = useState({
    department: "",
    role: "",
    status: "",
    gender: "",
    called: "",
    marked: "",
    interest: "",
    duplicate: "",
  });
  const [exporting, setExporting] = useState(false);
  const followUp = useApplicationFollowUp("job-applications");
  const confirm = useConfirm();
  const askDelete = (a) =>
    confirm.ask({
      title: `Delete ${a.fullName}'s application?`,
      description: "This entry hasn't paid the ₹100 form fee. It will be removed from this list. If they pay later anyway, it comes back as a paid application.",
      confirmLabel: "Delete",
      tone: "danger",
      onConfirm: () =>
        followUp.remove.mutateAsync({ id: a._id }, { onSuccess: () => toast.success("Application deleted."), onError: (err) => toast.error(err, "Could not delete.") }),
    });
  const { page, limit, setPage, setLimit } = usePagination(20);
  const q = useDebouncedValue(search);
  const debouncedCity = useDebouncedValue(city);

  const params = {
    q: q || undefined,
    city: debouncedCity || undefined,
    department: filters.department || undefined,
    role: filters.role || undefined,
    status: filters.status || undefined,
    gender: filters.gender || undefined,
    called: filters.called || undefined,
    marked: filters.marked || undefined,
    interest: filters.interest || undefined,
    duplicate: filters.duplicate || undefined,
  };
  const { data, isLoading, error } = useJobApplications({
    ...params,
    page,
    limit,
  });

  const departments = positions.data?.departments ?? [];
  const roles =
    departments.find((d) => d.key === filters.department)?.roles ?? [];

  const setFilter = (key) => (e) => {
    const value = e.target.value;
    setFilters((f) => ({
      ...f,
      [key]: value,
      ...(key === "department" ? { role: "" } : null),
    }));
    setPage(1);
  };

  async function exportCsv() {
    setExporting(true);
    try {
      saveBlob(
        await adminApi.exportJobApplications(params),
        `job-applications-${new Date().toISOString().slice(0, 10)}.csv`,
      );
    } catch (err) {
      toast.error(err, "Could not export the applications.");
    } finally {
      setExporting(false);
    }
  }

  const counts = data?.counts ?? {};

  return (
    <AdminLayout
      title="Job Applications"
      subtitle="Applications from the careers portal. Those who haven't paid the ₹100 form fee yet are marked Fee unpaid."
      action={
        canDownload ? (
          <Button
            variant="outline"
            onClick={exportCsv}
            disabled={exporting || !data?.total}
          >
            <Download /> {exporting ? "Exporting…" : "Export CSV"}
          </Button>
        ) : null
      }
    >
      {/* Status tabs with their counts — one click to "everyone shortlisted". */}
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Status">
        {[{ key: "", label: "All" }, ...JOB_STATUSES, UNPAID_STATUS].map(
          (s) => {
            const active = filters.status === s.key;
            const count = s.key
              ? counts[s.key]
              : Object.values(counts).reduce((n, c) => n + c, 0);
            return (
              <button
                key={s.key || "all"}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() =>
                  setFilter("status")({ target: { value: s.key } })
                }
                className={cn(
                  "rounded-full border px-3 py-1.5 text-sm font-medium transition",
                  active
                    ? "border-brand-orange bg-brand-orange text-white"
                    : "border-brand-cream bg-white text-brand-ink2 hover:bg-brand-cream/40",
                )}
              >
                {s.label}
                {count != null ? (
                  <span
                    className={cn(
                      "ml-1.5 text-xs",
                      active ? "text-white/80" : "text-muted-foreground",
                    )}
                  >
                    {count}
                  </span>
                ) : null}
              </button>
            );
          },
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by name, mobile or application no…"
            className="pl-9"
          />
        </div>
        <select
          aria-label="Position"
          value={filters.department}
          onChange={setFilter("department")}
          className={selectClass}
        >
          <option value="">All positions</option>
          {departments.map((d) => (
            <option key={d.key} value={d.key}>
              {d.label}
            </option>
          ))}
        </select>
        <select
          aria-label="Role"
          value={filters.role}
          onChange={setFilter("role")}
          disabled={!filters.department}
          className={selectClass}
        >
          <option value="">All roles</option>
          {roles.map((r) => (
            <option key={r.key} value={r.key}>
              {r.label}
            </option>
          ))}
        </select>
        <select
          aria-label="Gender"
          value={filters.gender}
          onChange={setFilter("gender")}
          className={selectClass}
        >
          <option value="">Any gender</option>
          {Object.entries(GENDER_LABEL).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <Input
          aria-label="City"
          value={city}
          onChange={(e) => {
            setCity(e.target.value);
            setPage(1);
          }}
          placeholder="City"
          className="w-[140px]"
        />
        <FollowUpFilters
          called={filters.called}
          marked={filters.marked}
          interest={filters.interest}
          duplicate={filters.duplicate}
          onChange={(key, value) => setFilter(key)({ target: { value } })}
        />
      </div>

      {error ? (
        <p className="text-sm text-brand-maroon">{error.message}</p>
      ) : null}

      <Card>
        <CardContent className="overflow-x-auto p-0">
          <Table>
            <TableHeader>
              <TableRow className="border-brand-cream/60">
                <TableHead className="pl-6">Applicant</TableHead>
                <TableHead>Mobile</TableHead>
                <TableHead>Date of birth / Age</TableHead>
                <TableHead>City</TableHead>
                <TableHead>Position / Role</TableHead>
                <TableHead>Expected salary</TableHead>
                <TableHead>Applied</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="pr-6">Follow-up</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(data?.applications ?? []).map((a) => {
                const status = jobStatus(a.status);
                return (
                  <TableRow
                    key={a._id}
                    className="cursor-pointer"
                    onClick={() => navigate(`/job-applications/${a._id}`)}
                  >
                    <TableCell className="pl-6">
                      <div className="font-semibold">{a.fullName}</div>
                      <div className="text-xs text-muted-foreground">
                        {a.applicationNumber ?? "Not submitted"} ·{" "}
                        {GENDER_LABEL[a.gender] ?? a.gender}
                      </div>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">
                      <div>{a.phone}</div>
                      <SamePhoneBadge count={a.samePhoneCount} />
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <div>{calendarDate(a.dateOfBirth)}</div>
                      <div className="text-xs text-muted-foreground">
                        {a.age} years
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      <div>{a.city}</div>
                      {a.state ? <div className="text-xs">{a.state}</div> : null}
                    </TableCell>
                    <TableCell>
                      <div className="font-medium">{a.roleLabel}</div>
                      <div className="text-xs text-muted-foreground">
                        {a.departmentLabel}
                      </div>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">
                      {salaryRange(a.expectedSalaryMin, a.expectedSalaryMax)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">
                      {formatDateTime(a.submittedAt ?? a.createdAt)}
                    </TableCell>
                    <TableCell>
                      <Badge variant={status.variant}>{status.label}</Badge>
                    </TableCell>
                    <TableCell className="pr-6" onClick={(e) => e.stopPropagation()}>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <CallButton
                          called={a.called}
                          calledAt={a.calledAt}
                          busy={followUp.call.isPending && followUp.call.variables?.id === a._id}
                          onToggle={(called) => followUp.call.mutate({ id: a._id, called }, { onError: (err) => toast.error(err, "Could not save.") })}
                        />
                        <MarkButton
                          marked={a.marked}
                          markedAt={a.markedAt}
                          busy={followUp.mark.isPending && followUp.mark.variables?.id === a._id}
                          onToggle={(marked) => followUp.mark.mutate({ id: a._id, marked }, { onError: (err) => toast.error(err, "Could not save.") })}
                        />
                        <InterestToggle
                          value={a.interest}
                          busy={followUp.interest.isPending && followUp.interest.variables?.id === a._id}
                          onChange={(interest) => followUp.interest.mutate({ id: a._id, interest }, { onError: (err) => toast.error(err, "Could not save.") })}
                        />
                        {!a.paid ? <DeleteButton label={`Delete ${a.fullName}'s application`} onDelete={() => askDelete(a)} /> : null}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
              {!isLoading && data?.applications?.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={9}
                    className="py-10 text-center text-muted-foreground"
                  >
                    No applications match your filters.
                  </TableCell>
                </TableRow>
              ) : null}
              {isLoading ? (
                <TableRow>
                  <TableCell
                    colSpan={9}
                    className="py-10 text-center text-muted-foreground"
                  >
                    Loading…
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      {confirm.dialog}
      <PaginationBar
        page={data?.page ?? page}
        pages={data?.pages}
        total={data?.total}
        onPageChange={setPage}
        itemLabel="applications"
        pageSize={limit}
        onPageSizeChange={setLimit}
      />
    </AdminLayout>
  );
}
