"use client";

import { useEffect, useState } from "react";

import { api } from "@/lib/api";
import type { Role, User } from "@/lib/types";
import { Alert, Card, Select, Spinner } from "../ui";

export function UsersPanel({ currentUser }: { currentUser: User }) {
  const [users, setUsers] = useState<User[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.admin
      .users()
      .then(setUsers)
      .catch((err) => setError(err.message));
  }, []);

  const setRole = async (id: number, role: Role) => {
    setError(null);
    try {
      const updated = await api.admin.setRole(id, role);
      setUsers((prev) => prev?.map((u) => (u.id === id ? updated : u)) ?? null);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  if (!users) return error ? <Alert tone="error">{error}</Alert> : <Spinner />;

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">
        Grant the reviewer role only to qualified signers (ideally Deaf native signers or certified interpreters) of the
        languages they review.
      </p>
      {error && <Alert tone="error">{error}</Alert>}
      <Card className="divide-y divide-slate-100">
        {users.map((u) => (
          <div key={u.id} className="flex flex-col gap-2 p-4 md:flex-row md:items-center">
            <div className="flex-1">
              <p className="font-medium text-navy-900">{u.full_name || "—"}</p>
              <p className="text-sm text-slate-500">{u.email}</p>
            </div>
            <span className="text-xs text-slate-500">Joined {new Date(u.created_at).toLocaleDateString()}</span>
            <Select
              value={u.role}
              onChange={(e) => setRole(u.id, e.target.value as Role)}
              disabled={u.id === currentUser.id}
              className="md:w-40"
              aria-label={`Role for ${u.email}`}
            >
              <option value="user">User</option>
              <option value="reviewer">Reviewer</option>
              <option value="admin">Admin</option>
            </Select>
          </div>
        ))}
      </Card>
    </div>
  );
}
