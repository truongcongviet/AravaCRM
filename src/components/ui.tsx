"use client";

import Link from "next/link";
import { useEffect, useSyncExternalStore } from "react";
import { ROLE_LABEL, STATUS } from "@/lib/catalog";
import type { AlertLevel } from "@/lib/logic";
import type { Status } from "@/lib/types";

export const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(" ");

const BUTTON_BASE =
  "inline-flex items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-1 disabled:opacity-50 disabled:pointer-events-none whitespace-nowrap";

const BUTTON_VARIANT = {
  primary: "bg-brand-600 text-white hover:bg-brand-700 dark:hover:bg-brand-500",
  secondary: "bg-surface text-slate-700 ring-1 ring-inset ring-slate-300 hover:bg-slate-50",
  ghost: "text-slate-600 hover:bg-slate-100",
  danger: "bg-surface text-rose-700 ring-1 ring-inset ring-rose-200 hover:bg-rose-50",
};

type Variant = keyof typeof BUTTON_VARIANT;

export function Button({
  variant = "secondary",
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return <button type="button" {...props} className={cx(BUTTON_BASE, BUTTON_VARIANT[variant], className)} />;
}

export function LinkButton({ variant = "secondary", className, ...props }: React.ComponentProps<typeof Link> & { variant?: Variant }) {
  return <Link {...props} className={cx(BUTTON_BASE, BUTTON_VARIANT[variant], className)} />;
}

export function StatusBadge({ status, short }: { status: Status; short?: boolean }) {
  const meta = STATUS[status];
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap",
        meta.badge,
      )}
    >
      <span className={cx("h-1.5 w-1.5 rounded-full", meta.dot)} />
      {short ? meta.short : meta.label}
    </span>
  );
}

// The same pill for any other state: `tone` holds the background, text and ring classes.
export function Badge({ tone, dot, children }: { tone: string; dot?: string; children: React.ReactNode }) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap",
        tone,
      )}
    >
      {dot && <span className={cx("h-1.5 w-1.5 rounded-full", dot)} />}
      {children}
    </span>
  );
}

export const LEVEL_STYLE: Record<AlertLevel, { text: string; dot: string; bg: string; label: string }> = {
  overdue: { text: "text-rose-700", dot: "bg-rose-500", bg: "bg-rose-50 ring-rose-200", label: "Quá hạn" },
  today: { text: "text-amber-700", dot: "bg-amber-500", bg: "bg-amber-50 ring-amber-200", label: "Hôm nay" },
  soon: { text: "text-sky-700", dot: "bg-sky-500", bg: "bg-sky-50 ring-sky-200", label: "7 ngày tới" },
  info: { text: "text-slate-600", dot: "bg-slate-400", bg: "bg-slate-50 ring-slate-200", label: "Cần bổ sung" },
};

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div {...props} className={cx("rounded-xl bg-surface ring-1 ring-slate-200", className)} />;
}

export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-xl font-semibold text-slate-900 sm:text-2xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {children && <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">{children}</div>}
    </div>
  );
}

export const INPUT =
  "block w-full rounded-lg border-0 bg-surface px-3 py-2 text-sm text-slate-900 ring-1 ring-inset ring-slate-300 placeholder:text-slate-400 focus:ring-2 focus:ring-inset focus:ring-brand-500 focus:outline-none";

export function Field({
  label,
  required,
  hint,
  error,
  children,
  className,
}: {
  label: string;
  required?: boolean;
  hint?: React.ReactNode;
  error?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={cx("block", className)}>
      <span className="mb-1 block text-sm font-medium text-slate-700">
        {label}
        {required && <span className="text-rose-600"> *</span>}
      </span>
      {children}
      {error ? (
        <span data-field-error className="mt-1 block text-xs text-rose-600">
          {error}
        </span>
      ) : (
        hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>
      )}
    </label>
  );
}

export function Select({
  options,
  placeholder,
  className,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement> & {
  options: (string | { value: string; label: string })[];
  placeholder?: string;
}) {
  return (
    <select {...props} className={cx(INPUT.replace("w-full ", ""), "select-arrow pr-8", className ?? "w-full")}>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((o) => {
        const opt = typeof o === "string" ? { value: o, label: o } : o;
        return (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        );
      })}
    </select>
  );
}

export function Modal({
  title,
  subtitle,
  onClose,
  children,
  footer,
}: {
  title: string;
  subtitle?: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
  footer: React.ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // the page behind must not scroll while the dialog is open
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="flex max-h-[92dvh] w-full flex-col rounded-t-2xl bg-surface shadow-xl sm:max-w-lg sm:rounded-2xl"
      >
        <div className="flex items-start gap-3 border-b border-slate-200 px-5 py-4">
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-semibold text-slate-900">{title}</h2>
            {subtitle && <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="-mr-2 -mt-1 rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-5 w-5" aria-hidden>
              <path strokeLinecap="round" d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
        <div className="space-y-4 overflow-y-auto px-5 py-4">{children}</div>
        <div className="flex gap-2 border-t border-slate-200 px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] *:flex-1 sm:justify-end sm:*:flex-none">
          {footer}
        </div>
      </div>
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-surface px-6 py-10 text-center">
      <p className="text-sm font-medium text-slate-700">{title}</p>
      {children && <div className="mt-1 text-sm text-slate-500">{children}</div>}
    </div>
  );
}

export function NoAccess({ children }: { children?: React.ReactNode }) {
  return (
    <Empty title="Bạn không có quyền xem trang này">
      {children ?? "Trang này chỉ dành cho admin."}
      <div>
        <LinkButton href="/" className="mt-3">
          Về Việc hôm nay
        </LinkButton>
      </div>
    </Empty>
  );
}

export function Loading() {
  return (
    <div role="status" className="flex items-center justify-center gap-2 py-16 text-sm text-slate-400">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-brand-600" aria-hidden />
      Đang tải…
    </div>
  );
}

// Asks before something that cannot be undone; replaces the browser's own confirm box.
export function Confirm({
  title,
  children,
  confirmLabel,
  danger = true,
  onConfirm,
  onClose,
}: {
  title: string;
  children?: React.ReactNode;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Modal
      title={title}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Không</Button>
          <Button
            variant={danger ? "danger" : "primary"}
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="text-sm text-slate-600">{children}</div>
    </Modal>
  );
}

// Short confirmation after a save. Call toast() anywhere; <Toaster /> shows it.
let toastState: { id: number; text: string } | null = null;
let toastTimer: ReturnType<typeof setTimeout> | undefined;
const toastListeners = new Set<() => void>();
const setToast = (next: typeof toastState) => {
  toastState = next;
  toastListeners.forEach((l) => l());
};

export function toast(text: string) {
  clearTimeout(toastTimer);
  setToast({ id: Date.now(), text });
  toastTimer = setTimeout(() => setToast(null), 3000);
}

export function Toaster() {
  const current = useSyncExternalStore(
    (listener) => {
      toastListeners.add(listener);
      return () => toastListeners.delete(listener);
    },
    () => toastState,
    () => null,
  );
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex justify-center px-4 lg:bottom-6">
      {current && (
        <div
          key={current.id}
          className="flex items-center gap-2 rounded-full bg-neutral-800 px-4 py-2 text-sm font-medium text-white shadow-lg ring-1 ring-white/10"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} className="h-4 w-4 text-emerald-400" aria-hidden>
            <path strokeLinecap="round" strokeLinejoin="round" d="m5 12.5 4.5 4.5L19 7.5" />
          </svg>
          {current.text}
        </div>
      )}
    </div>
  );
}

export function SearchInput({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className={cx("relative w-full", className)}>
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
        aria-hidden
      >
        <path strokeLinecap="round" d="m20 20-3.5-3.5M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0Z" />
      </svg>
      <input type="search" {...props} className={cx(INPUT, "pl-9")} />
    </div>
  );
}

// Filter pills with a count each; groups that are empty step back visually.
export function Pills<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; count: number; danger?: boolean }[];
}) {
  return (
    <div className="-mx-4 mb-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          aria-pressed={value === o.value}
          className={cx(
            "rounded-full px-3 py-1.5 text-sm font-medium whitespace-nowrap ring-1 ring-inset transition-colors",
            value === o.value
              ? "bg-slate-900 text-surface ring-slate-900"
              : o.danger && o.count > 0
                ? "bg-surface text-rose-700 ring-rose-200 hover:bg-rose-50"
                : o.count === 0
                  ? "bg-transparent text-slate-400 ring-slate-200 hover:bg-surface"
                  : "bg-surface text-slate-700 ring-slate-200 hover:bg-slate-50",
          )}
        >
          {o.label} <span className="tabular-nums opacity-60">{o.count}</span>
        </button>
      ))}
    </div>
  );
}

// Page-level tabs; scroll sideways on a phone.
export function Tabs<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: React.ReactNode; badge?: React.ReactNode }[];
}) {
  return (
    <div role="tablist" className="-mx-4 mb-4 flex gap-1 overflow-x-auto border-b border-slate-200 px-4 sm:mx-0 sm:px-0">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            "-mb-px flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-sm font-medium whitespace-nowrap transition-colors",
            value === o.value ? "border-brand-600 text-brand-800" : "border-transparent text-slate-500 hover:text-slate-900",
          )}
        >
          {o.label}
          {o.badge !== undefined && (
            <span
              className={cx(
                "rounded-full px-1.5 py-0.5 text-xs leading-none tabular-nums",
                value === o.value ? "bg-brand-100 text-brand-800" : "bg-slate-100 text-slate-600",
              )}
            >
              {o.badge}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

type Role = keyof typeof ROLE_LABEL;

// 16px solid icons: a shield for admins, a person for staff.
const ROLE_ICON: Record<Role, string> = {
  manager:
    "M8.5 1.709a.75.75 0 0 0-1 0 8.963 8.963 0 0 1-4.84 2.217.75.75 0 0 0-.654.72 10.499 10.499 0 0 0 5.647 9.672.75.75 0 0 0 .694-.001 10.499 10.499 0 0 0 5.647-9.672.75.75 0 0 0-.654-.719A8.963 8.963 0 0 1 8.5 1.71Zm2.34 5.504a.75.75 0 0 0-1.18-.926L7.394 9.17l-1.156-.99a.75.75 0 1 0-.976 1.138l1.75 1.5a.75.75 0 0 0 1.078-.106l2.75-3.5Z",
  staff:
    "M8 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM12.735 14c.618 0 1.093-.561.872-1.139a6.002 6.002 0 0 0-11.215 0c-.22.578.254 1.139.872 1.139h9.47Z",
};

function RoleIcon({ role, className }: { role: Role; className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor" className={className} aria-hidden>
      <path fillRule="evenodd" clipRule="evenodd" d={ROLE_ICON[role]} />
    </svg>
  );
}

// A person's initial. The role decides the look so an admin is recognisable
// at a glance: solid brand colour with a gold shield, against plain grey for staff.
export function Avatar({ name, role, className }: { name: string; role: Role; className?: string }) {
  const admin = role === "manager";
  return (
    <span aria-hidden className={cx("relative flex h-8 w-8 shrink-0 text-sm", className)}>
      <span
        className={cx(
          "flex h-full w-full items-center justify-center rounded-full font-semibold",
          admin ? "bg-brand-600 text-white ring-2 ring-amber-400" : "bg-slate-200 text-slate-700",
        )}
      >
        {name.trim().charAt(0).toUpperCase()}
      </span>
      {admin && (
        <span className="absolute -bottom-1 -right-1 flex h-[52%] w-[52%] items-center justify-center rounded-full bg-amber-400 text-white ring-2 ring-surface">
          <RoleIcon role="manager" className="h-[78%] w-[78%]" />
        </span>
      )}
    </span>
  );
}

// The role as a labelled pill, used wherever an account is shown.
export function RoleBadge({ role, className }: { role: Role; className?: string }) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 rounded-full py-0.5 pl-1.5 pr-2 text-xs font-semibold whitespace-nowrap",
        role === "manager" ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-200",
        className,
      )}
    >
      <RoleIcon role={role} className="h-3.5 w-3.5" />
      {ROLE_LABEL[role]}
    </span>
  );
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  disabled,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: React.ReactNode }[];
  disabled?: boolean;
}) {
  return (
    <div className={cx("inline-flex rounded-lg bg-slate-100 p-0.5", disabled && "opacity-60")}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          disabled={disabled}
          aria-pressed={value === o.value}
          className={cx(
            "rounded-md px-3 py-1.5 text-sm font-medium transition-colors whitespace-nowrap",
            value === o.value ? "bg-surface text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
