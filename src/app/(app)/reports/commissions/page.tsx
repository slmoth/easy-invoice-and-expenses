"use client";

import Link from "next/link";
import { Fragment, useEffect, useState, useCallback } from "react";
import { api } from "@/lib/apiClient";
import { STATUS_STYLES, money } from "@/lib/invoiceDisplay";
import { firstOfMonthISO } from "@/lib/dates";
import type { Invoice } from "@/types/models";

type Row = { salesmanId: string; salesmanName: string; invoiceCount: number; total: number };

export default function CommissionsReportPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [grandTotal, setGrandTotal] = useState(0);
  const [dateFrom, setDateFrom] = useState(firstOfMonthISO());
  const [dateTo, setDateTo] = useState("");
  const [status, setStatus] = useState("");

  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [expandedInvoices, setExpandedInvoices] = useState<Invoice[]>([]);
  const [expandedLoading, setExpandedLoading] = useState(false);

  const load = useCallback(() => {
    setExpandedId(null); // filters changed — collapse so a stale drill-down can't linger
    const params = new URLSearchParams();
    if (dateFrom) params.set("dateFrom", dateFrom);
    if (dateTo) params.set("dateTo", dateTo);
    if (status) params.set("status", status);
    api
      .get<{ rows: Row[]; grandTotal: number }>(`/api/reports/commissions?${params.toString()}`)
      .then((data) => {
        setRows(data.rows);
        setGrandTotal(data.grandTotal);
      })
      .catch(() => {});
  }, [dateFrom, dateTo, status]);

  useEffect(load, [load]);

  async function toggleRow(salesmanId: string) {
    if (expandedId === salesmanId) {
      setExpandedId(null);
      return;
    }
    setExpandedId(salesmanId);
    setExpandedLoading(true);
    try {
      const params = new URLSearchParams({ salesmanId });
      if (dateFrom) params.set("dateFrom", dateFrom);
      if (dateTo) params.set("dateTo", dateTo);
      if (status) params.set("status", status);
      const invoices = await api.get<Invoice[]>(`/api/invoices?${params.toString()}`);
      setExpandedInvoices(invoices);
    } catch {
      setExpandedInvoices([]);
    } finally {
      setExpandedLoading(false);
    }
  }

  return (
    <div>
      <h1 className="mb-4 text-xl font-semibold">Commissions by Salesman</h1>

      <div className="card mb-4 grid grid-cols-3 gap-3">
        <div>
          <label className="field-label">From</label>
          <input type="date" className="field-input" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
        </div>
        <div>
          <label className="field-label">To</label>
          <input type="date" className="field-input" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
        </div>
        <div>
          <label className="field-label">Status</label>
          <select className="field-input" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All</option>
            <option value="DRAFT">Draft</option>
            <option value="SENT">Sent</option>
            <option value="PAID">Paid</option>
          </select>
        </div>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line text-left text-xs uppercase text-ink-muted">
              <th className="pb-2">Salesman</th>
              <th className="pb-2 text-right">Invoices</th>
              <th className="pb-2 text-right">Total</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <Fragment key={r.salesmanId}>
                <tr
                  className="cursor-pointer border-b border-line last:border-0 hover:bg-surface-2"
                  onClick={() => toggleRow(r.salesmanId)}
                  aria-expanded={expandedId === r.salesmanId}
                >
                  <td className="py-2">
                    <span className="text-brand-700 underline-offset-2 hover:underline">{r.salesmanName}</span>
                  </td>
                  <td className="py-2 text-right">{r.invoiceCount}</td>
                  <td className="py-2 text-right">${r.total.toFixed(2)}</td>
                </tr>
                {expandedId === r.salesmanId ? (
                  <tr key={`${r.salesmanId}-detail`} className="border-b border-line last:border-0">
                    <td colSpan={3} className="bg-surface-2 p-3">
                      {expandedLoading ? (
                        <p className="text-sm text-ink-muted">Loading invoices...</p>
                      ) : expandedInvoices.length === 0 ? (
                        <p className="text-sm text-ink-muted">No invoices in range.</p>
                      ) : (
                        <ul className="space-y-1.5">
                          {expandedInvoices.map((inv) => (
                            <li key={inv.id}>
                              <Link
                                href={`/invoices/${inv.id}`}
                                className="flex items-center justify-between rounded-lg bg-white px-3 py-2 shadow-sm hover:bg-brand-50"
                              >
                                <span className="flex items-center gap-2">
                                  <span className="font-medium">{inv.invoiceNumber}</span>
                                  <span className="text-ink-muted">{inv.customer.name}</span>
                                  <span
                                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLES[inv.status]}`}
                                  >
                                    {inv.status}
                                  </span>
                                </span>
                                <span className="flex items-center gap-3">
                                  <span className="text-xs text-ink-muted">
                                    {new Date(inv.invoiceDate).toLocaleDateString()}
                                  </span>
                                  <span className="font-medium">{money(inv.total)}</span>
                                </span>
                              </Link>
                            </li>
                          ))}
                        </ul>
                      )}
                    </td>
                  </tr>
                ) : null}
              </Fragment>
            ))}
            {rows.length === 0 ? (
              <tr>
                <td colSpan={3} className="py-4 text-center text-ink-muted">
                  No invoices in range.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
        <div className="mt-3 flex justify-end text-base font-semibold">Grand total: ${grandTotal.toFixed(2)}</div>
      </div>
    </div>
  );
}
