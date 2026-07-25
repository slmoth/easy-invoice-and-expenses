"use client";

import { useEffect, useState, useCallback } from "react";
import { api } from "@/lib/apiClient";

type GroupRow = { key: string; count: number; total: number };
type Report = {
  byPayee: GroupRow[];
  byCategory: GroupRow[];
  byPaymentMethod: GroupRow[];
  grandTotal: number;
  count: number;
};

function Table({ title, rows }: { title: string; rows: GroupRow[] }) {
  return (
    <div className="card">
      <h2 className="mb-2 font-medium">{title}</h2>
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-line text-left text-xs uppercase text-ink-muted">
            <th className="pb-2">Name</th>
            <th className="pb-2 text-right">Count</th>
            <th className="pb-2 text-right">Total</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className="border-b border-line last:border-0">
              <td className="py-1.5">{r.key}</td>
              <td className="py-1.5 text-right">{r.count}</td>
              <td className="py-1.5 text-right">${r.total.toFixed(2)}</td>
            </tr>
          ))}
          {rows.length === 0 ? (
            <tr>
              <td colSpan={3} className="py-3 text-center text-ink-muted">
                No data.
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  );
}

export default function ExpenseReportPage() {
  const [report, setReport] = useState<Report | null>(null);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("");

  const load = useCallback(() => {
    const params = new URLSearchParams();
    if (dateFrom) params.set("dateFrom", dateFrom);
    if (dateTo) params.set("dateTo", dateTo);
    if (paymentMethod) params.set("paymentMethod", paymentMethod);
    api.get<Report>(`/api/reports/expenses?${params.toString()}`).then(setReport).catch(() => {});
  }, [dateFrom, dateTo, paymentMethod]);

  useEffect(load, [load]);

  return (
    <div>
      <h1 className="mb-4 text-xl font-semibold">Expense Report</h1>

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
          <label className="field-label">Payment method</label>
          <select className="field-input" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
            <option value="">All</option>
            <option value="CASH">Cash</option>
            <option value="CREDIT">Credit</option>
            <option value="ACH">ACH</option>
            <option value="CHECK">Check</option>
          </select>
        </div>
      </div>

      {report ? (
        <div className="space-y-4">
          <p className="text-right text-base font-semibold">
            Grand total: ${report.grandTotal.toFixed(2)} ({report.count} expenses)
          </p>
          <Table title="By Payee" rows={report.byPayee} />
          <Table title="By Category" rows={report.byCategory} />
          <Table title="By Payment Method" rows={report.byPaymentMethod} />
        </div>
      ) : (
        <p className="text-sm text-ink-muted">Loading...</p>
      )}
    </div>
  );
}
