"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/apiClient";
import type { Invoice } from "@/types/models";

function money(v: string) {
  return `$${Number(v).toFixed(2)}`;
}

export default function PriceReviewPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);

  function load() {
    setLoading(true);
    api
      .get<Invoice[]>("/api/invoices")
      .then((all) => setInvoices(all.filter((i) => i.needsReview)))
      .finally(() => setLoading(false));
  }

  useEffect(load, []);

  async function markReviewed(id: string) {
    await api.post(`/api/invoices/${id}/review`, {});
    load();
  }

  return (
    <div>
      <h1 className="mb-1 text-xl font-semibold">Price Review Queue</h1>
      <p className="mb-4 text-sm text-ink-muted">
        Invoices with at least one line item priced away from the customer&apos;s standard group price.
      </p>

      {loading ? (
        <p className="text-sm text-ink-muted">Loading...</p>
      ) : invoices.length === 0 ? (
        <p className="text-sm text-ink-muted">Nothing to review.</p>
      ) : (
        <ul className="space-y-2">
          {invoices.map((inv) => (
            <li key={inv.id} className="card">
              <div className="flex items-center justify-between">
                <Link href={`/invoices/${inv.id}`} className="font-medium text-brand-700">
                  {inv.invoiceNumber}
                </Link>
                <span>{money(inv.total)}</span>
              </div>
              <div className="mt-1 flex items-center justify-between text-sm text-ink-muted">
                <span>
                  {inv.customer.name} &middot; {inv.salesman.name}
                </span>
                <span>{new Date(inv.invoiceDate).toLocaleDateString()}</span>
              </div>
              <ul className="mt-2 space-y-1 text-xs text-status-reviewFg">
                {inv.lineItems
                  .filter((l) => l.overridden)
                  .map((l) => (
                    <li key={l.id}>
                      {l.description}: standard {money(l.computedUnitPrice)} &rarr; billed{" "}
                      {money(l.finalUnitPrice)}
                    </li>
                  ))}
              </ul>
              <button className="btn-secondary mt-3" onClick={() => markReviewed(inv.id)}>
                Mark reviewed
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
