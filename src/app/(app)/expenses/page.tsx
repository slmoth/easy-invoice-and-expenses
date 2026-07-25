"use client";

import { useEffect, useState, useCallback } from "react";
import { api, ApiError } from "@/lib/apiClient";
import type { Expense, PaymentMethod } from "@/types/models";

const emptyForm = {
  payee: "",
  amount: "",
  date: new Date().toISOString().slice(0, 10),
  category: "",
  paymentMethod: "CASH" as PaymentMethod,
  notes: "",
};

function money(v: string) {
  return `$${Number(v).toFixed(2)}`;
}

export default function ExpensesPage() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [payee, setPayee] = useState("");
  const [category, setCategory] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const load = useCallback(() => {
    const params = new URLSearchParams();
    if (payee) params.set("payee", payee);
    if (category) params.set("category", category);
    if (paymentMethod) params.set("paymentMethod", paymentMethod);
    if (dateFrom) params.set("dateFrom", dateFrom);
    if (dateTo) params.set("dateTo", dateTo);
    api.get<Expense[]>(`/api/expenses?${params.toString()}`).then(setExpenses).catch(() => {});
  }, [payee, category, paymentMethod, dateFrom, dateTo]);

  useEffect(load, [load]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await api.post("/api/expenses", form);
      setForm(emptyForm);
      setShowForm(false);
      load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed to create expense");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-semibold">Expenses</h1>
        <button className="btn-primary" onClick={() => setShowForm((v) => !v)}>
          {showForm ? "Cancel" : "+ New Expense"}
        </button>
      </div>

      {showForm ? (
        <form onSubmit={handleCreate} className="card mb-4 grid grid-cols-2 gap-3">
          <div>
            <label className="field-label">Payee</label>
            <input
              className="field-input"
              required
              value={form.payee}
              onChange={(e) => setForm({ ...form, payee: e.target.value })}
            />
          </div>
          <div>
            <label className="field-label">Amount</label>
            <input
              type="number"
              step="0.01"
              min="0"
              className="field-input"
              required
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
            />
          </div>
          <div>
            <label className="field-label">Date</label>
            <input
              type="date"
              className="field-input"
              required
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
            />
          </div>
          <div>
            <label className="field-label">Category</label>
            <input
              className="field-input"
              required
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              placeholder="Fuel, Supplies, Rent..."
            />
          </div>
          <div>
            <label className="field-label">Payment method</label>
            <select
              className="field-input"
              value={form.paymentMethod}
              onChange={(e) => setForm({ ...form, paymentMethod: e.target.value as PaymentMethod })}
            >
              <option value="CASH">Cash</option>
              <option value="CREDIT">Credit</option>
              <option value="ACH">ACH</option>
              <option value="CHECK">Check</option>
            </select>
          </div>
          <div className="col-span-2">
            <label className="field-label">Notes</label>
            <textarea
              className="field-input"
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>
          {error ? <p className="col-span-2 text-sm text-red-600">{error}</p> : null}
          <button type="submit" className="btn-primary col-span-2" disabled={saving}>
            {saving ? "Saving..." : "Add expense"}
          </button>
        </form>
      ) : null}

      <div className="card mb-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
        <input className="field-input" placeholder="Payee" value={payee} onChange={(e) => setPayee(e.target.value)} />
        <input
          className="field-input"
          placeholder="Category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        />
        <select className="field-input" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
          <option value="">All methods</option>
          <option value="CASH">Cash</option>
          <option value="CREDIT">Credit</option>
          <option value="ACH">ACH</option>
          <option value="CHECK">Check</option>
        </select>
        <input type="date" className="field-input" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
        <input type="date" className="field-input" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
      </div>

      <ul className="space-y-2">
        {expenses.map((e) => (
          <li key={e.id} className="card flex items-center justify-between">
            <div>
              <p className="font-medium">{e.payee}</p>
              <p className="text-sm text-ink-muted">
                {e.category} &middot; {e.paymentMethod} &middot; {new Date(e.date).toLocaleDateString()}
              </p>
            </div>
            <span className="font-semibold">{money(e.amount)}</span>
          </li>
        ))}
        {expenses.length === 0 ? <p className="text-sm text-ink-muted">No expenses found.</p> : null}
      </ul>
    </div>
  );
}
