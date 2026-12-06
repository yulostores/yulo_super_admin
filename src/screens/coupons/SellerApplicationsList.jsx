// "Choose your business" applications from the careers portal: shops applying to become Yulo
// coupon partners, newest first — paid or not (unpaid ones are marked "Fee unpaid").
// Filters by category, status and city; the same filters drive the CSV export.

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Download, Search } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import PaginationBar from "@/components/admin/PaginationBar";
import { useToast } from "@/components/admin/Toaster";
import { usePagination } from "@/hooks/admin/usePagination";
import { useDebouncedValue } from "@/hooks/admin/useDebouncedValue";
import { usePartnerApplications } from "@/hooks/admin/usePartnerApplications";
import { adminApi } from "@/api/admin.api";
import { saveBlob } from "@/lib/download";
import { CallButton, DeleteButton, FollowUpFilters, InterestToggle, SamePhoneBadge } from "@/components/admin/ApplicationFollowUp";
import { useConfirm } from "@/components/admin/useConfirm";
import { useApplicationFollowUp } from "@/hooks/admin/useApplicationFollowUp";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { PARTNER_STATUSES, UNPAID_STATUS, partnerStatus } from "@/lib/jobApplications";
import AdminLayout from "../AdminLayout";
import { useCanDownload } from "@/context/AdminAuthContext";

const selectClass = "h-9 rounded-lg border border-input bg-white px-2 text-sm text-foreground";

export default function SellerApplicationsList() {
  const canDownload = useCanDownload();
  const navigate = useNavigate();
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [city, setCity] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");
  const [follow, setFollow] = useState({ called: "", interest: "", duplicate: "" });
  const [reference, setReference] = useState("");
  const followUp = useApplicationFollowUp("partner-applications");
  const confirm = useConfirm();
  const askDelete = (a) =>
    confirm.ask({
      title: `Delete ${a.businessName}'s application?`,
      description: "This entry hasn't paid the ₹100 form fee. It will be removed from this list. If they pay later anyway, it comes back as a paid application.",
      confirmLabel: "Delete",
      tone: "danger",
      onConfirm: () =>
        followUp.remove.mutateAsync({ id: a._id }, { onSuccess: () => toast.success("Application deleted."), onError: (err) => toast.error(err, "Could not delete.") }),
    });
  const [exporting, setExporting] = useState(false);
  const { page, limit, setPage, setLimit } = usePagination(20);
  const q = useDebouncedValue(search);
  const debouncedCity = useDebouncedValue(city);

  const params = {
    q: q || undefined,
    city: debouncedCity || undefined,
    category: category || undefined,
    status: status || undefined,
    called: follow.called || undefined,
    interest: follow.interest || undefined,
    duplicate: follow.duplicate || undefined,
    reference: reference || undefined,
  };
  const { data, isLoading, error } = usePartnerApplications({ ...params, page, limit });
  const counts = data?.counts ?? {};

  async function exportCsv() {
    setExporting(true);
    try {
      saveBlob(await adminApi.exportPartnerApplications(params), `seller-applications-${new Date().toISOString().slice(0, 10)}.csv`);
    } catch (err) {
      toast.error(err, "Could not export the applications.");
    } finally {
      setExporting(false);
    }
  }

  return (
    <AdminLayout
      title="Seller Applications"
      subtitle={`Businesses that applied to become Yulo sellers ("Choose your business" on the careers portal). Those who haven't paid the ₹100 form fee are marked Fee unpaid.`}
      action={
        canDownload ? (
          <Button variant="outline" onClick={exportCsv} disabled={exporting || !data?.total}>
            <Download /> {exporting ? "Exporting…" : "Export CSV"}
          </Button>
        ) : null
      }
    >
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Status">
        {[{ key: "", label: "All" }, ...PARTNER_STATUSES, UNPAID_STATUS].map((s) => {
          const active = status === s.key;
          const count = s.key ? counts[s.key] : Object.values(counts).reduce((n, c) => n + c, 0);
          return (
            <button
              key={s.key || "all"}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setStatus(s.key);
                setPage(1);
              }}
              className={cn(
                "rounded-full border px-3 py-1.5 text-sm font-medium transition",
                active ? "border-brand-orange bg-brand-orange text-white" : "border-brand-cream bg-white text-brand-ink2 hover:bg-brand-cream/40",
              )}
            >
              {s.label}
              {count != null ? <span className={cn("ml-1.5 text-xs", active ? "text-white/80" : "text-muted-foreground")}>{count}</span> : null}
            </button>
          );
        })}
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
            placeholder="Search by business, owner, mobile or application no…"
            className="pl-9"
          />
        </div>
        <select
          aria-label="Category"
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            setPage(1);
          }}
          className={selectClass}
        >
          <option value="">All categories</option>
          {(data?.categories ?? []).map((c) => (
            <option key={c.key} value={c.key}>
              {c.label}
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
        <select
          aria-label="Referred by"
          value={reference}
          onChange={(e) => {
            setReference(e.target.value);
            setPage(1);
          }}
          className={selectClass}
        >
          <option value="">Referred by: anyone</option>
          <option value="any">Has a Reference ID</option>
          <option value="none">No Reference ID</option>
          {(data?.employees ?? []).map((e) => (
            <option key={e.employeeId} value={e.employeeId}>
              {e.employeeId} · {e.name}
            </option>
          ))}
        </select>
        <FollowUpFilters
          called={follow.called}
          interest={follow.interest}
          duplicate={follow.duplicate}
          onChange={(key, value) => {
            setFollow((f) => ({ ...f, [key]: value }));
            setPage(1);
          }}
        />
      </div>

      {error ? <p className="text-sm text-brand-maroon">{error.message}</p> : null}

      <Card>
        <CardContent className="overflow-x-auto p-0">
          <Table>
            <TableHeader>
              <TableRow className="border-brand-cream/60">
                <TableHead className="pl-6">Business</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>City</TableHead>
                <TableHead>Owner</TableHead>
                <TableHead>Reference</TableHead>
                <TableHead>Employees</TableHead>
                <TableHead>GST</TableHead>
                <TableHead>Applied</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="pr-6">Follow-up</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(data?.applications ?? []).map((a) => {
                const s = partnerStatus(a.status);
                return (
                  <TableRow key={a._id} className="cursor-pointer" onClick={() => navigate(`/partner-applications/${a._id}`)}>
                    <TableCell className="pl-6">
                      <div className="font-semibold">{a.businessName}</div>
                      <div className="text-xs text-muted-foreground">{a.applicationNumber ?? "Not submitted"}</div>
                    </TableCell>
                    <TableCell>{a.categoryLabel}</TableCell>
                    <TableCell className="text-muted-foreground">
                      <div>{a.city}</div>
                      {a.state ? <div className="text-xs">{a.state}</div> : null}
                    </TableCell>
                    <TableCell>
                      <div className="font-medium">{a.ownerName}</div>
                      <div className="text-xs text-muted-foreground">{a.phone}</div>
                      <SamePhoneBadge count={a.samePhoneCount} />
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {a.referenceId ? (
                        <>
                          <div className="font-mono text-sm font-semibold">{a.referenceId}</div>
                          <div className="text-xs text-muted-foreground">{a.referredBy?.name ?? "Unknown employee"}</div>
                        </>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground">{a.employees}</TableCell>
                    <TableCell className="text-muted-foreground">{a.hasGst ? "Yes" : "No"}</TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">{formatDateTime(a.submittedAt ?? a.createdAt)}</TableCell>
                    <TableCell>
                      <Badge variant={s.variant}>{s.label}</Badge>
                    </TableCell>
                    <TableCell className="pr-6" onClick={(e) => e.stopPropagation()}>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <CallButton
                          called={a.called}
                          calledAt={a.calledAt}
                          busy={followUp.call.isPending && followUp.call.variables?.id === a._id}
                          onToggle={(called) => followUp.call.mutate({ id: a._id, called }, { onError: (err) => toast.error(err, "Could not save.") })}
                        />
                        <InterestToggle
                          value={a.interest}
                          busy={followUp.interest.isPending && followUp.interest.variables?.id === a._id}
                          onChange={(interest) => followUp.interest.mutate({ id: a._id, interest }, { onError: (err) => toast.error(err, "Could not save.") })}
                        />
                        {!a.paid ? <DeleteButton label={`Delete ${a.businessName}'s application`} onDelete={() => askDelete(a)} /> : null}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
              {!isLoading && data?.applications?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={10} className="py-10 text-center text-muted-foreground">
                    No applications match your filters.
                  </TableCell>
                </TableRow>
              ) : null}
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={10} className="py-10 text-center text-muted-foreground">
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
