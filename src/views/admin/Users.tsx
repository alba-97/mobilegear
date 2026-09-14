"use client";

import React, { useEffect, useState } from "react";
import AdminLayout from "../../components/AdminLayout";
import { adminUserService, AdminUser } from "../../services/admin-user.service";
import { useDebounce } from "../../hooks/useDebounce";
import Spinner from "../../components/Spinner";

const Users: React.FC = () => {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const debouncedSearch = useDebounce(search, 400);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    adminUserService
      .getAll(debouncedSearch)
      .then(({ users: rows }) => {
        if (!cancelled) {
          setUsers(rows);
          setError(null);
        }
      })
      .catch(() => {
        if (!cancelled) setError("Failed to load users");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [debouncedSearch]);

  const handleRoleChange = async (user: AdminUser, role: string) => {
    if (role === user.role) return;
    if (!window.confirm(`Change ${user.email} to ${role}?`)) return;
    try {
      const updated = await adminUserService.setRole(user.id, role);
      setUsers((prev) =>
        prev.map((entry) => (entry.id === updated.id ? { ...entry, role: updated.role } : entry)),
      );
      setError(null);
    } catch {
      setError("Failed to update role");
    }
  };

  if (loading) return <Spinner />;

  return (
    <AdminLayout>
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
        <h1 data-test="users-heading" className="font-display font-bold text-[#F0EEFF] text-2xl">
          Users
        </h1>
        <input
          data-test="users-search"
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name or email..."
          className="bg-[#13131C] border border-[#252535] text-[#F0EEFF] rounded-lg px-4 py-2 font-body text-sm focus:outline-none focus:border-[#FF4500] transition-colors placeholder-[#3A3A4A] w-full sm:w-64"
        />
      </div>

      {error && (
        <p data-test="users-error" className="text-center text-[#FF4500] font-body text-sm mb-6">
          {error}
        </p>
      )}

      {users.length === 0 ? (
        <p data-test="users-empty" className="text-center text-[#7A7A8C] font-body py-12">
          No users found.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[#252535]">
          <table data-test="users-table" className="min-w-full">
            <thead>
              <tr className="bg-[#1E1E2C] border-b border-[#252535]">
                {["User", "Role", "Orders", "Spent", "Joined", ""].map((head) => (
                  <th
                    key={head}
                    className="py-3 px-4 text-left font-body text-xs text-[#7A7A8C] uppercase tracking-wider"
                  >
                    {head}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="bg-[#13131C] divide-y divide-[#252535]">
              {users.map((user) => (
                <tr
                  key={user.id}
                  data-test="user-row"
                  className="hover:bg-[#1E1E2C] transition-colors"
                >
                  <td className="py-3 px-4">
                    <p
                      data-test="user-name"
                      className="font-body text-sm text-[#F0EEFF] font-medium"
                    >
                      {user.firstName} {user.lastName}
                    </p>
                    <p className="font-body text-xs text-[#7A7A8C]">{user.email}</p>
                  </td>
                  <td className="py-3 px-4">
                    <select
                      data-test="user-role"
                      value={user.role}
                      onChange={(e) => handleRoleChange(user, e.target.value)}
                      className="bg-[#1E1E2C] border border-[#252535] text-[#9B9BAD] rounded-lg px-2 py-1.5 font-body text-xs focus:outline-none focus:border-[#FF4500] transition-colors"
                      aria-label={`Role for ${user.email}`}
                    >
                      <option value="user">user</option>
                      <option value="admin">admin</option>
                    </select>
                  </td>
                  <td
                    data-test="user-orders"
                    className="py-3 px-4 font-body text-sm text-[#9B9BAD]"
                  >
                    {user.orders}
                  </td>
                  <td
                    data-test="user-spent"
                    className="py-3 px-4 font-display font-bold text-[#FF4500] text-sm"
                  >
                    ${user.spent.toFixed(2)}
                  </td>
                  <td className="py-3 px-4 font-body text-sm text-[#9B9BAD]">
                    {new Date(user.createdAt).toLocaleDateString()}
                  </td>
                  <td className="py-3 px-4">
                    {user.role === "admin" && (
                      <span
                        data-test="user-admin-badge"
                        className="text-xs font-body font-semibold border rounded-full px-2.5 py-0.5 bg-[#FF4500]/10 text-[#FF6B47] border-[#FF4500]/20"
                      >
                        Admin
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminLayout>
  );
};

export default Users;
