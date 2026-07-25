"use client";

import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/apiClient";
import type { Category } from "@/types/models";

export default function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function load() {
    api.get<Category[]>("/api/categories").then(setCategories).catch(() => {});
  }

  useEffect(load, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await api.post("/api/categories", { name });
      setName("");
      load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed to create category");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <h1 className="mb-1 text-xl font-semibold">Categories</h1>
      <p className="mb-4 text-sm text-ink-muted">
        Every item is assigned one category. Markups are set per PAN/category on the Pricing page, not per item —
        so any new item in an existing category prices correctly right away.
      </p>

      <form onSubmit={handleCreate} className="card mb-4 flex items-end gap-3">
        <div className="flex-1">
          <label className="field-label">New category name</label>
          <input className="field-input" required value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <button type="submit" className="btn-primary" disabled={saving}>
          {saving ? "Adding..." : "Add"}
        </button>
      </form>
      {error ? <p className="mb-4 text-sm text-red-600">{error}</p> : null}

      <ul className="space-y-2">
        {categories.map((c) => (
          <li key={c.id} className="card">
            {c.name}
          </li>
        ))}
        {categories.length === 0 ? <p className="text-sm text-ink-muted">No categories yet.</p> : null}
      </ul>
    </div>
  );
}
