import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminApi } from "@/api/admin.api";

// Drops empty filters so the query key (and the URL) only carries what is set.
const clean = (params) => Object.fromEntries(Object.entries(params).filter(([, v]) => v !== "" && v != null));

export function useTransactions(params = {}, { enabled = true } = {}) {
  const p = clean(params);
  return useQuery({
    enabled,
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

// ── Inward / Outward / Cash in hand and the super admin's money entries ─────────────────────

export function useTransactionsOverview(params = {}) {
  const p = clean(params);
  return useQuery({
    queryKey: ["admin", "transactions", "overview", p],
    queryFn: () => adminApi.getTransactionsOverview(p).then((r) => r.data.data),
    placeholderData: keepPreviousData,
    staleTime: 15_000,
  });
}

export function useFinanceEntries(params = {}) {
  const p = clean(params);
  return useQuery({
    queryKey: ["admin", "transactions", "entries", p],
    queryFn: () => adminApi.getFinanceEntries(p).then((r) => r.data.data),
    placeholderData: keepPreviousData,
    staleTime: 15_000,
  });
}

// Every write refreshes the whole Transactions area (overview totals, entries, ledger).
const useTransactionsWrite = (fn) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "transactions"] }),
  });
};

export const useCreateFinanceEntry = () =>
  useTransactionsWrite((body) => adminApi.createFinanceEntry(body).then((r) => r.data.data.entry));
export const useVoidFinanceEntry = () =>
  useTransactionsWrite(({ id, reason }) => adminApi.voidFinanceEntry(id, reason).then((r) => r.data.data.entry));
export const useSyncRazorpaySettlements = () =>
  useTransactionsWrite(() => adminApi.syncRazorpaySettlements().then((r) => r.data.data));

export function useOtherRazorpayPayments(params = {}) {
  const p = clean(params);
  return useQuery({
    queryKey: ["admin", "transactions", "razorpay-payments", p],
    queryFn: () => adminApi.getOtherRazorpayPayments(p).then((r) => r.data.data),
    placeholderData: keepPreviousData,
    staleTime: 15_000,
  });
}
export const useDescribeRazorpayPayment = () =>
  useTransactionsWrite(({ paymentId, description }) =>
    adminApi.describeRazorpayPayment(paymentId, description).then((r) => r.data.data.payment),
  );

export function useYuloBankAccounts() {
  return useQuery({
    queryKey: ["admin", "transactions", "bank-accounts"],
    queryFn: () => adminApi.getYuloBankAccounts().then((r) => r.data.data.accounts),
    staleTime: 60_000,
  });
}
export const useAddYuloBankAccount = () =>
  useTransactionsWrite((body) => adminApi.addYuloBankAccount(body).then((r) => r.data.data.account));
export const useMakeYuloBankAccountPrimary = () =>
  useTransactionsWrite((id) => adminApi.makeYuloBankAccountPrimary(id).then((r) => r.data.data.account));
