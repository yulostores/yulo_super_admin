import { useMutation, useQueryClient } from "@tanstack/react-query";
import { adminApi } from "@/api/admin.api";

// Call / mark (job applications) / interest / delete for one careers entry. `kind` is "job-applications" or
// "partner-applications" — also the first part of those screens' query keys.
export function useApplicationFollowUp(kind) {
  const qc = useQueryClient();
  const refresh = (res, id) => {
    if (res?.data?.data?.application) qc.setQueryData(["admin", kind, "detail", id], res.data.data.application);
    qc.invalidateQueries({ queryKey: ["admin", kind, "list"] });
  };
  const call = useMutation({
    mutationFn: ({ id, called = true }) => adminApi.markApplicationCalled(kind, id, called),
    onSuccess: (res, { id }) => refresh(res, id),
  });
  // Mark / Marked — job applications only.
  const mark = useMutation({
    mutationFn: ({ id, marked = true }) => adminApi.markApplication(id, marked),
    onSuccess: (res, { id }) => refresh(res, id),
  });
  const interest = useMutation({
    mutationFn: ({ id, interest }) => adminApi.setApplicationInterest(kind, id, interest),
    onSuccess: (res, { id }) => refresh(res, id),
  });
  const remove = useMutation({
    mutationFn: ({ id }) => adminApi.deleteApplication(kind, id),
    onSuccess: (_res, { id }) => {
      qc.removeQueries({ queryKey: ["admin", kind, "detail", id] });
      qc.invalidateQueries({ queryKey: ["admin", kind, "list"] });
    },
  });
  return { call, mark, interest, remove };
}
