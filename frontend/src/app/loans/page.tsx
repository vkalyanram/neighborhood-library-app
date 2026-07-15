"use client";
import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { loansApi, booksApi, membersApi, Loan } from "@/lib/api";
import { PAGINATION } from "@/lib/constants";
import { Plus, RotateCcw, AlertTriangle, ArrowLeftRight } from "lucide-react";
import DataTable, { Column } from "@/components/DataTable";
import FormDialog from "@/components/FormDialog";
import { useConfirm } from "@/components/ConfirmDialog";
import { useToast } from "@/components/Toast";

// ── Types ──────────────────────────────────────────────────────────────────

type Filter = "all" | "active" | "overdue";

interface BorrowForm {
  book_id: string;
  member_id: string;
  due_date: string;
}

// ── Helpers ────────────────────────────────────────────────────────────────

function isOverdue(loan: Loan) {
  return !loan.is_returned && new Date(loan.due_date) < new Date();
}

function defaultDueDate() {
  const d = new Date();
  d.setDate(d.getDate() + 14);
  return d.toISOString().slice(0, 16);
}

// ── Borrow form validation ─────────────────────────────────────────────────

function validateBorrowForm(form: BorrowForm): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!form.book_id) errors.book_id = "Please select a book.";
  if (!form.member_id) errors.member_id = "Please select a member.";
  if (!form.due_date) {
    errors.due_date = "Due date is required.";
  } else if (new Date(form.due_date) <= new Date()) {
    errors.due_date = "Due date must be in the future.";
  }
  return errors;
}

// ── Page ───────────────────────────────────────────────────────────────────

export default function LoansPage() {
  const qc = useQueryClient();
  const confirm = useConfirm();
  const toast = useToast();

  const [filter, setFilter] = useState<Filter>("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(PAGINATION.DEFAULT_PAGE_SIZE);

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<BorrowForm>({
    book_id: "",
    member_id: "",
    due_date: "",
  });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState("");

  // ── Data ──────────────────────────────────────────────────────────────────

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

  const paginatedLoans = useMemo(() => {
    const start = (page - 1) * pageSize;
    return loans.slice(start, start + pageSize);
  }, [loans, page, pageSize]);

  // Counts derived from the "all" view for badge display
  const overdueCount = useMemo(
    () => loans.filter(isOverdue).length,
    [loans]
  );

  // ── Mutations ─────────────────────────────────────────────────────────────

  const borrowMutation = useMutation({
    mutationFn: loansApi.borrow,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["loans"] });
      qc.invalidateQueries({ queryKey: ["books"] });
      toast("Book borrowed successfully.", "success");
      closeForm();
    },
    onError: (e: any) =>
      setSubmitError(e.response?.data?.detail || "Failed to borrow book."),
  });

  const returnMutation = useMutation({
    mutationFn: loansApi.returnBook,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["loans"] });
      qc.invalidateQueries({ queryKey: ["books"] });
      toast("Book returned successfully.", "success");
    },
    onError: (e: any) =>
      toast(e.response?.data?.detail || "Failed to return book.", "error"),
  });

  // ── Dialog helpers ────────────────────────────────────────────────────────

  function openBorrow() {
    setForm({ book_id: "", member_id: "", due_date: defaultDueDate() });
    setFieldErrors({});
    setSubmitError("");
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setForm({ book_id: "", member_id: "", due_date: "" });
    setFieldErrors({});
    setSubmitError("");
  }

  // ── Form submit ───────────────────────────────────────────────────────────

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errors = validateBorrowForm(form);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});

    borrowMutation.mutate({
      book_id: Number(form.book_id),
      member_id: Number(form.member_id),
      due_date: new Date(form.due_date).toISOString(),
    });
  }

  // ── Return with confirm dialog ────────────────────────────────────────────

  async function handleReturn(loan: Loan) {
    const ok = await confirm({
      title: "Return Book",
      message: `Mark "${loan.book.title}" as returned by ${loan.member.name}?`,
      confirmLabel: "Mark Returned",
      danger: false,
    });
    if (ok) returnMutation.mutate(loan.id);
  }

  // ── Table columns ─────────────────────────────────────────────────────────

  const columns: Column<Loan>[] = [
    {
      key: "book",
      header: "Book",
      render: (l) => (
        <span className="font-medium text-gray-800">{l.book.title}</span>
      ),
    },
    {
      key: "member",
      header: "Member",
      render: (l) => <span className="text-gray-600">{l.member.name}</span>,
    },
    {
      key: "borrowed",
      header: "Borrowed",
      render: (l) => (
        <span className="text-gray-400 text-xs">
          {new Date(l.borrowed_at).toLocaleDateString()}
        </span>
      ),
    },
    {
      key: "due",
      header: "Due",
      render: (l) => {
        const overdue = isOverdue(l);
        return (
          <span
            className={
              overdue
                ? "text-red-600 font-semibold flex items-center gap-1"
                : "text-gray-600"
            }
          >
            {new Date(l.due_date).toLocaleDateString()}
            {overdue && <AlertTriangle size={13} className="text-red-500" />}
          </span>
        );
      },
    },
    {
      key: "status",
      header: "Status",
      render: (l) => {
        if (l.is_returned) {
          return (
            <span className="px-2 py-0.5 rounded-full text-xs bg-gray-100 text-gray-500">
              Returned {new Date(l.returned_at!).toLocaleDateString()}
            </span>
          );
        }
        if (isOverdue(l)) {
          return (
            <span className="px-2 py-0.5 rounded-full text-xs bg-red-100 text-red-700 font-medium">
              Overdue
            </span>
          );
        }
        return (
          <span className="px-2 py-0.5 rounded-full text-xs bg-blue-100 text-blue-700 font-medium">
            Active
          </span>
        );
      },
    },
    {
      key: "actions",
      header: "",
      render: (l) =>
        !l.is_returned ? (
          <button
            onClick={() => handleReturn(l)}
            disabled={returnMutation.isPending}
            className="inline-flex items-center gap-1 text-green-600 hover:text-green-800 text-xs font-medium transition-colors disabled:opacity-50"
            title="Mark as returned"
            aria-label={`Return ${l.book.title}`}
          >
            <RotateCcw size={13} /> Return
          </button>
        ) : null,
    },
  ];

  const filterConfig: { key: Filter; label: string }[] = [
    { key: "all", label: "All" },
    { key: "active", label: "Active" },
    { key: "overdue", label: "Overdue" },
  ];

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Loans</h1>
          {!isLoading && overdueCount > 0 && filter === "all" && (
            <p className="text-sm text-red-500 mt-0.5 flex items-center gap-1">
              <AlertTriangle size={13} /> {overdueCount} overdue loan
              {overdueCount !== 1 ? "s" : ""}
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
            onClick={() => { setFilter(key); setPage(1); }}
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
            <button
              onClick={openBorrow}
              className="text-indigo-500 hover:underline text-sm"
            >
              Record your first loan →
            </button>
          )}
        </div>
      ) : (
        <DataTable
          columns={columns}
          data={paginatedLoans}
          rowKey={(l) => l.id}
          rowClassName={(l) =>
            isOverdue(l)
              ? "bg-red-50/40 hover:bg-red-50"
              : "hover:bg-indigo-50/30"
          }
          page={page}
          pageSize={pageSize}
          total={loans.length}
          onPageChange={setPage}
          onPageSizeChange={(s) => { setPageSize(s); setPage(1); }}
        />
      )}

      {/* Borrow dialog */}
      <FormDialog
        title="Borrow a Book"
        open={showForm}
        onClose={closeForm}
        onSubmit={handleSubmit}
        submitLabel="Confirm Borrow"
        isSubmitting={borrowMutation.isPending}
        error={submitError}
      >
        {/* Book */}
        <div>
          <label className="text-xs text-gray-500 block mb-1">Book *</label>
          <select
            value={form.book_id}
            onChange={(e) => setForm({ ...form, book_id: e.target.value })}
            className={`input ${fieldErrors.book_id ? "border-red-400" : ""}`}
            aria-label="Book"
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
          {fieldErrors.book_id && (
            <p className="text-red-500 text-xs mt-1">{fieldErrors.book_id}</p>
          )}
          {books.filter((b) => b.available_copies > 0).length === 0 && (
            <p className="text-xs text-amber-600 mt-1">
              No books currently available.
            </p>
          )}
        </div>

        {/* Member */}
        <div>
          <label className="text-xs text-gray-500 block mb-1">Member *</label>
          <select
            value={form.member_id}
            onChange={(e) => setForm({ ...form, member_id: e.target.value })}
            className={`input ${fieldErrors.member_id ? "border-red-400" : ""}`}
            aria-label="Member"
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
          {fieldErrors.member_id && (
            <p className="text-red-500 text-xs mt-1">{fieldErrors.member_id}</p>
          )}
        </div>

        {/* Due date */}
        <div>
          <label className="text-xs text-gray-500 block mb-1">Due Date *</label>
          <input
            type="datetime-local"
            value={form.due_date}
            onChange={(e) => setForm({ ...form, due_date: e.target.value })}
            className={`input ${fieldErrors.due_date ? "border-red-400" : ""}`}
            aria-label="Due date"
          />
          {fieldErrors.due_date && (
            <p className="text-red-500 text-xs mt-1">{fieldErrors.due_date}</p>
          )}
        </div>
      </FormDialog>
    </div>
  );
}
