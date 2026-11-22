import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { adminApi } from "@/api/admin.api";
import { careersApi } from "@/api/careers.api";

const keys = {
  all: ["admin", "job-applications"],
  list: (params) => ["admin", "job-applications", "list", params],
  detail: (id) => ["admin", "job-applications", "detail", id],
  positions: ["careers", "positions"],
};

/** Departments, roles and education levels — the same catalogue the careers form uses. */
export function useJobPositions() {
  return useQuery({
    queryKey: keys.positions,
    queryFn: careersApi.positions,
    staleTime: 10 * 60_000,
  });
}

export function useJobApplications(params = {}) {
  return useQuery({
    queryKey: keys.list(params),
    queryFn: () =>
      adminApi.listJobApplications(params).then((r) => r.data.data),
    placeholderData: keepPreviousData,
  });
}

export function useJobApplication(id) {
  return useQuery({
    queryKey: keys.detail(id),
    queryFn: () =>
      adminApi.getJobApplication(id).then((r) => r.data.data.application),
    enabled: !!id,
  });
}

function useDetailMutation(id, fn) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (res) => {
      qc.setQueryData(keys.detail(id), res.data.data.application);
      qc.invalidateQueries({ queryKey: [...keys.all, "list"] });
    },
  });
}

export function useSetJobApplicationStatus(id) {
  return useDetailMutation(id, (body) =>
    adminApi.setJobApplicationStatus(id, body),
  );
}

export function useAddJobApplicationNote(id) {
  return useDetailMutation(id, (text) =>
    adminApi.addJobApplicationNote(id, text),
  );
}
