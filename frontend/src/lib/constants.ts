// ── API Endpoint Constants ─────────────────────────────────────────────────
// All API paths are defined here. Import from this file instead of
// hardcoding strings in api.ts or anywhere else.

export const API_ENDPOINTS = {
  // Books
  BOOKS: "/books",
  BOOK: (id: number) => `/books/${id}`,

  // Members
  MEMBERS: "/members",
  MEMBER: (id: number) => `/members/${id}`,
  MEMBER_LOANS: (id: number) => `/members/${id}/loans`,

  // Loans
  LOANS: "/loans",
  LOAN: (id: number) => `/loans/${id}`,
  LOANS_BORROW: "/loans/borrow",
  LOAN_RETURN: (id: number) => `/loans/${id}/return`,
} as const;

// ── Pagination Defaults ────────────────────────────────────────────────────
export const PAGINATION = {
  DEFAULT_PAGE: 1,
  DEFAULT_PAGE_SIZE: 10,
  PAGE_SIZE_OPTIONS: [10, 25, 50] as const,
} as const;
