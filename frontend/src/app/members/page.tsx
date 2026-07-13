"use client";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { membersApi, Member } from "@/lib/api";
import { Plus, Search, Pencil, Trash2, X, Users } from "lucide-react";

const emptyForm = { name: "", email: "", phone: "", address: "" };

export default function MembersPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editMember, setEditMember] = useState<Member | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");

  const { data: members = [], isLoading } = useQuery({
    queryKey: ["members", search],
    queryFn: () => membersApi.list(search || undefined),
  });

  const createMutation = useMutation({
    mutationFn: membersApi.create,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["members"] });
      closeForm();
    },
    onError: (e: any) => setError(e.response?.data?.detail || "Failed to create member"),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<Member> }) =>
      membersApi.update(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["members"] });
      closeForm();
    },
    onError: (e: any) => setError(e.response?.data?.detail || "Failed to update member"),
  });

  const deleteMutation = useMutation({
    mutationFn: membersApi.delete,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["members"] }),
    onError: (e: any) => alert(e.response?.data?.detail || "Failed to delete member"),
  });

  const toggleActiveMutation = useMutation({
    mutationFn: ({ id, is_active }: { id: number; is_active: boolean }) =>
      membersApi.update(id, { is_active }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["members"] }),
  });

  function openCreate() {
    setEditMember(null);
    setForm(emptyForm);
    setError("");
    setShowForm(true);
  }

  function openEdit(m: Member) {
    setEditMember(m);
    setForm({
      name: m.name,
      email: m.email,
      phone: m.phone || "",
      address: m.address || "",
    });
    setError("");
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditMember(null);
    setForm(emptyForm);
    setError("");
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const payload = {
      ...form,
      phone: form.phone || undefined,
      address: form.address || undefined,
    };
    if (editMember) {
      updateMutation.mutate({ id: editMember.id, data: payload });
    } else {
      createMutation.mutate(payload as any);
    }
  }

  const isSaving = createMutation.isPending || updateMutation.isPending;
  const activeCount = members.filter((m) => m.is_active).length;

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Members</h1>
          {!isLoading && (
            <p className="text-sm text-gray-400 mt-0.5">
              {members.length} member{members.length !== 1 ? "s" : ""} · {activeCount} active
            </p>
          )}
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition-colors text-sm font-medium"
        >
          <Plus size={16} /> Add Member
        </button>
      </div>

      {/* Search */}
      <div className="relative mb-6">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          type="text"
          placeholder="Search by name or email…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="input pl-9"
        />
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="flex items-center gap-3 text-gray-400 py-12 justify-center">
          <span className="spinner" /> Loading members…
        </div>
      ) : members.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center text-gray-400 gap-3">
          <Users size={48} className="text-gray-200" />
          <p className="text-lg font-medium">{search ? "No members match your search" : "No members yet"}</p>
          {!search && (
            <button onClick={openCreate} className="text-indigo-500 hover:underline text-sm">
              Register your first member →
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-100">
                  <th className="th">Name</th>
                  <th className="th">Email</th>
                  <th className="th">Phone</th>
                  <th className="th">Joined</th>
                  <th className="th">Status</th>
                  <th className="th" />
                </tr>
              </thead>
              <tbody>
                {members.map((m) => (
                  <tr key={m.id} className="border-t border-gray-50 hover:bg-indigo-50/30 transition-colors">
                    <td className="px-4 py-3 font-medium text-gray-800">{m.name}</td>
                    <td className="px-4 py-3 text-gray-600">{m.email}</td>
                    <td className="px-4 py-3 text-gray-500">{m.phone || "—"}</td>
                    <td className="px-4 py-3 text-gray-400 text-xs">
                      {new Date(m.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() =>
                          toggleActiveMutation.mutate({ id: m.id, is_active: !m.is_active })
                        }
                        title={m.is_active ? "Click to deactivate" : "Click to activate"}
                        className={`px-2 py-0.5 rounded-full text-xs font-medium transition-colors ${
                          m.is_active
                            ? "bg-green-100 text-green-700 hover:bg-green-200"
                            : "bg-gray-100 text-gray-500 hover:bg-gray-200"
                        }`}
                      >
                        {m.is_active ? "Active" : "Inactive"}
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2 justify-end">
                        <button
                          onClick={() => openEdit(m)}
                          className="text-indigo-400 hover:text-indigo-600 transition-colors"
                          title="Edit member"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          onClick={() => {
                            if (confirm(`Delete "${m.name}"?`)) deleteMutation.mutate(m.id);
                          }}
                          className="text-red-400 hover:text-red-600 transition-colors"
                          title="Delete member"
                          disabled={deleteMutation.isPending}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal */}
      {showForm && (
        <div
          className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4"
          onClick={(e) => { if (e.target === e.currentTarget) closeForm(); }}
        >
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6 relative">
            <button
              onClick={closeForm}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 transition-colors"
              aria-label="Close"
            >
              <X size={20} />
            </button>
            <h2 className="text-lg font-semibold mb-4">
              {editMember ? "Edit Member" : "Add Member"}
            </h2>

            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-3 py-2 mb-4">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3">
              <input
                type="text"
                placeholder="Full name *"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
                className="input"
              />
              <input
                type="email"
                placeholder="Email *"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                required
                className="input"
              />
              <input
                type="tel"
                placeholder="Phone (optional)"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="input"
              />
              <textarea
                placeholder="Address (optional)"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="input resize-none"
                rows={2}
              />
              <button
                type="submit"
                disabled={isSaving}
                className="w-full bg-indigo-600 text-white py-2 rounded-lg hover:bg-indigo-700 transition-colors font-medium flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {isSaving && <span className="spinner !w-4 !h-4 !border-white/40 !border-t-white" />}
                {editMember ? "Update Member" : "Add Member"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
