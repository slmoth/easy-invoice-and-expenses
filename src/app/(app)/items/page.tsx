"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/apiClient";
import type { Item, Category } from "@/types/models";

const emptyForm = { sku: "", name: "", unit: "ea", cost: "", categoryId: "", taxable: true };

export default function ItemsPage() {
  const [items, setItems] = useState<Item[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function load() {
    api.get<Item[]>("/api/items?active=false").then(setItems).catch(() => {});
    api.get<Category[]>("/api/categories").then(setCategories).catch(() => {});
  }

  useEffect(load, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await api.post("/api/items", form);
      setForm(emptyForm);
      setShowForm(false);
      load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed to create item");
    } finally {
      setSaving(false);
    }
  }

  async function changeCategory(item: Item, categoryId: string) {
    await api.patch(`/api/items/${item.id}`, { categoryId });
    load();
  }

  async function toggleTaxable(item: Item) {
    await api.patch(`/api/items/${item.id}`, { taxable: !item.taxable });
    load();
  }

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-semibold">Items</h1>
        <button className="btn-primary" onClick={() => setShowForm((v) => !v)}>
          {showForm ? "Cancel" : "+ New Item"}
        </button>
      </div>

      <p className="mb-4 text-sm text-ink-muted">
        Each item needs a category so it prices correctly for every PAN. Manage categories on the{" "}
        <Link href="/categories" className="text-brand-700 underline">
          Categories
        </Link>{" "}
        page, and set markups per PAN/category on the{" "}
        <Link href="/pricing" className="text-brand-700 underline">
          Pricing
        </Link>{" "}
        page. Most items are taxable — uncheck it only for items exempt from sales tax.
      </p>

      {showForm ? (
        <form onSubmit={handleCreate} className="card mb-4 grid grid-cols-2 gap-3">
          <div>
            <label className="field-label">SKU</label>
            <input
              className="field-input"
              required
              value={form.sku}
              onChange={(e) => setForm({ ...form, sku: e.target.value })}
            />
          </div>
          <div>
            <label className="field-label">Unit</label>
            <input
              className="field-input"
              required
              value={form.unit}
              onChange={(e) => setForm({ ...form, unit: e.target.value })}
            />
          </div>
          <div className="col-span-2">
            <label className="field-label">Name</label>
            <input
              className="field-input"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
          <div>
            <label className="field-label">Cost</label>
            <input
              type="number"
              step="0.01"
              min="0"
              className="field-input"
              required
              value={form.cost}
              onChange={(e) => setForm({ ...form, cost: e.target.value })}
            />
          </div>
          <div>
            <label className="field-label">Category</label>
            <select
              className="field-input"
              required
              value={form.categoryId}
              onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
            >
              <option value="">Select...</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <label className="col-span-2 flex items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={form.taxable}
              onChange={(e) => setForm({ ...form, taxable: e.target.checked })}
            />
            Subject to sales tax
          </label>
          {error ? <p className="col-span-2 text-sm text-red-600">{error}</p> : null}
          <button type="submit" className="btn-primary col-span-2" disabled={saving}>
            {saving ? "Saving..." : "Create item"}
          </button>
        </form>
      ) : null}

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[600px] text-sm">
          <thead>
            <tr className="border-b border-line text-left text-xs uppercase text-ink-muted">
              <th className="pb-2">Item</th>
              <th className="pb-2 text-right">Cost</th>
              <th className="pb-2 pl-3">Category</th>
              <th className="pb-2 pl-3 text-center">Taxable</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id} className="border-b border-line last:border-0">
                <td className="py-2">
                  {item.name}
                  <div className="text-xs text-ink-muted">{item.sku}</div>
                </td>
                <td className="py-2 text-right">${Number(item.cost).toFixed(2)}</td>
                <td className="py-2 pl-3">
                  <select
                    className="field-input"
                    value={item.categoryId ?? ""}
                    onChange={(e) => changeCategory(item, e.target.value)}
                  >
                    <option value="">Unassigned</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="py-2 pl-3 text-center">
                  <input type="checkbox" checked={item.taxable} onChange={() => toggleTaxable(item)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
