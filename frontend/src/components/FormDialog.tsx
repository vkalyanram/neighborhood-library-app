"use client";
import { useEffect, useRef } from "react";
import { X } from "lucide-react";

// ── Types ──────────────────────────────────────────────────────────────────

interface FormDialogProps {
  title: string;
  open: boolean;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  submitLabel?: string;
  isSubmitting?: boolean;
  error?: string;
  children: React.ReactNode;
}

// ── Component ──────────────────────────────────────────────────────────────

export default function FormDialog({
  title,
  open,
  onClose,
  onSubmit,
  submitLabel = "Save",
  isSubmitting = false,
  error,
  children,
}: FormDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null);

  // Close on Escape key
  useEffect(() => {
    if (!open) return;
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  // Trap focus inside dialog when open
  useEffect(() => {
    if (open) {
      const first = dialogRef.current?.querySelector<HTMLElement>(
        "input, select, textarea, button"
      );
      first?.focus();
    }
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="presentation"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="form-dialog-title"
        className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6 relative"
      >
        {/* Close */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 transition-colors"
          aria-label="Close dialog"
        >
          <X size={20} />
        </button>

        <h2 id="form-dialog-title" className="text-lg font-semibold mb-4 pr-6">
          {title}
        </h2>

        {/* Inline error banner */}
        {error && (
          <div
            role="alert"
            className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-3 py-2 mb-4"
          >
            {error}
          </div>
        )}

        <form onSubmit={onSubmit} noValidate className="space-y-3">
          {children}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-indigo-600 text-white py-2 rounded-lg hover:bg-indigo-700 transition-colors font-medium flex items-center justify-center gap-2 disabled:opacity-60 mt-2"
          >
            {isSubmitting && (
              <span className="spinner !w-4 !h-4 !border-white/40 !border-t-white" />
            )}
            {submitLabel}
          </button>
        </form>
      </div>
    </div>
  );
}
