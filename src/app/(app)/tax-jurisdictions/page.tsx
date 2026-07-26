"use client";

import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/apiClient";
import type { TaxJurisdiction } from "@/types/models";

const emptyForm = { state: "", county: "", stateRate: "", countyRate: "" };

export default function TaxJurisdictionsPage() {
  const [jurisdictions, setJurisdictions] = useState<TaxJurisdiction[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, { stateRate: string; countyRate: string }>>({});

  function load() {
    api.get<TaxJurisdiction[]>("/api/tax-jurisdictions").then(setJurisdictions).catch(() => {});
  }

  useEffect(load, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await api.post("/api/tax-jurisdictions", {
        state: form.state,
        county: form.county || undefined,
        stateRate: form.stateRate,
        countyRate: form.countyRate || undefined,
      });
      setForm(emptyForm);
      setShowForm(false);
      load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed to create jurisdiction");
    } finally {
      setSaving(false);
    }
  }

  function draftFor(j: TaxJurisdiction) {
    return drafts[j.id] ?? { stateRate: j.stateRate, countyRate: j.countyRate };
  }

  async function saveRates(j: TaxJurisdiction) {
    const draft = draftFor(j);
    await api.patch(`/api/tax-jurisdictions/${j.id}`, {
      stateRate: draft.stateRate,
      countyRate: draft.countyRate,
    });
    load();
  }

  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <h1 className="text-xl font-semibold">Tax Jurisdictions</h1>
        <button className="btn-primary" onClick={() => setShowForm((v) => !v)}>
          {showForm ? "Cancel" : "+ New Jurisdiction"}
        </button>
      </div>
      <p className="mb-4 text-sm text-ink-muted">
        Each customer is assigned one jurisdiction on the Customers page, which sets the state and county sales tax
        rate applied to their invoices. Leave county blank for a flat state-wide rate.
      </p>

      {showForm ? (
        <form onSubmit={handleCreate} className="card mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div>
            <label className="field-label">State (2-letter)</label>
            <input
              className="field-input"
              required
              maxLength={2}
              placeholder="OH"
              value={form.state}
              onChange={(e) => setForm({ ...form, state: e.target.value })}
            />
          </div>
          <div>
            <label className="field-label">County (optional)</label>
            <input
              className="field-input"
              placeholder="Franklin"
              value={form.county}
              onChange={(e) => setForm({ ...form, county: e.target.value })}
            />
          </div>
          <div>
            <label className="field-label">State rate %</label>
            <input
              type="number"
              step="0.001"
              min="0"
              className="field-input"
              required
              placeholder="5.75"
              value={form.stateRate}
              onChange={(e) => setForm({ ...form, stateRate: e.target.value })}
            />
          </div>
          <div>
            <label className="field-label">County rate %</label>
            <input
              type="number"
              step="0.001"
              min="0"
              className="field-input"
              placeholder="1.25"
              value={form.countyRate}
              onChange={(e) => setForm({ ...form, countyRate: e.target.value })}
            />
          </div>
          {error ? <p className="col-span-2 text-sm text-red-600 sm:col-span-4">{error}</p> : null}
          <button type="submit" className="btn-primary col-span-2 sm:col-span-4" disabled={saving}>
            {saving ? "Adding..." : "Add jurisdiction"}
          </button>
        </form>
      ) : null}

      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line text-left text-xs uppercase text-ink-muted">
              <th className="pb-2">State</th>
              <th className="pb-2">County</th>
              <th className="pb-2 text-right">State rate %</th>
              <th className="pb-2 text-right">County rate %</th>
              <th className="pb-2"></th>
            </tr>
          </thead>
          <tbody>
            {jurisdictions.map((j) => {
              const draft = draftFor(j);
              return (
                <tr key={j.id} className="border-b border-line last:border-0">
                  <td className="py-2 font-medium">{j.state}</td>
                  <td className="py-2 text-ink-muted">{j.county ?? <span className="italic">flat</span>}</td>
                  <td className="py-2 text-right">
                    <input
                      type="number"
                      step="0.001"
                      className="w-24 rounded border border-line px-2 py-1 text-right"
                      value={draft.stateRate}
                      onChange={(e) =>
                        setDrafts((d) => ({ ...d, [j.id]: { ...draft, stateRate: e.target.value } }))
                      }
                      onBlur={() => saveRates(j)}
                    />
                  </td>
                  <td className="py-2 text-right">
                    <input
                      type="number"
                      step="0.001"
                      className="w-24 rounded border border-line px-2 py-1 text-right"
                      value={draft.countyRate}
                      onChange={(e) =>
                        setDrafts((d) => ({ ...d, [j.id]: { ...draft, countyRate: e.target.value } }))
                      }
                      onBlur={() => saveRates(j)}
                    />
                  </td>
                  <td></td>
                </tr>
              );
            })}
            {jurisdictions.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-4 text-center text-ink-muted">
                  No jurisdictions yet.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
