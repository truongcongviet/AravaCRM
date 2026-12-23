"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { todayISO } from "@/lib/dates";
import { todoAlerts } from "@/lib/english";
import { isManager } from "@/lib/logic";
import { actions, useAuth, useDb } from "@/lib/store";
import { setTheme, useTheme, type Theme } from "@/lib/theme";
import Login from "./Login";
import PasswordDialog from "./PasswordDialog";
import { Avatar, Button, Loading, RoleBadge, Toaster, cx } from "./ui";

const ICON = {
  today: "M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
  consulting:
    "M20.25 8.511c.884.284 1.5 1.128 1.5 2.097v4.286c0 1.136-.847 2.1-1.98 2.193-.34.027-.68.052-1.02.072v3.091l-3-3c-1.354 0-2.694-.055-4.02-.163a2.115 2.115 0 0 1-.825-.242m9.345-8.334a2.126 2.126 0 0 0-.476-.095 48.64 48.64 0 0 0-8.048 0c-1.131.094-1.976 1.057-1.976 2.192v4.286c0 .837.46 1.58 1.155 1.951m9.345-8.334V6.637c0-1.621-1.152-3.026-2.76-3.235A48.455 48.455 0 0 0 11.25 3c-2.115 0-4.198.137-6.24.402-1.608.209-2.76 1.614-2.76 3.235v6.226c0 1.621 1.152 3.026 2.76 3.235.577.075 1.157.14 1.74.194V21l4.155-4.155",
  english:
    "M4.26 10.147a60.438 60.438 0 0 0-.491 6.347A48.62 48.62 0 0 1 12 20.904a48.62 48.62 0 0 1 8.232-4.41 60.46 60.46 0 0 0-.491-6.347m-15.482 0a50.636 50.636 0 0 0-2.658-.813A59.906 59.906 0 0 1 12 3.493a59.903 59.903 0 0 1 10.399 5.84c-.896.248-1.783.52-2.658.814m-15.482 0A50.717 50.717 0 0 1 12 13.489a50.702 50.702 0 0 1 7.74-3.342M6.75 15a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5Zm0 0v-3.675A55.378 55.378 0 0 1 12 8.443m-7.007 11.55A5.981 5.981 0 0 0 6.75 15.75v-1.5",
  moon: "M21.752 15.002A9.72 9.72 0 0 1 18 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 0 0 3 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 0 0 9.002-5.998Z",
  more: "M6.75 12a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0ZM12.75 12a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0ZM18.75 12a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0Z",
  customers:
    "M15 19.128a9.38 9.38 0 0 0 2.625.372 9.337 9.337 0 0 0 4.121-.952 4.125 4.125 0 0 0-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 0 1 8.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0 1 11.964-3.07M12 6.375a3.375 3.375 0 1 1-6.75 0 3.375 3.375 0 0 1 6.75 0Zm8.25 2.25a2.625 2.625 0 1 1-5.25 0 2.625 2.625 0 0 1 5.25 0Z",
  tasks:
    "M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 0 0 2.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 0 0-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 0 0 .75-.75 2.25 2.25 0 0 0-.1-.664m-5.8 0A2.251 2.251 0 0 1 13.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25ZM6.75 12h.008v.008H6.75V12Zm0 3h.008v.008H6.75V15Zm0 3h.008v.008H6.75V18Z",
  payments:
    "M2.25 8.25h19.5M2.25 9h19.5m-16.5 5.25h6m-6 2.25h3m-3.75 3h15a2.25 2.25 0 0 0 2.25-2.25V6.75A2.25 2.25 0 0 0 19.5 4.5h-15a2.25 2.25 0 0 0-2.25 2.25v10.5A2.25 2.25 0 0 0 4.5 19.5Z",
  staff:
    "M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.501 20.118a7.5 7.5 0 0 1 14.998 0A17.933 17.933 0 0 1 12 21.75c-2.676 0-5.216-.584-7.499-1.632Z",
  dashboard:
    "M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 0 1 3 19.875v-6.75ZM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 0 1-1.125-1.125V8.625ZM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 0 1-1.125-1.125V4.125Z",
};

// In the order a customer moves through the company. `short` is the label on a phone.
const NAV = [
  { href: "/", label: "Việc hôm nay", short: "Hôm nay", icon: ICON.today, managerOnly: false },
  { href: "/tu-van", label: "Tư vấn", short: "Tư vấn", icon: ICON.consulting, managerOnly: false },
  { href: "/khach-hang", label: "Khách hàng", short: "Khách hàng", icon: ICON.customers, managerOnly: false },
  { href: "/tieng-anh", label: "Lớp tiếng Anh", short: "Tiếng Anh", icon: ICON.english, managerOnly: false },
  { href: "/task-sstf", label: "Task SSTF", short: "Task SSTF", icon: ICON.tasks, managerOnly: false },
  { href: "/thanh-toan", label: "Thanh toán", short: "Thanh toán", icon: ICON.payments, managerOnly: true },
  { href: "/dashboard", label: "Dashboard", short: "Dashboard", icon: ICON.dashboard, managerOnly: false },
  { href: "/nhan-vien", label: "Nhân viên", short: "Nhân viên", icon: ICON.staff, managerOnly: true },
];
// A phone has room for this many; the rest sit behind "Thêm".
const BOTTOM_NAV = 4;

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} className="h-5 w-5 shrink-0" aria-hidden>
      <path strokeLinecap="round" strokeLinejoin="round" d={d} />
    </svg>
  );
}

// Light / dark switch, shown next to the account actions.
function ThemeSwitch({ theme, className }: { theme: Theme; className?: string }) {
  const dark = theme === "dark";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      onClick={() => setTheme(dark ? "light" : "dark")}
      className={cx("flex w-full items-center gap-2 text-left text-slate-600 hover:bg-slate-100 hover:text-slate-900", className)}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} className="h-4 w-4 shrink-0" aria-hidden>
        <path strokeLinecap="round" strokeLinejoin="round" d={ICON.moon} />
      </svg>
      <span className="flex-1">Giao diện tối</span>
      <span
        className={cx("flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors", dark ? "bg-brand-600" : "bg-slate-300")}
      >
        <span className={cx("h-4 w-4 rounded-full bg-white shadow transition-transform", dark && "translate-x-4")} />
      </span>
    </button>
  );
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const theme = useTheme();
  const { phase, error } = useAuth();
  const db = useDb();
  const [changingPassword, setChangingPassword] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  if (phase === "signed_out") return <Login />;
  if (phase === "blocked") {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-3 px-4 text-center">
        <p className="text-sm text-slate-700">Tài khoản của bạn chưa được cấp quyền hoặc đã bị khoá. Liên hệ admin để được hỗ trợ.</p>
        <Button onClick={() => actions.signOut()}>Đăng xuất</Button>
      </div>
    );
  }
  if (!db) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-3 px-4">
        {error ? <p className="text-sm text-rose-600">{error}</p> : <Loading />}
      </div>
    );
  }

  const manager = isManager(db.currentStaff);
  const role = manager ? "manager" : "staff";
  const nav = NAV.filter((item) => !item.managerOnly || manager);
  const more = nav.slice(BOTTOM_NAV);
  const urgent = todoAlerts(db, todayISO()).filter(
    (a) => (a.level === "overdue" || a.level === "today") && a.owners.includes(db.currentStaff) && (manager || a.action !== "payment"),
  ).length;

  return (
    <div className="flex min-h-dvh">
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-slate-200 bg-surface lg:flex">
        <Link href="/" className="flex items-center gap-3 px-5 py-5">
          <Image src="/logo.png" alt="" width={40} height={40} priority />
          <div>
            <div className="text-lg font-semibold leading-tight tracking-tight text-slate-900">ARAVA</div>
            <div className="text-xs text-slate-500">Chương trình Đan Mạch</div>
          </div>
        </Link>
        <nav className="flex-1 space-y-1 px-3">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive(item.href) ? "page" : undefined}
              className={cx(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium",
                isActive(item.href) ? "bg-brand-50 text-brand-800" : "text-slate-600 hover:bg-slate-100",
              )}
            >
              <Icon d={item.icon} />
              <span className="flex-1">{item.label}</span>
              {item.href === "/" && urgent > 0 && (
                <span className="rounded-full bg-danger px-1.5 py-0.5 text-xs font-semibold leading-none text-white">{urgent}</span>
              )}
            </Link>
          ))}
        </nav>
        <div className="border-t border-slate-200 p-3">
          <div className="flex items-center gap-2.5 px-2 py-1">
            <Avatar name={db.currentStaff} role={role} className="h-9 w-9" />
            <div className="min-w-0">
              <div className="truncate text-sm font-medium text-slate-900">{db.currentStaff}</div>
              <RoleBadge role={role} className="mt-0.5" />
            </div>
          </div>
          <ThemeSwitch theme={theme} className="mt-2 rounded-md px-2 py-1.5 text-xs font-medium" />
          <div className="mt-1 grid grid-cols-2 gap-1 text-xs font-medium">
            <button
              type="button"
              onClick={() => setChangingPassword(true)}
              className="rounded-md px-2 py-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            >
              Đổi mật khẩu
            </button>
            <button
              type="button"
              onClick={() => actions.signOut()}
              className="rounded-md px-2 py-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            >
              Đăng xuất
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-slate-200 bg-surface px-4 py-3 lg:hidden">
          <Link href="/" className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <Image src="/logo.png" alt="" width={28} height={28} priority />
            ARAVA
          </Link>
          <div className="relative">
            <button
              type="button"
              onClick={() => setAccountOpen((v) => !v)}
              aria-expanded={accountOpen}
              aria-label="Tài khoản"
              className="flex items-center gap-2 rounded-full py-0.5 pl-0.5 pr-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              <Avatar name={db.currentStaff} role={role} className="h-7 w-7 text-xs" />
              {db.currentStaff}
              <span className="text-xs text-slate-400" aria-hidden>
                ▾
              </span>
            </button>
            {accountOpen && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setAccountOpen(false)} />
                <div className="absolute right-0 z-20 mt-1 w-52 rounded-lg bg-surface py-1 shadow-lg ring-1 ring-slate-200">
                  <div className="border-b border-slate-100 px-3 py-2">
                    <RoleBadge role={role} />
                  </div>
                  <ThemeSwitch theme={theme} className="px-3 py-2.5 text-sm" />
                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      setChangingPassword(true);
                    }}
                    className="block w-full px-3 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50"
                  >
                    Đổi mật khẩu
                  </button>
                  <button
                    type="button"
                    onClick={() => actions.signOut()}
                    className="block w-full px-3 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50"
                  >
                    Đăng xuất
                  </button>
                </div>
              </>
            )}
          </div>
        </header>
        {error && (
          <div role="alert" className="flex items-start justify-between gap-3 bg-danger px-4 py-2 text-sm text-white">
            <span>{error}</span>
            <button type="button" onClick={() => actions.clearError()} className="shrink-0 underline">
              Đóng
            </button>
          </div>
        )}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-24 pt-5 sm:px-6 lg:pb-10 lg:pt-8">{children}</main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-30 flex border-t border-slate-200 bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
        {nav.slice(0, BOTTOM_NAV).map((item) => (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive(item.href) ? "page" : undefined}
            className={cx(
              "relative flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium",
              isActive(item.href) ? "text-brand-700" : "text-slate-500",
            )}
          >
            <Icon d={item.icon} />
            {item.short}
            {item.href === "/" && urgent > 0 && (
              <span className="absolute left-1/2 top-1 ml-1.5 rounded-full bg-danger px-1.5 text-[10px] font-semibold text-white">
                {urgent}
              </span>
            )}
          </Link>
        ))}
        <button
          type="button"
          onClick={() => setMoreOpen((v) => !v)}
          aria-expanded={moreOpen}
          className={cx(
            "flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium",
            moreOpen || more.some((item) => isActive(item.href)) ? "text-brand-700" : "text-slate-500",
          )}
        >
          <Icon d={ICON.more} />
          Thêm
        </button>
      </nav>
      {moreOpen && (
        <div className="lg:hidden">
          <div className="fixed inset-0 z-30 bg-black/25" onClick={() => setMoreOpen(false)} />
          <div className="fixed bottom-[calc(3.75rem+env(safe-area-inset-bottom))] right-2 z-40 w-56 rounded-xl bg-surface py-1 shadow-lg ring-1 ring-slate-200">
            {more.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMoreOpen(false)}
                aria-current={isActive(item.href) ? "page" : undefined}
                className={cx(
                  "flex items-center gap-3 px-4 py-3 text-sm font-medium",
                  isActive(item.href) ? "text-brand-800" : "text-slate-700 active:bg-slate-50",
                )}
              >
                <Icon d={item.icon} />
                {item.label}
              </Link>
            ))}
          </div>
        </div>
      )}

      {changingPassword && <PasswordDialog onClose={() => setChangingPassword(false)} />}
      <Toaster />
    </div>
  );
}
