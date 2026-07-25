"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiError } from "@/lib/apiClient";
import { SearchSelect } from "@/components/SearchSelect";
import type { Customer, Item, Invoice } from "@/types/models";

type DraftLine = {
  key: string;
  itemId: string;
  label: string;
  description: string;
  qty: string;
  computedUnitPrice: string;
  finalUnitPrice: string;
};

function money(v: number) {
  return `$${v.toFixed(2)}`;
}

export default function NewInvoicePage() {
  const router = useRouter();

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [prices, setPrices] = useState<Record<string, string>>({});
  const [pricesLoading, setPricesLoading] = useState(false);

  const [lines, setLines] = useState<DraftLine[]>([]);
  const [pickedItemId, setPickedItemId] = useState<string | null>(null);
  const [pickedQty, setPickedQty] = useState("1");

  const [invoiceDate, setInvoiceDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState("");
  const [notes, setNotes] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api.get<Customer[]>("/api/customers").then(setCustomers).catch(() => {});
    api.get<Item[]>("/api/items").then(setItems).catch(() => {});
  }, []);

  useEffect(() => {
    if (!customerId) {
      setPrices({});
      return;
    }
    setPricesLoading(true);
    api
      .get<Record<string, string>>(`/api/customers/${customerId}/pricing`)
      .then(setPrices)
      .catch(() => setError("Could not load pricing for this customer."))
      .finally(() => setPricesLoading(false));
  }, [customerId]);

  const customerOptions = useMemo(
    () => customers.map((c) => ({ id: c.id, label: c.name, sublabel: `PAN ${c.pan?.code}` })),
    [customers]
  );
  const itemOptions = useMemo(() => items.map((i) => ({ id: i.id, label: `${i.name} (${i.sku})` })), [items]);

  function addLine() {
    if (!pickedItemId) return;
    const item = items.find((i) => i.id === pickedItemId);
    if (!item) return;
    const computed = prices[pickedItemId];
    if (computed === undefined) {
      setError(`No price is set up for "${item.name}" with this customer's pricing group yet. Ask an admin to add one.`);
      return;
    }
    setError(null);
    setLines((prev) => [
      ...prev,
      {
        key: `${item.id}-${Date.now()}`,
        itemId: item.id,
        label: `${item.name} (${item.unit})`,
        description: item.name,
        qty: pickedQty || "1",
        computedUnitPrice: computed,
        finalUnitPrice: computed,
      },
    ]);
    setPickedItemId(null);
    setPickedQty("1");
  }

  function updateLine(key: string, patch: Partial<DraftLine>) {
    setLines((prev) => prev.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  }

  function removeLine(key: string) {
    setLines((prev) => prev.filter((l) => l.key !== key));
  }

  const subtotal = lines.reduce((sum, l) => sum + Number(l.qty || 0) * Number(l.finalUnitPrice || 0), 0);
  const anyOverridden = lines.some((l) => Number(l.finalUnitPrice) !== Number(l.computedUnitPrice));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!customerId) return setError("Select a customer.");
    if (lines.length === 0) return setError("Add at least one line item.");

    setSubmitting(true);
    try {
      const invoice = await api.post<Invoice>("/api/invoices", {
        customerId,
        invoiceDate,
        dueDate: dueDate || null,
        notes: notes || null,
        lineItems: lines.map((l) => ({
          itemId: l.itemId,
          description: l.description,
          qty: l.qty,
          unitPriceOverride: l.finalUnitPrice,
        })),
      });
      router.push(`/invoices/${invoice.id}`);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed to create invoice.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <h1 className="mb-4 text-xl font-semibold">New Invoice</h1>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="card">
          <label className="field-label">Customer</label>
          <SearchSelect
            options={customerOptions}
            value={customerId}
            onChange={setCustomerId}
            placeholder="Search customers..."
          />
        </div>

        {customerId ? (
          <div className="card">
            <label className="field-label">Add item</label>
            <div className="mb-2">
              <SearchSelect
                options={itemOptions}
                value={pickedItemId}
                onChange={setPickedItemId}
                placeholder="Search items..."
              />
            </div>
            <div className="flex gap-2">
              <input
                type="number"
                min="0"
                step="0.01"
                className="field-input w-24"
                value={pickedQty}
                onChange={(e) => setPickedQty(e.target.value)}
                placeholder="Qty"
              />
              <button
                type="button"
                className="btn-secondary"
                onClick={addLine}
                disabled={!pickedItemId || pricesLoading}
              >
                Add
              </button>
            </div>
          </div>
        ) : null}

        {lines.length > 0 ? (
          <div className="card space-y-3">
            {lines.map((line) => {
              const overridden = Number(line.finalUnitPrice) !== Number(line.computedUnitPrice);
              return (
                <div key={line.key} className="border-b border-line pb-3 last:border-0 last:pb-0">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">{line.label}</span>
                    <button
                      type="button"
                      className="text-xs text-red-600"
                      onClick={() => removeLine(line.key)}
                    >
                      Remove
                    </button>
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    <div>
                      <label className="field-label text-xs">Qty</label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        className="field-input"
                        value={line.qty}
                        onChange={(e) => updateLine(line.key, { qty: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="field-label text-xs">Unit price</label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        className="field-input"
                        value={line.finalUnitPrice}
                        onChange={(e) => updateLine(line.key, { finalUnitPrice: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="field-label text-xs">Line total</label>
                      <div className="py-2.5 text-sm font-medium">
                        {money(Number(line.qty || 0) * Number(line.finalUnitPrice || 0))}
                      </div>
                    </div>
                  </div>
                  {overridden ? (
                    <p className="mt-1 text-xs text-status-reviewFg">
                      Price differs from the standard {money(Number(line.computedUnitPrice))} — this invoice
                      will be flagged for admin review.
                    </p>
                  ) : null}
                </div>
              );
            })}
            <div className="flex justify-end pt-2 text-base font-semibold">
              Total: {money(subtotal)}
            </div>
            {anyOverridden ? (
              <p className="text-xs font-medium text-status-reviewFg">
                This invoice has one or more overridden prices and will appear in the admin price-review queue.
              </p>
            ) : null}
          </div>
        ) : null}

        <div className="card grid grid-cols-2 gap-3">
          <div>
            <label className="field-label">Invoice date</label>
            <input
              type="date"
              className="field-input"
              value={invoiceDate}
              onChange={(e) => setInvoiceDate(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="field-label">Due date</label>
            <input type="date" className="field-input" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </div>
          <div className="col-span-2">
            <label className="field-label">Notes</label>
            <textarea className="field-input" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
        </div>

        {error ? <p className="text-sm text-red-600">{error}</p> : null}

        <button type="submit" className="btn-primary w-full" disabled={submitting}>
          {submitting ? "Creating..." : "Create Invoice"}
        </button>
      </form>
    </div>
  );
}
