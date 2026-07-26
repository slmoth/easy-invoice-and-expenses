"use client";

import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/apiClient";
import { STATUS_STYLES, money } from "@/lib/invoiceDisplay";
import type { Invoice, UserSummary, InvoiceStatus } from "@/types/models";

export default function InvoiceDetailPage({ params }: { params: { id: string } }) {
  const { id } = params;
  const { data: session } = useSession();
  const isAdmin = session?.user.role === "ADMIN";

  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [salesmen, setSalesmen] = useState<UserSummary[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [status, setStatus] = useState<InvoiceStatus>("DRAFT");
  const [salesmanId, setSalesmanId] = useState("");
  const [notes, setNotes] = useState("");

  function load() {
    setLoading(true);
    api
      .get<Invoice>(`/api/invoices/${id}`)
      .then((inv) => {
        setInvoice(inv);
        setStatus(inv.status);
        setSalesmanId(inv.salesmanId);
        setNotes(inv.notes || "");
      })
      .catch((e) => setError(e instanceof ApiError ? e.message : "Failed to load invoice"))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    if (isAdmin) {
      // Admins can create invoices too (and be reassigned commission
      // attribution), so they're valid options here, not just SALESMAN role.
      api.get<UserSummary[]>("/api/users").then(setSalesmen).catch(() => {});
    }
  }, [isAdmin]);

  async function saveAdminFields() {
    setSaving(true);
    setError(null);
    try {
      const updated = await api.patch<Invoice>(`/api/invoices/${id}`, { status, salesmanId, notes });
      setInvoice(updated);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed to save changes");
    } finally {
      setSaving(false);
    }
  }

  async function markReviewed() {
    setSaving(true);
    try {
      await api.post(`/api/invoices/${id}/review`, {});
      load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed to mark reviewed");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <p className="text-sm text-ink-muted">Loading...</p>;
  if (error && !invoice) return <p className="text-sm text-red-600">{error}</p>;
  if (!invoice) return null;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">{invoice.invoiceNumber}</h1>
        <a href={`/api/invoices/${invoice.id}/pdf`} target="_blank" rel="noreferrer" className="btn-secondary">
          View PDF
        </a>
      </div>

      <div className="card">
        <div className="mb-2 flex items-center justify-between">
          <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLES[invoice.status]}`}>
            {invoice.status}
          </span>
          {invoice.needsReview ? (
            <span className="rounded-full bg-status-reviewBg px-2 py-0.5 text-xs font-medium text-status-reviewFg">
              Needs price review
            </span>
          ) : null}
        </div>
        <p className="text-sm">
          <span className="font-medium">{invoice.customer.name}</span>
        </p>
        <p className="text-sm text-ink-muted">
          Invoice date: {new Date(invoice.invoiceDate).toLocaleDateString()}
          {invoice.dueDate ? ` · Due: ${new Date(invoice.dueDate).toLocaleDateString()}` : ""}
        </p>
        <p className="text-sm text-ink-muted">Salesman: {invoice.salesman.name}</p>
        {invoice.createdByUser && invoice.createdByUser.id !== invoice.salesmanId ? (
          <p className="text-xs text-ink-muted">Originally created by {invoice.createdByUser.name}</p>
        ) : null}
        {invoice.notes ? <p className="mt-2 text-sm">{invoice.notes}</p> : null}
      </div>

      <div className="card">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line text-left text-xs uppercase text-ink-muted">
              <th className="pb-2">Item</th>
              <th className="pb-2 text-right">Qty</th>
              <th className="pb-2 text-right">Price</th>
              <th className="pb-2 text-right">Total</th>
            </tr>
          </thead>
          <tbody>
            {invoice.lineItems.map((line) => (
              <tr key={line.id} className="border-b border-line last:border-0">
                <td className="py-2">
                  {line.description}
                  {line.overridden ? (
                    <span className="ml-1 rounded bg-status-reviewBg px-1 text-xs text-status-reviewFg">overridden</span>
                  ) : null}
                  {!line.taxable ? (
                    <span className="ml-1 rounded bg-surface-2 px-1 text-xs text-ink-muted">non-taxable</span>
                  ) : null}
                </td>
                <td className="py-2 text-right">
                  {Number(line.qty)} {line.item.unit}
                </td>
                <td className="py-2 text-right">{money(line.finalUnitPrice)}</td>
                <td className="py-2 text-right">{money(line.lineTotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-3 space-y-1 text-sm">
          <div className="flex justify-end gap-3">
            <span className="text-ink-muted">Subtotal</span>
            <span className="w-28 text-right">{money(invoice.subtotal)}</span>
          </div>
          {invoice.taxState ? (
            <div className="flex justify-end gap-3">
              <span className="text-ink-muted">
                {invoice.taxState} tax ({Number(invoice.stateTaxRate)}%)
              </span>
              <span className="w-28 text-right">{money(invoice.stateTaxAmount)}</span>
            </div>
          ) : null}
          {invoice.taxCounty ? (
            <div className="flex justify-end gap-3">
              <span className="text-ink-muted">
                {invoice.taxCounty} county tax ({Number(invoice.countyTaxRate)}%)
              </span>
              <span className="w-28 text-right">{money(invoice.countyTaxAmount)}</span>
            </div>
          ) : null}
          <div className="flex justify-end gap-3 pt-1 text-base font-semibold">
            <span>Total</span>
            <span className="w-28 text-right">{money(invoice.total)}</span>
          </div>
        </div>
      </div>

      {isAdmin ? (
        <div className="card space-y-3">
          <h2 className="font-medium">Admin controls</h2>
          {invoice.needsReview ? (
            <button type="button" className="btn-secondary" onClick={markReviewed} disabled={saving}>
              Mark price review complete
            </button>
          ) : null}
          <div>
            <label className="field-label">Status</label>
            <select className="field-input" value={status} onChange={(e) => setStatus(e.target.value as InvoiceStatus)}>
              <option value="DRAFT">Draft</option>
              <option value="SENT">Sent</option>
              <option value="PAID">Paid</option>
            </select>
          </div>
          <div>
            <label className="field-label">Salesman (commission attribution)</label>
            <select className="field-input" value={salesmanId} onChange={(e) => setSalesmanId(e.target.value)}>
              {salesmen.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="field-label">Notes</label>
            <textarea className="field-input" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          {error ? <p className="text-sm text-red-600">{error}</p> : null}
          <button type="button" className="btn-primary" onClick={saveAdminFields} disabled={saving}>
            {saving ? "Saving..." : "Save changes"}
          </button>
          <p className="text-xs text-ink-muted">
            Line item price/quantity edits are supported via the API (PATCH /api/invoices/{"{id}"}) but not yet
            exposed in this screen.
          </p>
        </div>
      ) : null}
    </div>
  );
}
