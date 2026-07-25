"use client";

import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/apiClient";
import type { Customer, Pan } from "@/types/models";

const emptyForm = {
  name: "",
  contactName: "",
  phone: "",
  email: "",
  address: "",
  panId: "",
};

export default function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [pans, setPans] = useState<Pan[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function load() {
    api.get<Customer[]>("/api/customers?active=false").then(setCustomers).catch(() => {});
    api.get<Pan[]>("/api/pans").then(setPans).catch(() => {});
  }

  useEffect(load, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await api.post("/api/customers", form);
      setForm(emptyForm);
      setShowForm(false);
      load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed to create customer");
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(customer: Customer) {
    await api.patch(`/api/customers/${customer.id}`, { active: !customer.active });
    load();
  }

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-semibold">Customers</h1>
        <button className="btn-primary" onClick={() => setShowForm((v) => !v)}>
          {showForm ? "Cancel" : "+ New Customer"}
        </button>
      </div>

      {showForm ? (
        <form onSubmit={handleCreate} className="card mb-4 grid grid-cols-2 gap-3">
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
            <label className="field-label">Contact name</label>
            <input
              className="field-input"
              value={form.contactName}
              onChange={(e) => setForm({ ...form, contactName: e.target.value })}
            />
          </div>
          <div>
            <label className="field-label">Phone</label>
            <input
              className="field-input"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </div>
          <div>
            <label className="field-label">Email</label>
            <input
              type="email"
              className="field-input"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </div>
          <div>
            <label className="field-label">PAN</label>
            <select
              className="field-input"
              required
              value={form.panId}
              onChange={(e) => setForm({ ...form, panId: e.target.value })}
            >
              <option value="">Select...</option>
              {pans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code}
                  {p.label ? ` — ${p.label}` : ""}
                </option>
              ))}
            </select>
          </div>
          <div className="col-span-2">
            <label className="field-label">Address</label>
            <input
              className="field-input"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
          </div>
          {error ? <p className="col-span-2 text-sm text-red-600">{error}</p> : null}
          <button type="submit" className="btn-primary col-span-2" disabled={saving}>
            {saving ? "Saving..." : "Create customer"}
          </button>
        </form>
      ) : null}

      <ul className="space-y-2">
        {customers.map((c) => (
          <li key={c.id} className="card flex items-center justify-between">
            <div>
              <p className="font-medium">
                {c.name} {!c.active ? <span className="text-xs text-ink-muted">(inactive)</span> : null}
              </p>
              <p className="text-sm text-ink-muted">
                PAN {c.pan.code}
                {c.pan.label ? ` — ${c.pan.label}` : ""}
              </p>
              {c.contactName ? <p className="text-xs text-ink-muted">{c.contactName}</p> : null}
            </div>
            <button className="btn-secondary" onClick={() => toggleActive(c)}>
              {c.active ? "Deactivate" : "Activate"}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
