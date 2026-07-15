"use client";
import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { booksApi, Book } from "@/lib/api";
import { PAGINATION } from "@/lib/constants";
import { Plus, Search, Pencil, Trash2, BookOpen } from "lucide-react";
import DataTable, { Column } from "@/components/DataTable";
import FormDialog from "@/components/FormDialog";
import { useConfirm } from "@/components/ConfirmDialog";
import { useToast } from "@/components/Toast";

// ── Form state ─────────────────────────────────────────────────────────────

const emptyForm = {
  title: "",
  author: "",
  isbn: "",
  genre: "",
  description: "",
  total_copies: 1,
};

type BookForm = typeof emptyForm;

// ── Validation ─────────────────────────────────────────────────────────────

function validateBookForm(form: BookForm): Record<string, string> {
  const errors: Record<string, string> = {};

  const title = form.title.trim();
  if (!title) errors.title = "Title is required.";
  else if (title.length > 255) errors.title = "Title cannot exceed 255 characters.";

  const author = form.author.trim();
  if (!author) errors.author = "Author is required.";
  else if (author.length > 255) errors.author = "Author cannot exceed 255 characters.";

  if (form.isbn.trim()) {
    const digits = form.isbn.replace(/-/g, "").replace(/\s/g, "");
    if (!/^\d+$/.test(digits) || ![10, 13].includes(digits.length)) {
      errors.isbn = "ISBN must be a valid 10- or 13-digit number.";
    }
  }

  if (form.total_copies < 1) errors.total_copies = "Must be at least 1.";
  if (form.total_copies > 9999) errors.total_copies = "Cannot exceed 9999.";

  return errors;
}

// ── Page ───────────────────────────────────────────────────────────────────

export default function BooksPage() {
  const qc = useQueryClient();
  const confirm = useConfirm();
  const toast = useToast();

  // Search + pagination state
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(PAGINATION.DEFAULT_PAGE_SIZE);

  // Dialog state
  const [showForm, setShowForm] = useState(false);
  const [editBook, setEditBook] = useState<Book | null>(null);
  const [form, setForm] = useState<BookForm>(emptyForm);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState("");

  // ── Data ─────────────────────────────────────────────────────────────────

  const { data: allBooks = [], isLoading } = useQuery({
    queryKey: ["books", search],
    queryFn: () => booksApi.list(search || undefined),
  });

  // Client-side pagination over the full list returned by the server search
  const paginatedBooks = useMemo(() => {
    const start = (page - 1) * pageSize;
    return allBooks.slice(start, start + pageSize);
  }, [allBooks, page, pageSize]);

  // Reset to page 1 when search changes
  function handleSearchChange(value: string) {
    setSearch(value);
    setPage(1);
  }

  // ── Mutations ─────────────────────────────────────────────────────────────

  const createMutation = useMutation({
    mutationFn: booksApi.create,
    onSuccess: (book) => {
      qc.invalidateQueries({ queryKey: ["books"] });
      toast(`"${book.title}" added successfully.`, "success");
      closeForm();
    },
    onError: (e: any) =>
      setSubmitError(e.response?.data?.detail || "Failed to create book."),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<Book> }) =>
      booksApi.update(id, data),
    onSuccess: (book) => {
      qc.invalidateQueries({ queryKey: ["books"] });
      toast(`"${book.title}" updated successfully.`, "success");
      closeForm();
    },
    onError: (e: any) =>
      setSubmitError(e.response?.data?.detail || "Failed to update book."),
  });

  const deleteMutation = useMutation({
    mutationFn: booksApi.delete,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["books"] });
      toast("Book deleted.", "success");
    },
    onError: (e: any) =>
      toast(e.response?.data?.detail || "Failed to delete book.", "error"),
  });

  // ── Dialog helpers ────────────────────────────────────────────────────────

  function openCreate() {
    setEditBook(null);
    setForm(emptyForm);
    setFieldErrors({});
    setSubmitError("");
    setShowForm(true);
  }

  function openEdit(book: Book) {
    setEditBook(book);
    setForm({
      title: book.title,
      author: book.author,
      isbn: book.isbn || "",
      genre: book.genre || "",
      description: book.description || "",
      total_copies: book.total_copies,
    });
    setFieldErrors({});
    setSubmitError("");
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditBook(null);
    setForm(emptyForm);
    setFieldErrors({});
    setSubmitError("");
  }

  // ── Form submit with client-side validation ───────────────────────────────

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errors = validateBookForm(form);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});

    const payload = {
      title: form.title.trim(),
      author: form.author.trim(),
      isbn: form.isbn.trim() || undefined,
      genre: form.genre.trim() || undefined,
      description: form.description.trim() || undefined,
      total_copies: form.total_copies,
    };

    if (editBook) {
      updateMutation.mutate({ id: editBook.id, data: payload });
    } else {
      createMutation.mutate(payload as any);
    }
  }

  // ── Delete with confirm dialog ────────────────────────────────────────────

  async function handleDelete(book: Book) {
    const ok = await confirm({
      title: "Delete Book",
      message: `Are you sure you want to delete "${book.title}"? This cannot be undone.`,
      confirmLabel: "Delete",
    });
    if (ok) deleteMutation.mutate(book.id);
  }

  // ── Table columns ─────────────────────────────────────────────────────────

  const columns: Column<Book>[] = [
    {
      key: "title",
      header: "Title",
      render: (b) => <span className="font-medium text-gray-800">{b.title}</span>,
    },
    {
      key: "author",
      header: "Author",
      render: (b) => <span className="text-gray-600">{b.author}</span>,
    },
    {
      key: "genre",
      header: "Genre",
      render: (b) => <span className="text-gray-500">{b.genre || "—"}</span>,
    },
    {
      key: "isbn",
      header: "ISBN",
      render: (b) => (
        <span className="text-gray-400 font-mono text-xs">{b.isbn || "—"}</span>
      ),
    },
    {
      key: "copies",
      header: "Copies",
      render: (b) => <span className="text-gray-600">{b.total_copies}</span>,
    },
    {
      key: "available",
      header: "Available",
      render: (b) => (
        <span
          className={`px-2 py-0.5 rounded-full text-xs font-medium ${
            b.available_copies > 0
              ? "bg-green-100 text-green-700"
              : "bg-red-100 text-red-700"
          }`}
        >
          {b.available_copies} / {b.total_copies}
        </span>
      ),
    },
    {
      key: "actions",
      header: "",
      render: (b) => (
        <div className="flex gap-2 justify-end">
          <button
            onClick={() => openEdit(b)}
            className="text-indigo-400 hover:text-indigo-600 transition-colors"
            title="Edit book"
            aria-label={`Edit ${b.title}`}
          >
            <Pencil size={15} />
          </button>
          <button
            onClick={() => handleDelete(b)}
            className="text-red-400 hover:text-red-600 transition-colors"
            title="Delete book"
            aria-label={`Delete ${b.title}`}
            disabled={deleteMutation.isPending}
          >
            <Trash2 size={15} />
          </button>
        </div>
      ),
    },
  ];

  const isSaving = createMutation.isPending || updateMutation.isPending;

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Books</h1>
          {!isLoading && (
            <p className="text-sm text-gray-400 mt-0.5">
              {allBooks.length} book{allBooks.length !== 1 ? "s" : ""}
            </p>
          )}
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition-colors text-sm font-medium"
        >
          <Plus size={16} /> Add Book
        </button>
      </div>

      {/* Search */}
      <div className="relative mb-6">
        <Search
          size={16}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
        />
        <input
          type="text"
          placeholder="Search by title or author…"
          value={search}
          onChange={(e) => handleSearchChange(e.target.value)}
          className="input pl-9"
          aria-label="Search books"
        />
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="flex items-center gap-3 text-gray-400 py-12 justify-center">
          <span className="spinner" /> Loading books…
        </div>
      ) : allBooks.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center text-gray-400 gap-3">
          <BookOpen size={48} className="text-gray-200" />
          <p className="text-lg font-medium">
            {search ? "No books match your search" : "No books yet"}
          </p>
          {!search && (
            <button
              onClick={openCreate}
              className="text-indigo-500 hover:underline text-sm"
            >
              Add your first book →
            </button>
          )}
        </div>
      ) : (
        <DataTable
          columns={columns}
          data={paginatedBooks}
          rowKey={(b) => b.id}
          page={page}
          pageSize={pageSize}
          total={allBooks.length}
          onPageChange={setPage}
          onPageSizeChange={(s) => { setPageSize(s); setPage(1); }}
        />
      )}

      {/* Create / Edit dialog */}
      <FormDialog
        title={editBook ? "Edit Book" : "Add Book"}
        open={showForm}
        onClose={closeForm}
        onSubmit={handleSubmit}
        submitLabel={editBook ? "Update Book" : "Add Book"}
        isSubmitting={isSaving}
        error={submitError}
      >
        {/* Title */}
        <div>
          <input
            type="text"
            placeholder="Title *"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className={`input ${fieldErrors.title ? "border-red-400" : ""}`}
            aria-label="Title"
          />
          {fieldErrors.title && (
            <p className="text-red-500 text-xs mt-1">{fieldErrors.title}</p>
          )}
        </div>

        {/* Author */}
        <div>
          <input
            type="text"
            placeholder="Author *"
            value={form.author}
            onChange={(e) => setForm({ ...form, author: e.target.value })}
            className={`input ${fieldErrors.author ? "border-red-400" : ""}`}
            aria-label="Author"
          />
          {fieldErrors.author && (
            <p className="text-red-500 text-xs mt-1">{fieldErrors.author}</p>
          )}
        </div>

        {/* ISBN + Genre */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <input
              type="text"
              placeholder="ISBN"
              value={form.isbn}
              onChange={(e) => setForm({ ...form, isbn: e.target.value })}
              className={`input ${fieldErrors.isbn ? "border-red-400" : ""}`}
              aria-label="ISBN"
            />
            {fieldErrors.isbn && (
              <p className="text-red-500 text-xs mt-1">{fieldErrors.isbn}</p>
            )}
          </div>
          <input
            type="text"
            placeholder="Genre"
            value={form.genre}
            onChange={(e) => setForm({ ...form, genre: e.target.value })}
            className="input"
            aria-label="Genre"
          />
        </div>

        {/* Description */}
        <textarea
          placeholder="Description (optional)"
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          className="input resize-none"
          rows={2}
          aria-label="Description"
        />

        {/* Total copies */}
        <div>
          <label className="text-xs text-gray-500 block mb-1">Total copies *</label>
          <input
            type="number"
            min={1}
            value={form.total_copies}
            onChange={(e) =>
              setForm({ ...form, total_copies: Number(e.target.value) })
            }
            className={`input ${fieldErrors.total_copies ? "border-red-400" : ""}`}
            aria-label="Total copies"
          />
          {fieldErrors.total_copies && (
            <p className="text-red-500 text-xs mt-1">{fieldErrors.total_copies}</p>
          )}
        </div>
      </FormDialog>
    </div>
  );
}
