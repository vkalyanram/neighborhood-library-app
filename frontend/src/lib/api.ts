import axios from "axios";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export const api = axios.create({
  baseURL: API_URL,
  headers: { "Content-Type": "application/json" },
});

// ── Types ──────────────────────────────────────────────────────────────────

export interface Book {
  id: number;
  title: string;
  author: string;
  isbn?: string;
  genre?: string;
  description?: string;
  total_copies: number;
  available_copies: number;
  created_at: string;
  updated_at: string;
}

export interface Member {
  id: number;
  name: string;
  email: string;
  phone?: string;
  address?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Loan {
  id: number;
  book_id: number;
  member_id: number;
  borrowed_at: string;
  due_date: string;
  returned_at?: string;
  is_returned: boolean;
  book: Book;
  member: Member;
}

// ── Book API ───────────────────────────────────────────────────────────────

export const booksApi = {
  list: (search?: string) =>
    api.get<Book[]>("/books", { params: { search, limit: 100 } }).then((r) => r.data),
  get: (id: number) => api.get<Book>(`/books/${id}`).then((r) => r.data),
  create: (data: Omit<Book, "id" | "available_copies" | "created_at" | "updated_at">) =>
    api.post<Book>("/books", data).then((r) => r.data),
  update: (id: number, data: Partial<Book>) =>
    api.put<Book>(`/books/${id}`, data).then((r) => r.data),
  delete: (id: number) => api.delete(`/books/${id}`).then((r) => r.data),
};

// ── Member API ─────────────────────────────────────────────────────────────

export const membersApi = {
  list: (search?: string) =>
    api.get<Member[]>("/members", { params: { search, limit: 100 } }).then((r) => r.data),
  get: (id: number) => api.get<Member>(`/members/${id}`).then((r) => r.data),
  create: (data: Omit<Member, "id" | "is_active" | "created_at" | "updated_at">) =>
    api.post<Member>("/members", data).then((r) => r.data),
  update: (id: number, data: Partial<Member>) =>
    api.put<Member>(`/members/${id}`, data).then((r) => r.data),
  delete: (id: number) => api.delete(`/members/${id}`).then((r) => r.data),
  loans: (id: number, activeOnly = false) =>
    api
      .get<Loan[]>(`/members/${id}/loans`, { params: { active_only: activeOnly } })
      .then((r) => r.data),
};

// ── Loan API ───────────────────────────────────────────────────────────────

export const loansApi = {
  list: (params?: { active_only?: boolean; overdue_only?: boolean }) =>
    api.get<Loan[]>("/loans", { params: { ...params, limit: 100 } }).then((r) => r.data),
  borrow: (data: { book_id: number; member_id: number; due_date: string }) =>
    api.post<Loan>("/loans/borrow", data).then((r) => r.data),
  returnBook: (loanId: number) =>
    api.patch<Loan>(`/loans/${loanId}/return`).then((r) => r.data),
};
