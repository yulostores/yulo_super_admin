import { useNavigate } from "react-router-dom";
import { CalendarClock, FileCheck } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useDocumentReviewQueue } from "@/hooks/admin/useDeliveryPartners";
import {
  PARTNER_DOCUMENT_TYPES,
  PARTNER_VERIFICATION_LABEL,
  PARTNER_VERIFICATION_VARIANT,
} from "@/lib/constants";
import { formatDateTime, timeAgo } from "@/lib/format";
import AdminLayout from "../AdminLayout";

const DOC_LABEL = Object.fromEntries(
  PARTNER_DOCUMENT_TYPES.map((d) => [d.type, d.label]),
);

// Rider documents waiting for a decision (GET /admin/delivery-partners/document-review):
// uploads nobody has checked yet, newest first — approved riders re-uploading from the app land
// here and keep working meanwhile — and riders with a rejected required document, by deadline.
// Verify or reject each document on the rider's page.
export default function DocumentsToCheck() {
  const navigate = useNavigate();
  const { data, isLoading, error } = useDocumentReviewQueue();
  const toCheck = data?.toCheck ?? [];
  const waiting = data?.waiting ?? [];
  const open = (id) => navigate(`/delivery-partners/${id}`);

  return (
    <AdminLayout
      title="Documents to check"
      subtitle="Rider documents waiting for a decision, and rejected ones waiting to be replaced."
    >
      {error ? (
        <p className="text-sm text-brand-maroon">{error.message}</p>
      ) : null}

      <Card>
        <CardHeader className="flex-row items-center gap-2 space-y-0 pb-3">
          <FileCheck className="h-4 w-4 text-brand-orange" />
          <h2 className="text-base font-bold">Uploaded, not checked yet</h2>
          <Badge variant={toCheck.length ? "warn" : "muted"} className="ml-1">
            {toCheck.length}
          </Badge>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="border-brand-cream/60">
                <TableHead className="pl-6">Rider</TableHead>
                <TableHead>Account</TableHead>
                <TableHead>To check</TableHead>
                <TableHead>Uploaded</TableHead>
                <TableHead className="pr-6 text-right" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {toCheck.map((p) => (
                <TableRow
                  key={p._id}
                  className="cursor-pointer border-brand-cream/60"
                  onClick={() => open(p._id)}
                >
                  <TableCell className="pl-6">
                    <p className="font-semibold">{p.fullName || "—"}</p>
                    <p className="text-xs text-muted-foreground">{p.phone}</p>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        PARTNER_VERIFICATION_VARIANT[p.verificationStatus] ??
                        "muted"
                      }
                    >
                      {PARTNER_VERIFICATION_LABEL[p.verificationStatus] ??
                        p.verificationStatus}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {p.pendingDocuments.map((d) => (
                        <Badge key={d.type} variant="warn">
                          {DOC_LABEL[d.type] ?? d.label}
                        </Badge>
                      ))}
                    </div>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {p.documentsChangedAt ? timeAgo(p.documentsChangedAt) : "—"}
                  </TableCell>
                  <TableCell className="pr-6 text-right">
                    <Button
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        open(p._id);
                      }}
                      className="bg-brand-orange text-white hover:brightness-105"
                    >
                      Review
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
              {!isLoading && toCheck.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className="py-8 text-center text-sm text-muted-foreground"
                  >
                    Nothing to check. New uploads from riders show up here.
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-center gap-2 space-y-0 pb-3">
          <CalendarClock className="h-4 w-4 text-brand-orange" />
          <h2 className="text-base font-bold">
            Rejected, waiting for re-upload
          </h2>
          <Badge variant={waiting.length ? "warn" : "muted"} className="ml-1">
            {waiting.length}
          </Badge>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="border-brand-cream/60">
                <TableHead className="pl-6">Rider</TableHead>
                <TableHead>Rejected</TableHead>
                <TableHead>Upload by</TableHead>
                <TableHead className="pr-6 text-right" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {waiting.map((p) => (
                <TableRow
                  key={p._id}
                  className="cursor-pointer border-brand-cream/60"
                  onClick={() => open(p._id)}
                >
                  <TableCell className="pl-6">
                    <p className="font-semibold">{p.fullName || "—"}</p>
                    <p className="text-xs text-muted-foreground">{p.phone}</p>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col gap-1">
                      {p.rejectedDocuments.map((d) => (
                        <p key={d.type} className="text-sm">
                          <span className="font-semibold">
                            {DOC_LABEL[d.type] ?? d.label}
                          </span>
                          {d.reason ? (
                            <span className="text-muted-foreground">
                              {" "}
                              — {d.reason}
                            </span>
                          ) : null}
                        </p>
                      ))}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={p.overdue ? "danger" : "warn"}>
                      {p.overdue
                        ? "Overdue — offline"
                        : formatDateTime(p.reuploadBy)}
                    </Badge>
                  </TableCell>
                  <TableCell className="pr-6 text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={(e) => {
                        e.stopPropagation();
                        open(p._id);
                      }}
                    >
                      Open
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
              {!isLoading && waiting.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={4}
                    className="py-8 text-center text-sm text-muted-foreground"
                  >
                    No rider is waiting to replace a rejected document.
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
          <p className="border-t border-brand-cream/60 px-6 py-3 text-xs text-muted-foreground">
            A working rider whose Aadhaar, licence, RC or selfie is rejected
            keeps working and has 3 working days (Monday to Saturday) to upload
            a new one. After that they go offline until they do; the new upload
            lets them work again while it is checked.
          </p>
        </CardContent>
      </Card>
    </AdminLayout>
  );
}
