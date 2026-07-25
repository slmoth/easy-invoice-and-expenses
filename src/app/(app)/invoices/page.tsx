"use client";

import { useSession } from "next-auth/react";
import Link from "next/link";
import { useEffect, useState, useCallback } from "react";
import { api } from "@/lib/apiClient";
import type { Invoice, UserSummary } from "@/types/models";

const STATUS_STYLES: Record<string, string> = {
  DRAFT: "bg-status-draftBg text-status-draftFg",
  SENT: "bg-status-sentBg text-status-sentFg",
  PAID: "bg-status-paidBg text-status-paidFg",
};

function money(v: string) {
  return `$${Number(v).toFixed(2)}`;
}

export default function InvoicesPage() {
  const { data: session } = useSession();
  const isAdmin = session?.user.role === "ADMIN";

  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [salesmen, setSalesmen] = useState<UserSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [status, setStatus] = useState("");
  const [salesmanId, setSalesmanId] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (status) params.set("status", status);
      if (isAdmin && salesmanId) params.set("salesmanId", salesmanId);
      if (dateFrom) params.set("dateFrom", dateFrom);
      if (dateTo) params.set("dateTo", dateTo);
      const data = await api.get<Invoice[]>(`/api/invoices?${params.toString()}`);
      setInvoices(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load invoices");
    } finally {
      setLoading(false);
    }
  }, [status, salesmanId, dateFrom, dateTo, isAdmin]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (isAdmin) {
      api.get<UserSummary[]>("/api/users").then((users) => {
        setSalesmen(users.filter((u) => u.role === "SALESMAN"));
      }).catch(() => {});
    }
  }, [isAdmin]);

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-semibold">
          {isAdmin ? "All Invoices" : "My Invoices"}
        </h1>
        <Link href="/invoices/new" className="btn-primary">
          + New Invoice
        </Link>
      </div>

      <div className="card mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div>
          <label className="field-label">Status</label>
          <select className="field-input" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All</option>
            <option value="DRAFT">Draft</option>
            <option value="SENT">Sent</option>
            <option value="PAID">Paid</option>
          </select>
        </div>
        {isAdmin ? (
          <div>
            <label className="field-label">Salesman</label>
            <select className="field-input" value={salesmanId} onChange={(e) => setSalesmanId(e.target.value)}>
              <option value="">All</option>
              {salesmen.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        ) : null}
        <div>
          <label className="field-label">From</label>
          <input type="date" className="field-input" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
        </div>
        <div>
          <label className="field-label">To</label>
          <input type="date" className="field-input" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
        </div>
      </div>

      {error ? <p className="mb-4 text-sm text-red-600">{error}</p> : null}
      {loading ? (
        <p className="text-sm text-ink-muted">Loading...</p>
      ) : invoices.length === 0 ? (
        <p className="text-sm text-ink-muted">No invoices found.</p>
      ) : (
        <ul className="space-y-2">
          {invoices.map((inv) => (
            <li key={inv.id}>
              <Link href={`/invoices/${inv.id}`} className="card block active:bg-surface-2">
                <div className="flex items-center justify-between">
                  <span className="font-medium">{inv.invoiceNumber}</span>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLES[inv.status]}`}>
                    {inv.status}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between text-sm text-ink-muted">
                  <span>{inv.customer.name}</span>
                  <span>{money(inv.total)}</span>
                </div>
                <div className="mt-1 flex items-center justify-between text-xs text-ink-muted">
                  <span>{new Date(inv.invoiceDate).toLocaleDateString()}</span>
                  {isAdmin ? <span>{inv.salesman?.name}</span> : null}
                  {inv.needsReview ? <span className="font-medium text-status-reviewFg">Needs review</span> : null}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
