import React, { type ReactNode } from "react";
import { AlertTriangle, CheckCircle, Info, XCircle, X } from "lucide-react";
import { cn } from "@/lib/utils";

// ── Button ────────────────────────────────────────────────────────────────────
interface ButtonProps {
  variant?: "primary" | "secondary" | "danger" | "ghost" | "outline";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  type?: "button" | "submit" | "reset";
  className?: string;
  children?: ReactNode;
  title?: string;
}

export function Button({
  variant = "primary",
  size = "md",
  loading,
  disabled,
  onClick,
  type = "button",
  className,
  children,
  title,
}: ButtonProps) {
  const colorMap = {
    primary: "bg-[#db0b31] text-white hover:bg-[#b80929] border-transparent",
    secondary: "bg-[var(--color-surface)] text-[var(--color-fg)] border-[var(--color-border)] hover:bg-[var(--color-bg)]",
    danger: "bg-red-600 text-white hover:bg-red-700 border-transparent",
    ghost: "bg-transparent text-[var(--color-fg-muted)] hover:bg-[var(--color-border-subtle)] border-transparent",
    outline: "bg-transparent text-[var(--color-fg)] border-[var(--color-border)] hover:bg-[var(--color-bg)]",
  };
  const sizeMap = {
    sm: "h-7 px-2.5 text-xs gap-1",
    md: "h-9 px-4 text-sm gap-1.5",
    lg: "h-10 px-6 text-sm gap-2",
  };
  return (
    <button
      type={type}
      title={title}
      disabled={disabled || loading}
      onClick={onClick}
      className={cn(
        "inline-flex items-center justify-center font-medium rounded border transition-colors",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#db0b31]",
        "disabled:opacity-50 disabled:pointer-events-none",
        colorMap[variant],
        sizeMap[size],
        className
      )}
    >
      {loading && (
        <svg className="animate-spin h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
        </svg>
      )}
      {children}
    </button>
  );
}

// ── Input ─────────────────────────────────────────────────────────────────────
interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}
export function Input({ label, error, className, id, ...props }: InputProps) {
  const inputId = id ?? label?.toLowerCase().replace(/\s+/g, "-");
  return (
    <div className="space-y-1">
      {label && (
        <label htmlFor={inputId} className="block text-xs font-medium text-[var(--color-fg)]">
          {label}
        </label>
      )}
      <input
        id={inputId}
        className={cn(
          "w-full h-9 rounded border bg-[var(--color-surface)] px-3 text-sm",
          "text-[var(--color-fg)] placeholder:text-[var(--color-fg-subtle)]",
          "border-[var(--color-border)] focus:outline-none focus:ring-2 focus:ring-[#db0b31]",
          "disabled:opacity-50",
          error && "border-red-500",
          className
        )}
        {...props}
      />
      {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
}

// ── Select ────────────────────────────────────────────────────────────────────
interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  options: { value: string; label: string }[];
}
export function Select({ label, error, options, className, id, ...props }: SelectProps) {
  const selectId = id ?? label?.toLowerCase().replace(/\s+/g, "-");
  return (
    <div className="space-y-1">
      {label && (
        <label htmlFor={selectId} className="block text-xs font-medium text-[var(--color-fg)]">
          {label}
        </label>
      )}
      <select
        id={selectId}
        className={cn(
          "w-full h-9 rounded border bg-[var(--color-surface)] px-3 text-sm",
          "text-[var(--color-fg)] border-[var(--color-border)]",
          "focus:outline-none focus:ring-2 focus:ring-[#db0b31] disabled:opacity-50",
          error && "border-red-500",
          className
        )}
        {...props}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value} style={{ background: "var(--color-surface)", color: "var(--color-fg)" }}>
            {o.label}
          </option>
        ))}
      </select>
      {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
}

// ── Badge (Chip) ──────────────────────────────────────────────────────────────
interface BadgeProps {
  variant?: "default" | "success" | "warning" | "danger" | "info" | "muted";
  children: ReactNode;
  className?: string;
}
export function Badge({ variant = "default", children, className }: BadgeProps) {
  const styles: Record<string, string> = {
    default: "bg-[#db0b31]/10 text-[#db0b31]",
    success: "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300",
    warning: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300",
    danger:  "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300",
    info:    "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300",
    muted:   "bg-[var(--color-border-subtle)] text-[var(--color-fg-muted)]",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium",
        styles[variant],
        className
      )}
    >
      {children}
    </span>
  );
}

// ── Spinner ───────────────────────────────────────────────────────────────────
export function Spinner({ className }: { className?: string }) {
  return (
    <svg
      className={cn("animate-spin h-5 w-5 text-[var(--color-fg-muted)]", className)}
      viewBox="0 0 24 24"
      fill="none"
    >
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
    </svg>
  );
}

// ── Card ──────────────────────────────────────────────────────────────────────
export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-4",
        className
      )}
    >
      {children}
    </div>
  );
}

// ── States ────────────────────────────────────────────────────────────────────
export function EmptyState({ message = "No data found." }: { message?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-[var(--color-fg-muted)]">
      <Info size={32} className="mb-2 opacity-40" />
      <p className="text-sm">{message}</p>
    </div>
  );
}
export function ErrorState({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-red-600 dark:text-red-400">
      <XCircle size={32} className="mb-2 opacity-60" />
      <p className="text-sm">{message}</p>
    </div>
  );
}
export function LoadingState() {
  return (
    <div className="flex items-center justify-center py-16">
      <Spinner className="h-8 w-8" />
    </div>
  );
}

// ── Modal ─────────────────────────────────────────────────────────────────────
interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg";
}
export function Modal({ open, onClose, title, children, footer, size = "md" }: ModalProps) {
  if (!open) return null;
  const widths = { sm: "max-w-sm", md: "max-w-lg", lg: "max-w-2xl" };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />
      <div
        className={cn(
          "relative z-10 w-full mx-4 bg-[var(--color-surface)] rounded-xl",
          "border border-[var(--color-border)] shadow-2xl",
          widths[size]
        )}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--color-border)]">
          <h2 className="font-semibold text-[var(--color-fg)]">{title}</h2>
          <button
            onClick={onClose}
            className="text-[var(--color-fg-muted)] hover:text-[var(--color-fg)] rounded p-0.5"
          >
            <X size={16} />
          </button>
        </div>
        <div className="px-5 py-4">{children}</div>
        {footer && (
          <div className="flex justify-end gap-2 px-5 py-3 border-t border-[var(--color-border)] bg-[var(--color-bg)] rounded-b-xl">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

// ── ConfirmDialog ─────────────────────────────────────────────────────────────
interface ConfirmProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  variant?: "danger" | "primary";
  loading?: boolean;
}
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = "Confirm",
  variant = "danger",
  loading,
}: ConfirmProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="outline" size="sm" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button variant={variant} size="sm" onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="text-sm text-[var(--color-fg-muted)]">{message}</p>
    </Modal>
  );
}

// ── Toast ─────────────────────────────────────────────────────────────────────
export type ToastType = "success" | "error" | "info" | "warning";
interface ToastItem { id: number; type: ToastType; message: string; }
let _toastId = 0;
let _setToasts: React.Dispatch<React.SetStateAction<ToastItem[]>> | null = null;

export function showToast(message: string, type: ToastType = "info") {
  if (_setToasts) {
    const id = ++_toastId;
    _setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      _setToasts?.((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }
}

export function ToastContainer() {
  const [toasts, setToasts] = React.useState<ToastItem[]>([]);
  _setToasts = setToasts;

  const iconMap = {
    success: <CheckCircle size={14} className="text-green-500 shrink-0" />,
    error:   <XCircle size={14} className="text-red-500 shrink-0" />,
    warning: <AlertTriangle size={14} className="text-amber-500 shrink-0" />,
    info:    <Info size={14} className="text-blue-500 shrink-0" />,
  };

  return (
    <div className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 pointer-events-none">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={cn(
            "flex items-center gap-2 rounded-lg px-3 py-2.5 shadow-lg text-sm pointer-events-auto",
            "min-w-[240px] max-w-sm border",
            "bg-[var(--color-surface)] border-[var(--color-border)]"
          )}
        >
          {iconMap[t.type]}
          <span className="flex-1 text-[var(--color-fg)]">{t.message}</span>
          <button
            onClick={() => setToasts((p) => p.filter((x) => x.id !== t.id))}
            className="text-[var(--color-fg-muted)] hover:text-[var(--color-fg)]"
          >
            <X size={12} />
          </button>
        </div>
      ))}
    </div>
  );
}

// ── SeverityBadge ─────────────────────────────────────────────────────────────
export function SeverityBadge({ severity }: { severity?: string | null }) {
  if (!severity) return <Badge variant="muted">Unclassified</Badge>;
  const map: Record<string, "danger" | "warning" | "info"> = {
    critical: "danger",
    warning: "warning",
    info: "info",
  };
  const icons = {
    critical: <XCircle size={10} />,
    warning: <AlertTriangle size={10} />,
    info: <Info size={10} />,
  };
  return (
    <Badge variant={map[severity] ?? "muted"}>
      {icons[severity as keyof typeof icons]}
      {severity.charAt(0).toUpperCase() + severity.slice(1)}
    </Badge>
  );
}

// ── Pagination ────────────────────────────────────────────────────────────────
interface PaginationProps {
  page: number;
  pageSize: number;
  total: number;
  onPage: (p: number) => void;
}
export function Pagination({ page, pageSize, total, onPage }: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-between text-xs text-[var(--color-fg-muted)] mt-3">
      <span>
        {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} of {total}
      </span>
      <div className="flex gap-1">
        <button
          onClick={() => onPage(page - 1)}
          disabled={page <= 1}
          className="px-2 py-1 rounded border border-[var(--color-border)] disabled:opacity-40 hover:bg-[var(--color-bg)]"
        >
          ‹
        </button>
        <span className="px-2 py-1">
          {page} / {totalPages}
        </span>
        <button
          onClick={() => onPage(page + 1)}
          disabled={page >= totalPages}
          className="px-2 py-1 rounded border border-[var(--color-border)] disabled:opacity-40 hover:bg-[var(--color-bg)]"
        >
          ›
        </button>
      </div>
    </div>
  );
}

// ── KpiCard ───────────────────────────────────────────────────────────────────
export function KpiCard({
  label,
  value,
  sub,
  icon,
  accent,
}: {
  label: string;
  value: string | number;
  sub?: string;
  icon?: ReactNode;
  accent?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-xl border bg-[var(--color-surface)] p-4 flex items-start gap-3",
        accent
          ? "border-[#db0b31]/30 bg-[#db0b31]/5"
          : "border-[var(--color-border)]"
      )}
    >
      {icon && (
        <div className={cn("mt-0.5", accent ? "text-[#db0b31]" : "text-[var(--color-fg-muted)]")}>
          {icon}
        </div>
      )}
      <div className="min-w-0">
        <p className="text-xs text-[var(--color-fg-muted)] truncate">{label}</p>
        <p className={cn("text-2xl font-bold tabular-nums", accent && "text-[#db0b31]")}>
          {value}
        </p>
        {sub && <p className="text-xs text-[var(--color-fg-muted)] mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}

// ── PageHeader ────────────────────────────────────────────────────────────────
export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between mb-4">
      <div>
        <h1 className="text-lg font-semibold text-[var(--color-fg)]">{title}</h1>
        {subtitle && (
          <p className="text-sm text-[var(--color-fg-muted)] mt-0.5">{subtitle}</p>
        )}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}
