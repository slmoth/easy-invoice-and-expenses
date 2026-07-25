"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { api, ApiError } from "@/lib/apiClient";
import type { UserSummary, Role } from "@/types/models";

const emptyForm = { email: "", name: "", role: "SALESMAN" as Role, password: "" };

export default function UsersPage() {
  const { data: session } = useSession();
  const [users, setUsers] = useState<UserSummary[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function load() {
    api.get<UserSummary[]>("/api/users").then(setUsers).catch(() => {});
  }

  useEffect(load, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await api.post("/api/users", form);
      setForm(emptyForm);
      setShowForm(false);
      load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed to create user");
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(user: UserSummary) {
    try {
      await api.patch(`/api/users/${user.id}`, { active: !user.active });
      load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed to update user");
    }
  }

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-semibold">Users</h1>
        <button className="btn-primary" onClick={() => setShowForm((v) => !v)}>
          {showForm ? "Cancel" : "+ New User"}
        </button>
      </div>

      {showForm ? (
        <form onSubmit={handleCreate} className="card mb-4 grid grid-cols-2 gap-3">
          <div>
            <label className="field-label">Name</label>
            <input
              className="field-input"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
          <div>
            <label className="field-label">Email</label>
            <input
              type="email"
              className="field-input"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </div>
          <div>
            <label className="field-label">Role</label>
            <select
              className="field-input"
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value as Role })}
            >
              <option value="SALESMAN">Salesman</option>
              <option value="ADMIN">Admin</option>
            </select>
          </div>
          <div>
            <label className="field-label">Temporary password</label>
            <input
              type="text"
              className="field-input"
              required
              minLength={8}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
          </div>
          {error ? <p className="col-span-2 text-sm text-red-600">{error}</p> : null}
          <button type="submit" className="btn-primary col-span-2" disabled={saving}>
            {saving ? "Saving..." : "Create user"}
          </button>
        </form>
      ) : null}

      <ul className="space-y-2">
        {users.map((u) => (
          <li key={u.id} className="card flex items-center justify-between">
            <div>
              <p className="font-medium">
                {u.name} {!u.active ? <span className="text-xs text-ink-muted">(inactive)</span> : null}
              </p>
              <p className="text-sm text-ink-muted">
                {u.email} &middot; {u.role}
              </p>
            </div>
            <button
              className="btn-secondary"
              onClick={() => toggleActive(u)}
              disabled={u.id === session?.user.id}
              title={u.id === session?.user.id ? "You cannot deactivate your own account" : undefined}
            >
              {u.active ? "Deactivate" : "Activate"}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
