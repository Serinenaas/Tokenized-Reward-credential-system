import { useEffect, useRef } from "react";
import { AlertTriangle, Inbox, Loader2, Search, X, ChevronLeft, ChevronRight, Copy } from "lucide-react";
import toast from "react-hot-toast";
import { assetUrl } from "../services/api";
import { copyText, initials, shortHash } from "../utils/format";

export function PageHeader({ title, description, actions }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold sm:text-[1.75rem]">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-mist-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

const TONES = {
  royal: "bg-royal-50 text-royal-600",
  violet: "bg-violet-50 text-violet-600",
  emerald: "bg-emerald-50 text-emerald-600",
  amber: "bg-amber-50 text-amber-600",
  navy: "bg-navy-900 text-white",
  rose: "bg-rose-50 text-rose-600",
};

export function StatCard({ icon: Icon, label, value, hint, tone = "royal" }) {
  return (
    <div className="card p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-mist-500">{label}</p>
          <p className="mt-1.5 font-display text-[1.75rem] font-bold leading-none text-navy-900">{value}</p>
          {hint && <p className="mt-2 text-xs text-mist-500">{hint}</p>}
        </div>
        {Icon && (
          <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${TONES[tone]}`}>
            <Icon className="h-5 w-5" />
          </span>
        )}
      </div>
    </div>
  );
}

export function Loader({ label = "Loading…", className = "" }) {
  return (
    <div className={`flex items-center justify-center gap-2 py-16 text-sm text-mist-500 ${className}`} role="status">
      <Loader2 className="h-5 w-5 animate-spin text-royal-600" /> {label}
    </div>
  );
}

export function Spinner({ className = "h-4 w-4" }) {
  return <Loader2 className={`animate-spin ${className}`} />;
}

export function EmptyState({ icon: Icon = Inbox, title, message, action }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-mist-100 text-mist-500">
        <Icon className="h-6 w-6" />
      </span>
      <p className="mt-4 font-display text-lg font-semibold text-navy-900">{title}</p>
      {message && <p className="mt-1 max-w-sm text-sm text-mist-500">{message}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry }) {
  return (
    <div className="card flex flex-col items-center px-6 py-12 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-red-50 text-red-600">
        <AlertTriangle className="h-6 w-6" />
      </span>
      <p className="mt-4 font-display text-lg font-semibold">This page could not load</p>
      <p className="mt-1 max-w-md text-sm text-mist-500">{error?.message || "Unexpected error"}</p>
      {onRetry && (
        <button className="btn-secondary mt-5" onClick={() => onRetry()}>
          Try again
        </button>
      )}
    </div>
  );
}

const PILL = {
  PENDING: "bg-amber-50 text-amber-700 ring-amber-200",
  PROCESSING: "bg-royal-50 text-royal-700 ring-royal-200",
  VERIFIED: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  CONFIRMED: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  COMPLETED: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  AWARDED: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  VALID: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  ACTIVE: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  REJECTED: "bg-red-50 text-red-700 ring-red-200",
  FAILED: "bg-red-50 text-red-700 ring-red-200",
  REVOKED: "bg-red-50 text-red-700 ring-red-200",
  INACTIVE: "bg-mist-100 text-mist-600 ring-mist-200",
  ARCHIVED: "bg-mist-100 text-mist-600 ring-mist-200",
  NOT_SUBMITTED: "bg-mist-100 text-mist-600 ring-mist-200",
};
const PILL_LABEL = { NOT_SUBMITTED: "Not submitted", PROCESSING: "Processing" };

export function StatusPill({ status, label }) {
  const text = label || PILL_LABEL[status] || (status ? status.charAt(0) + status.slice(1).toLowerCase().replace(/_/g, " ") : "—");
  return <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${PILL[status] || PILL.INACTIVE}`}>{text}</span>;
}

export function Avatar({ user, size = "h-9 w-9", className = "" }) {
  if (user?.avatarUrl) return <img src={assetUrl(user.avatarUrl)} alt="" className={`${size} shrink-0 rounded-full object-cover ${className}`} />;
  return (
    <span className={`${size} grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-royal-500 to-violet-600 text-xs font-bold text-white ${className}`}>
      {initials(user)}
    </span>
  );
}

export function Modal({ open, onClose, title, children, footer, size = "max-w-lg" }) {
  const ref = useRef(null);
  const bodyRef = useRef(null);
  // Keep the latest onClose without re-running the effects on every render
  // (parents pass a new arrow function each render, e.g. while typing).
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  // Escape closes the dialog
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && closeRef.current?.();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  // Focus the first field once, when the dialog opens — never while typing
  useEffect(() => {
    if (!open) return;
    const first = bodyRef.current?.querySelector("input:not([type=hidden]):not([disabled]),textarea,select") || ref.current?.querySelector("button");
    first?.focus();
  }, [open]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-navy-950/50 p-0 backdrop-blur-sm sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && closeRef.current?.()}>
      <div ref={ref} role="dialog" aria-modal="true" aria-label={title} className={`w-full ${size} max-h-[92vh] animate-pop overflow-y-auto rounded-t-2xl bg-white shadow-lift sm:rounded-2xl`}>
        <div className="flex items-center justify-between border-b border-mist-200 px-6 py-4">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button className="btn-ghost btn-sm" onClick={onClose} aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div ref={bodyRef} className="px-6 py-5">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-mist-200 bg-mist-50 px-6 py-4">{footer}</div>}
      </div>
    </div>
  );
}

export function ConfirmDialog({ open, title, message, confirmLabel = "Confirm", tone = "primary", busy, onConfirm, onClose, children }) {
  return (
    <Modal
      open={open}
      onClose={busy ? undefined : onClose}
      title={title}
      size="max-w-md"
      footer={
        <>
          <button className="btn-secondary" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button className={tone === "danger" ? "btn bg-red-600 text-white hover:bg-red-700" : tone === "success" ? "btn-success" : "btn-primary"} onClick={onConfirm} disabled={busy}>
            {busy && <Spinner />} {confirmLabel}
          </button>
        </>
      }
    >
      {message && <p className="text-sm text-mist-600">{message}</p>}
      {children}
    </Modal>
  );
}

export function SearchInput({ value, onChange, placeholder = "Search…", className = "" }) {
  return (
    <label className={`relative block ${className}`}>
      <span className="sr-only">{placeholder}</span>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-mist-400" />
      <input className="input pl-9" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
    </label>
  );
}

export function Pagination({ page, pageSize, total, onChange }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (total <= pageSize) return null;
  return (
    <div className="flex items-center justify-between border-t border-mist-200 px-4 py-3 text-sm text-mist-500">
      <span>
        {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} of {total}
      </span>
      <div className="flex gap-1">
        <button className="btn-ghost btn-sm" disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Previous page">
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button className="btn-ghost btn-sm" disabled={page >= pages} onClick={() => onChange(page + 1)} aria-label="Next page">
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

export function Field({ label, error, children, hint, htmlFor }) {
  return (
    <div>
      {label && (
        <label className="label" htmlFor={htmlFor}>
          {label}
        </label>
      )}
      {children}
      {hint && !error && <p className="mt-1 text-xs text-mist-500">{hint}</p>}
      {error && <p className="field-error">{error}</p>}
    </div>
  );
}

export function Hash({ value, n = 6, className = "" }) {
  if (!value) return <span className="text-mist-400">—</span>;
  return (
    <button
      type="button"
      title={`${value} (click to copy)`}
      onClick={async (e) => {
        e.stopPropagation();
        if (await copyText(value)) toast.success("Copied to clipboard");
      }}
      className={`inline-flex items-center gap-1 rounded-md bg-mist-100 px-1.5 py-0.5 font-mono text-xs text-mist-700 hover:bg-mist-200 ${className}`}
    >
      {shortHash(value, n)} <Copy className="h-3 w-3 opacity-60" />
    </button>
  );
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="mb-5 flex gap-1 overflow-x-auto rounded-xl bg-mist-200/60 p-1" role="tablist">
      {tabs.map((t) => (
        <button
          key={t.value}
          role="tab"
          aria-selected={value === t.value}
          onClick={() => onChange(t.value)}
          className={`whitespace-nowrap rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors ${value === t.value ? "bg-white text-navy-900 shadow-card" : "text-mist-600 hover:text-navy-900"}`}
        >
          {t.label}
          {t.count !== undefined && <span className="ml-1.5 text-xs text-mist-400">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}
