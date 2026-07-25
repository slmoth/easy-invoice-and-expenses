"use client";

import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/apiClient";
import type { Pan, Category, PanCategoryMarkup } from "@/types/models";

type Matrix = { pans: Pan[]; categories: Category[]; markups: PanCategoryMarkup[] };

export default function PricingPage() {
  const [matrix, setMatrix] = useState<Matrix | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [newPanCode, setNewPanCode] = useState("");
  const [newPanLabel, setNewPanLabel] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function load() {
    api.get<Matrix>("/api/pricing-matrix").then(setMatrix).catch(() => {});
  }

  useEffect(load, []);

  function cellKey(panId: string, categoryId: string) {
    return `${panId}:${categoryId}`;
  }

  function cellValue(panId: string, categoryId: string): string {
    const key = cellKey(panId, categoryId);
    if (drafts[key] !== undefined) return drafts[key];
    return matrix?.markups.find((m) => m.panId === panId && m.categoryId === categoryId)?.markupPercent ?? "";
  }

  async function saveCell(panId: string, categoryId: string) {
    const value = cellValue(panId, categoryId);
    if (value === "") return;
    await api.patch("/api/pricing-matrix", { panId, categoryId, markupPercent: value });
    load();
  }

  async function addPan(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await api.post("/api/pans", { code: newPanCode, label: newPanLabel || undefined });
      setNewPanCode("");
      setNewPanLabel("");
      load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed to create PAN");
    } finally {
      setSaving(false);
    }
  }

  if (!matrix) return <p className="text-sm text-ink-muted">Loading...</p>;

  return (
    <div>
      <h1 className="mb-1 text-xl font-semibold">Pricing</h1>
      <p className="mb-4 text-sm text-ink-muted">
        Set the markup % each PAN pays for each category, e.g. a 60 here means a $10-cost item bills at $16 for a
        customer on that PAN. Customers are assigned a PAN on the Customers page.
      </p>

      <form onSubmit={addPan} className="card mb-4 flex flex-wrap items-end gap-3">
        <div>
          <label className="field-label">New PAN code</label>
          <input
            className="field-input w-32"
            required
            value={newPanCode}
            onChange={(e) => setNewPanCode(e.target.value)}
            placeholder="e.g. 13"
          />
        </div>
        <div className="flex-1">
          <label className="field-label">Label (optional)</label>
          <input
            className="field-input"
            value={newPanLabel}
            onChange={(e) => setNewPanLabel(e.target.value)}
            placeholder="e.g. Preferred"
          />
        </div>
        <button type="submit" className="btn-primary" disabled={saving}>
          {saving ? "Adding..." : "Add PAN"}
        </button>
      </form>
      {error ? <p className="mb-4 text-sm text-red-600">{error}</p> : null}

      {matrix.pans.length === 0 || matrix.categories.length === 0 ? (
        <p className="text-sm text-ink-muted">
          Add at least one PAN above and one{" "}
          <a href="/categories" className="text-brand-700 underline">
            category
          </a>{" "}
          to start setting markups.
        </p>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs uppercase text-ink-muted">
                <th className="pb-2 pr-3">PAN</th>
                {matrix.categories.map((c) => (
                  <th key={c.id} className="pb-2 pl-3 text-right">
                    {c.name} %
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {matrix.pans.map((pan) => (
                <tr key={pan.id} className="border-b border-line last:border-0">
                  <td className="py-2 pr-3 font-medium">
                    {pan.code}
                    {pan.label ? <div className="text-xs font-normal text-ink-muted">{pan.label}</div> : null}
                  </td>
                  {matrix.categories.map((cat) => (
                    <td key={cat.id} className="py-2 pl-3 text-right">
                      <input
                        type="number"
                        step="0.01"
                        className="w-20 rounded border border-line px-2 py-1 text-right"
                        value={cellValue(pan.id, cat.id)}
                        onChange={(e) =>
                          setDrafts((d) => ({ ...d, [cellKey(pan.id, cat.id)]: e.target.value }))
                        }
                        onBlur={() => saveCell(pan.id, cat.id)}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
