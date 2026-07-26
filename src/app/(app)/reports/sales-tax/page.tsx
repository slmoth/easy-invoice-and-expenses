"use client";

import { useEffect, useState, useCallback } from "react";
import { api } from "@/lib/apiClient";
import { firstOfMonthISO } from "@/lib/dates";

type Row = {
  state: string;
  county: string | null;
  invoiceCount: number;
  stateTax: number;
  countyTax: number;
  totalTax: number;
};

export default function SalesTaxReportPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [grandTotalState, setGrandTotalState] = useState(0);
  const [grandTotalCounty, setGrandTotalCounty] = useState(0);
  const [dateFrom, setDateFrom] = useState(firstOfMonthISO());
  const [dateTo, setDateTo] = useState("");
  const [status, setStatus] = useState("");

  const load = useCallback(() => {
    const params = new URLSearchParams();
    if (dateFrom) params.set("dateFrom", dateFrom);
    if (dateTo) params.set("dateTo", dateTo);
    if (status) params.set("status", status);
    api
      .get<{ rows: Row[]; grandTotalState: number; grandTotalCounty: number }>(
        `/api/reports/sales-tax?${params.toString()}`
      )
      .then((data) => {
        setRows(data.rows);
        setGrandTotalState(data.grandTotalState);
        setGrandTotalCounty(data.grandTotalCounty);
      })
      .catch(() => {});
  }, [dateFrom, dateTo, status]);

  useEffect(load, [load]);

  return (
    <div>
      <h1 className="mb-1 text-xl font-semibold">Sales Tax by County</h1>
      <p className="mb-4 text-sm text-ink-muted">
        State and county tax actually collected, grouped by jurisdiction — county tax is broken out separately
        since it's remitted to each county on its own.
      </p>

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
              <th className="pb-2">State</th>
              <th className="pb-2">County</th>
              <th className="pb-2 text-right">Invoices</th>
              <th className="pb-2 text-right">State tax</th>
              <th className="pb-2 text-right">County tax</th>
              <th className="pb-2 text-right">Total tax</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={`${r.state}-${r.county ?? ""}`} className="border-b border-line last:border-0">
                <td className="py-2 font-medium">{r.state}</td>
                <td className="py-2 text-ink-muted">{r.county ?? <span className="italic">flat</span>}</td>
                <td className="py-2 text-right">{r.invoiceCount}</td>
                <td className="py-2 text-right">${r.stateTax.toFixed(2)}</td>
                <td className="py-2 text-right">${r.countyTax.toFixed(2)}</td>
                <td className="py-2 text-right font-medium">${r.totalTax.toFixed(2)}</td>
              </tr>
            ))}
            {rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-4 text-center text-ink-muted">
                  No taxable invoices in range.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
        <div className="mt-3 flex justify-end gap-6 text-base font-semibold">
          <span>State tax total: ${grandTotalState.toFixed(2)}</span>
          <span>County tax total: ${grandTotalCounty.toFixed(2)}</span>
        </div>
      </div>
    </div>
  );
}
