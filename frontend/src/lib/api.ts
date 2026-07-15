import axios from "axios";
import { API_ENDPOINTS } from "./constants";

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

export interface PaginatedParams {
  skip?: number;
  limit?: number;
}

// ── Book API ───────────────────────────────────────────────────────────────

export const booksApi = {
  list: (search?: string, params?: PaginatedParams) =>
    api
      .get<Book[]>(API_ENDPOINTS.BOOKS, {
        params: { search, ...params },
      })
      .then((r) => r.data),
  get: (id: number) =>
    api.get<Book>(API_ENDPOINTS.BOOK(id)).then((r) => r.data),
  create: (data: Omit<Book, "id" | "available_copies" | "created_at" | "updated_at">) =>
    api.post<Book>(API_ENDPOINTS.BOOKS, data).then((r) => r.data),
  update: (id: number, data: Partial<Book>) =>
    api.put<Book>(API_ENDPOINTS.BOOK(id), data).then((r) => r.data),
  delete: (id: number) =>
    api.delete(API_ENDPOINTS.BOOK(id)).then((r) => r.data),
};

// ── Member API ─────────────────────────────────────────────────────────────

export const membersApi = {
  list: (search?: string, params?: PaginatedParams) =>
    api
      .get<Member[]>(API_ENDPOINTS.MEMBERS, {
        params: { search, ...params },
      })
      .then((r) => r.data),
  get: (id: number) =>
    api.get<Member>(API_ENDPOINTS.MEMBER(id)).then((r) => r.data),
  create: (data: Omit<Member, "id" | "is_active" | "created_at" | "updated_at">) =>
    api.post<Member>(API_ENDPOINTS.MEMBERS, data).then((r) => r.data),
  update: (id: number, data: Partial<Member>) =>
    api.put<Member>(API_ENDPOINTS.MEMBER(id), data).then((r) => r.data),
  delete: (id: number) =>
    api.delete(API_ENDPOINTS.MEMBER(id)).then((r) => r.data),
  loans: (id: number, activeOnly = false) =>
    api
      .get<Loan[]>(API_ENDPOINTS.MEMBER_LOANS(id), {
        params: { active_only: activeOnly },
      })
      .then((r) => r.data),
};

// ── Loan API ───────────────────────────────────────────────────────────────

export const loansApi = {
  list: (params?: { active_only?: boolean; overdue_only?: boolean } & PaginatedParams) =>
    api
      .get<Loan[]>(API_ENDPOINTS.LOANS, { params: { limit: 100, ...params } })
      .then((r) => r.data),
  borrow: (data: { book_id: number; member_id: number; due_date: string }) =>
    api.post<Loan>(API_ENDPOINTS.LOANS_BORROW, data).then((r) => r.data),
  returnBook: (loanId: number) =>
    api.patch<Loan>(API_ENDPOINTS.LOAN_RETURN(loanId)).then((r) => r.data),
};
