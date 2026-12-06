import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminApi } from "@/api/admin.api";

// "Choose your business" applications (yulo_backend services/partnerApplication.service.js).
const keys = {
  all: ["admin", "partner-applications"],
  list: (params) => ["admin", "partner-applications", "list", params],
  detail: (id) => ["admin", "partner-applications", "detail", id],
};

export function usePartnerApplications(params = {}) {
  return useQuery({
    queryKey: keys.list(params),
    queryFn: () => adminApi.listPartnerApplications(params).then((r) => r.data.data),
    placeholderData: keepPreviousData,
  });
}

export function usePartnerApplication(id) {
  return useQuery({
    queryKey: keys.detail(id),
    queryFn: () => adminApi.getPartnerApplication(id).then((r) => r.data.data.application),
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

export const useSetPartnerApplicationStatus = (id) =>
  useDetailMutation(id, (body) => adminApi.setPartnerApplicationStatus(id, body));
export const useAddPartnerApplicationNote = (id) =>
  useDetailMutation(id, (text) => adminApi.addPartnerApplicationNote(id, text));
export const useSetPartnerApplicationReference = (id) =>
  useDetailMutation(id, (referenceId) => adminApi.setPartnerApplicationReference(id, referenceId));
