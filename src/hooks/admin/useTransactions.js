import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { adminApi } from "@/api/admin.api";

// Drops empty filters so the query key (and the URL) only carries what is set.
const clean = (params) => Object.fromEntries(Object.entries(params).filter(([, v]) => v !== "" && v != null));

export function useTransactions(params = {}) {
  const p = clean(params);
  return useQuery({
    queryKey: ["admin", "transactions", p],
    queryFn: () => adminApi.getTransactions(p).then((r) => r.data.data),
    placeholderData: keepPreviousData,
    staleTime: 15_000,
  });
}

// The dashboard card: today's and this month's totals and the latest transactions.
export function useTransactionsSummary() {
  return useQuery({
    queryKey: ["admin", "transactions", "summary"],
    queryFn: () => adminApi.getTransactionsSummary().then((r) => r.data.data),
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
}
