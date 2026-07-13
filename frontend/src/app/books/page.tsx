"use client";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { booksApi, Book } from "@/lib/api";
import { Plus, Search, Pencil, Trash2, X, BookOpen } from "lucide-react";

const emptyForm = {
  title: "",
  author: "",
  isbn: "",
  genre: "",
  description: "",
  total_copies: 1,
};

export default function BooksPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editBook, setEditBook] = useState<Book | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");

  const { data: books = [], isLoading } = useQuery({
    queryKey: ["books", search],
    queryFn: () => booksApi.list(search || undefined),
  });

  const createMutation = useMutation({
    mutationFn: booksApi.create,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["books"] });
      closeForm();
    },
    onError: (e: any) => setError(e.response?.data?.detail || "Failed to create book"),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<Book> }) =>
      booksApi.update(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["books"] });
      closeForm();
    },
    onError: (e: any) => setError(e.response?.data?.detail || "Failed to update book"),
  });

  const deleteMutation = useMutation({
    mutationFn: booksApi.delete,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["books"] }),
    onError: (e: any) => alert(e.response?.data?.detail || "Failed to delete book"),
  });

  function openCreate() {
    setEditBook(null);
    setForm(emptyForm);
    setError("");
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
    setError("");
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditBook(null);
    setForm(emptyForm);
    setError("");
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const payload = {
      ...form,
      isbn: form.isbn || undefined,
      genre: form.genre || undefined,
      description: form.description || undefined,
    };
    if (editBook) {
      updateMutation.mutate({ id: editBook.id, data: payload });
    } else {
      createMutation.mutate(payload as any);
    }
  }

  const isSaving = createMutation.isPending || updateMutation.isPending;

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Books</h1>
          {!isLoading && (
            <p className="text-sm text-gray-400 mt-0.5">{books.length} book{books.length !== 1 ? "s" : ""}</p>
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
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          type="text"
          placeholder="Search by title or author…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="input pl-9"
        />
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="flex items-center gap-3 text-gray-400 py-12 justify-center">
          <span className="spinner" /> Loading books…
        </div>
      ) : books.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center text-gray-400 gap-3">
          <BookOpen size={48} className="text-gray-200" />
          <p className="text-lg font-medium">{search ? "No books match your search" : "No books yet"}</p>
          {!search && (
            <button onClick={openCreate} className="text-indigo-500 hover:underline text-sm">
              Add your first book →
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-100">
                  <th className="th">Title</th>
                  <th className="th">Author</th>
                  <th className="th">Genre</th>
                  <th className="th">ISBN</th>
                  <th className="th">Copies</th>
                  <th className="th">Available</th>
                  <th className="th" />
                </tr>
              </thead>
              <tbody>
                {books.map((book) => (
                  <tr key={book.id} className="border-t border-gray-50 hover:bg-indigo-50/30 transition-colors">
                    <td className="px-4 py-3 font-medium text-gray-800">{book.title}</td>
                    <td className="px-4 py-3 text-gray-600">{book.author}</td>
                    <td className="px-4 py-3 text-gray-500">{book.genre || "—"}</td>
                    <td className="px-4 py-3 text-gray-400 font-mono text-xs">{book.isbn || "—"}</td>
                    <td className="px-4 py-3 text-gray-600">{book.total_copies}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                          book.available_copies > 0
                            ? "bg-green-100 text-green-700"
                            : "bg-red-100 text-red-700"
                        }`}
                      >
                        {book.available_copies} / {book.total_copies}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2 justify-end">
                        <button
                          onClick={() => openEdit(book)}
                          className="text-indigo-400 hover:text-indigo-600 transition-colors"
                          title="Edit book"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          onClick={() => {
                            if (confirm(`Delete "${book.title}"?`)) deleteMutation.mutate(book.id);
                          }}
                          className="text-red-400 hover:text-red-600 transition-colors"
                          title="Delete book"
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
            <h2 className="text-lg font-semibold mb-4">{editBook ? "Edit Book" : "Add Book"}</h2>

            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-3 py-2 mb-4">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3">
              <input
                type="text"
                placeholder="Title *"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                required
                className="input"
              />
              <input
                type="text"
                placeholder="Author *"
                value={form.author}
                onChange={(e) => setForm({ ...form, author: e.target.value })}
                required
                className="input"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="ISBN"
                  value={form.isbn}
                  onChange={(e) => setForm({ ...form, isbn: e.target.value })}
                  className="input"
                />
                <input
                  type="text"
                  placeholder="Genre"
                  value={form.genre}
                  onChange={(e) => setForm({ ...form, genre: e.target.value })}
                  className="input"
                />
              </div>
              <textarea
                placeholder="Description (optional)"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="input resize-none"
                rows={2}
              />
              <div>
                <label className="text-xs text-gray-500 block mb-1">Total copies *</label>
                <input
                  type="number"
                  min={1}
                  value={form.total_copies}
                  onChange={(e) => setForm({ ...form, total_copies: Number(e.target.value) })}
                  required
                  className="input"
                />
              </div>
              <button
                type="submit"
                disabled={isSaving}
                className="w-full bg-indigo-600 text-white py-2 rounded-lg hover:bg-indigo-700 transition-colors font-medium flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {isSaving && <span className="spinner !w-4 !h-4 !border-white/40 !border-t-white" />}
                {editBook ? "Update Book" : "Add Book"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
