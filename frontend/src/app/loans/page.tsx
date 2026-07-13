"use client";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { loansApi, booksApi, membersApi } from "@/lib/api";
import { Plus, X, RotateCcw, AlertTriangle, ArrowLeftRight } from "lucide-react";

type Filter = "all" | "active" | "overdue";

function isOverdue(loan: { is_returned: boolean; due_date: string }) {
  return !loan.is_returned && new Date(loan.due_date) < new Date();
}

function defaultDueDate() {
  const d = new Date();
  d.setDate(d.getDate() + 14);
  return d.toISOString().slice(0, 16);
}

export default function LoansPage() {
  const qc = useQueryClient();
  const [filter, setFilter] = useState<Filter>("all");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ book_id: "", member_id: "", due_date: "" });
  const [error, setError] = useState("");

  const { data: loans = [], isLoading } = useQuery({
    queryKey: ["loans", filter],
    queryFn: () =>
      loansApi.list({
        active_only: filter === "active",
        overdue_only: filter === "overdue",
      }),
  });

  const { data: books = [] } = useQuery({
    queryKey: ["books"],
    queryFn: () => booksApi.list(),
  });

  const { data: members = [] } = useQuery({
    queryKey: ["members"],
    queryFn: () => membersApi.list(),
  });

  const borrowMutation = useMutation({
    mutationFn: loansApi.borrow,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["loans"] });
      qc.invalidateQueries({ queryKey: ["books"] });
      closeForm();
    },
    onError: (e: any) => setError(e.response?.data?.detail || "Failed to borrow book"),
  });

  const returnMutation = useMutation({
    mutationFn: loansApi.returnBook,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["loans"] });
      qc.invalidateQueries({ queryKey: ["books"] });
    },
    onError: (e: any) => alert(e.response?.data?.detail || "Failed to return book"),
  });

  function closeForm() {
    setShowForm(false);
    setForm({ book_id: "", member_id: "", due_date: "" });
    setError("");
  }

  function openBorrow() {
    setForm({ book_id: "", member_id: "", due_date: defaultDueDate() });
    setError("");
    setShowForm(true);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    borrowMutation.mutate({
      book_id: Number(form.book_id),
      member_id: Number(form.member_id),
      due_date: new Date(form.due_date).toISOString(),
    });
  }

  // Derived counts for filter tab badges
  const activeCount = loans.filter((l) => !l.is_returned).length;
  const overdueCount = loans.filter(isOverdue).length;

  const filterConfig: { key: Filter; label: string; count?: number }[] = [
    { key: "all", label: "All", count: loans.length },
    { key: "active", label: "Active", count: filter === "all" ? activeCount : loans.length },
    { key: "overdue", label: "Overdue", count: filter === "all" ? overdueCount : loans.length },
  ];

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Loans</h1>
          {!isLoading && overdueCount > 0 && filter === "all" && (
            <p className="text-sm text-red-500 mt-0.5 flex items-center gap-1">
              <AlertTriangle size={13} /> {overdueCount} overdue loan{overdueCount !== 1 ? "s" : ""}
            </p>
          )}
        </div>
        <button
          onClick={openBorrow}
          className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition-colors text-sm font-medium"
        >
          <Plus size={16} /> Borrow Book
        </button>
      </div>

      {/* Filter tabs */}
      <div className="flex gap-2 mb-6">
        {filterConfig.map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setFilter(key)}
            className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${
              filter === key
                ? "bg-indigo-600 text-white"
                : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-50"
            }`}
          >
            {label}
            {key === "overdue" && overdueCount > 0 && filter !== "overdue" && (
              <span className="ml-1.5 bg-red-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                {overdueCount}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="flex items-center gap-3 text-gray-400 py-12 justify-center">
          <span className="spinner" /> Loading loans…
        </div>
      ) : loans.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center text-gray-400 gap-3">
          <ArrowLeftRight size={48} className="text-gray-200" />
          <p className="text-lg font-medium">
            {filter === "overdue"
              ? "No overdue loans 🎉"
              : filter === "active"
              ? "No active loans"
              : "No loans yet"}
          </p>
          {filter === "all" && (
            <button onClick={openBorrow} className="text-indigo-500 hover:underline text-sm">
              Record your first loan →
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-100">
                  <th className="th">Book</th>
                  <th className="th">Member</th>
                  <th className="th">Borrowed</th>
                  <th className="th">Due</th>
                  <th className="th">Status</th>
                  <th className="th" />
                </tr>
              </thead>
              <tbody>
                {loans.map((loan) => {
                  const overdue = isOverdue(loan);
                  return (
                    <tr
                      key={loan.id}
                      className={`border-t border-gray-50 transition-colors ${
                        overdue ? "bg-red-50/40 hover:bg-red-50" : "hover:bg-indigo-50/30"
                      }`}
                    >
                      <td className="px-4 py-3 font-medium text-gray-800">{loan.book.title}</td>
                      <td className="px-4 py-3 text-gray-600">{loan.member.name}</td>
                      <td className="px-4 py-3 text-gray-400 text-xs">
                        {new Date(loan.borrowed_at).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3">
                        <span className={overdue ? "text-red-600 font-semibold flex items-center gap-1" : "text-gray-600"}>
                          {new Date(loan.due_date).toLocaleDateString()}
                          {overdue && <AlertTriangle size={13} className="text-red-500" />}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {loan.is_returned ? (
                          <span className="px-2 py-0.5 rounded-full text-xs bg-gray-100 text-gray-500">
                            Returned {new Date(loan.returned_at!).toLocaleDateString()}
                          </span>
                        ) : overdue ? (
                          <span className="px-2 py-0.5 rounded-full text-xs bg-red-100 text-red-700 font-medium">
                            Overdue
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-xs bg-blue-100 text-blue-700 font-medium">
                            Active
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {!loan.is_returned && (
                          <button
                            onClick={() => {
                              if (confirm("Mark this book as returned?"))
                                returnMutation.mutate(loan.id);
                            }}
                            disabled={returnMutation.isPending}
                            className="inline-flex items-center gap-1 text-green-600 hover:text-green-800 text-xs font-medium transition-colors disabled:opacity-50"
                            title="Mark as returned"
                          >
                            <RotateCcw size={13} /> Return
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Borrow Modal */}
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
            <h2 className="text-lg font-semibold mb-4">Borrow a Book</h2>

            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-3 py-2 mb-4">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="text-xs text-gray-500 block mb-1">Book *</label>
                <select
                  value={form.book_id}
                  onChange={(e) => setForm({ ...form, book_id: e.target.value })}
                  required
                  className="input"
                >
                  <option value="">Select a book…</option>
                  {books
                    .filter((b) => b.available_copies > 0)
                    .map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.title} — {b.author} ({b.available_copies} available)
                      </option>
                    ))}
                </select>
                {books.filter((b) => b.available_copies > 0).length === 0 && (
                  <p className="text-xs text-amber-600 mt-1">No books currently available.</p>
                )}
              </div>

              <div>
                <label className="text-xs text-gray-500 block mb-1">Member *</label>
                <select
                  value={form.member_id}
                  onChange={(e) => setForm({ ...form, member_id: e.target.value })}
                  required
                  className="input"
                >
                  <option value="">Select a member…</option>
                  {members
                    .filter((m) => m.is_active)
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.email})
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="text-xs text-gray-500 block mb-1">Due Date *</label>
                <input
                  type="datetime-local"
                  value={form.due_date}
                  onChange={(e) => setForm({ ...form, due_date: e.target.value })}
                  required
                  className="input"
                />
              </div>

              <button
                type="submit"
                disabled={borrowMutation.isPending}
                className="w-full bg-indigo-600 text-white py-2 rounded-lg hover:bg-indigo-700 transition-colors font-medium flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {borrowMutation.isPending && (
                  <span className="spinner !w-4 !h-4 !border-white/40 !border-t-white" />
                )}
                Confirm Borrow
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
