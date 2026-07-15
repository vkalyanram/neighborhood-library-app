"use client";
import {
  createContext,
  useContext,
  useState,
  useCallback,
  useRef,
} from "react";
import { AlertTriangle, X } from "lucide-react";

// ── Types ──────────────────────────────────────────────────────────────────

interface ConfirmOptions {
  title?: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
}

interface ConfirmContextType {
  confirm: (opts: ConfirmOptions) => Promise<boolean>;
}

// ── Context ────────────────────────────────────────────────────────────────

const ConfirmContext = createContext<ConfirmContextType | null>(null);

// ── Provider ───────────────────────────────────────────────────────────────

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [opts, setOpts] = useState<ConfirmOptions | null>(null);
  // Holds the resolve function for the current pending promise
  const resolveRef = useRef<((val: boolean) => void) | null>(null);

  const confirm = useCallback((options: ConfirmOptions): Promise<boolean> => {
    setOpts(options);
    return new Promise<boolean>((resolve) => {
      resolveRef.current = resolve;
    });
  }, []);

  function handleClose(result: boolean) {
    setOpts(null);
    resolveRef.current?.(result);
    resolveRef.current = null;
  }

  return (
    <ConfirmContext.Provider value={{ confirm }}>
      {children}
      {opts && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-title"
          className="fixed inset-0 bg-black/40 flex items-center justify-center z-[200] p-4"
        >
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-6 relative">
            {/* Close button */}
            <button
              onClick={() => handleClose(false)}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 transition-colors"
              aria-label="Cancel"
            >
              <X size={18} />
            </button>

            {/* Icon + title */}
            <div className="flex items-center gap-3 mb-3">
              {opts.danger !== false && (
                <span className="w-9 h-9 flex items-center justify-center rounded-full bg-red-100 shrink-0">
                  <AlertTriangle size={18} className="text-red-600" />
                </span>
              )}
              <h3 id="confirm-title" className="font-semibold text-gray-800 text-base">
                {opts.title ?? "Are you sure?"}
              </h3>
            </div>

            <p className="text-sm text-gray-500 mb-6 ml-12">{opts.message}</p>

            {/* Actions */}
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => handleClose(false)}
                className="px-4 py-2 text-sm rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => handleClose(true)}
                className={`px-4 py-2 text-sm rounded-lg font-medium text-white transition-colors ${
                  opts.danger !== false
                    ? "bg-red-600 hover:bg-red-700"
                    : "bg-indigo-600 hover:bg-indigo-700"
                }`}
              >
                {opts.confirmLabel ?? "Confirm"}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
}

// ── Hook ───────────────────────────────────────────────────────────────────

export function useConfirm() {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error("useConfirm must be used inside ConfirmProvider");
  return ctx.confirm;
}
