"use client";

import { useEffect, useState, useCallback } from "react";
import { api } from "@/lib/apiClient";

type Row = { salesmanId: string; salesmanName: string; invoiceCount: number; total: number };

export default function CommissionsReportPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [grandTotal, setGrandTotal] = useState(0);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [status, setStatus] = useState("");

  const load = useCallback(() => {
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
              <tr key={r.salesmanId} className="border-b border-line last:border-0">
                <td className="py-2">{r.salesmanName}</td>
                <td className="py-2 text-right">{r.invoiceCount}</td>
                <td className="py-2 text-right">${r.total.toFixed(2)}</td>
              </tr>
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
