import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { invoicesApi } from "@/api/invoices.api";

export const invoiceKeys = {
  all: ["admin", "invoices"],
  list: (params) => ["admin", "invoices", "list", params],
  detail: (id) => ["admin", "invoices", "detail", id],
  meta: ["admin", "invoices", "meta"],
  buyers: (params) => ["admin", "invoices", "buyers", params],
};

export function useInvoices(params) {
  return useQuery({ queryKey: invoiceKeys.list(params), queryFn: () => invoicesApi.list(params), placeholderData: keepPreviousData });
}

export function useInvoice(id) {
  return useQuery({ queryKey: invoiceKeys.detail(id), queryFn: () => invoicesApi.get(id), enabled: Boolean(id) });
}

export function useInvoiceMeta() {
  return useQuery({ queryKey: invoiceKeys.meta, queryFn: invoicesApi.meta, staleTime: 60_000 });
}

export function useBuyerSearch(params, enabled) {
  return useQuery({ queryKey: invoiceKeys.buyers(params), queryFn: () => invoicesApi.searchBuyers(params), enabled, placeholderData: keepPreviousData });
}

export function useSaveInvoice(id) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) => (id ? invoicesApi.update(id, body) : invoicesApi.create(body)),
    onSuccess: (invoice) => {
      qc.invalidateQueries({ queryKey: invoiceKeys.all });
      qc.setQueryData(invoiceKeys.detail(invoice._id), invoice);
    },
  });
}

export function useCancelInvoice(id) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (reason) => invoicesApi.cancel(id, reason),
    onSuccess: (invoice) => {
      qc.invalidateQueries({ queryKey: invoiceKeys.all });
      qc.setQueryData(invoiceKeys.detail(invoice._id), invoice);
    },
  });
}

export function useApplySupplierToAll() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: invoicesApi.applySupplierToAll,
    onSuccess: () => qc.invalidateQueries({ queryKey: invoiceKeys.all }),
  });
}

export function useSaveInvoiceSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: invoicesApi.saveSettings,
    onSuccess: () => qc.invalidateQueries({ queryKey: invoiceKeys.meta }),
  });
}
