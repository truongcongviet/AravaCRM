"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { todayISO } from "@/lib/dates";
import { allAlerts, isManager, visibleCustomers } from "@/lib/logic";
import { actions, useAuth, useDb } from "@/lib/store";
import Login from "./Login";
import PasswordDialog from "./PasswordDialog";
import { Avatar, Button, Loading, RoleBadge, Toaster, cx } from "./ui";

const ICON = {
  today: "M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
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

const NAV = [
  { href: "/", label: "Việc hôm nay", icon: ICON.today, managerOnly: false },
  { href: "/khach-hang", label: "Khách hàng", icon: ICON.customers, managerOnly: false },
  { href: "/task-sstf", label: "Task SSTF", icon: ICON.tasks, managerOnly: false },
  { href: "/thanh-toan", label: "Thanh toán", icon: ICON.payments, managerOnly: true },
  { href: "/dashboard", label: "Dashboard", icon: ICON.dashboard, managerOnly: false },
  { href: "/nhan-vien", label: "Nhân viên", icon: ICON.staff, managerOnly: true },
];

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} className="h-5 w-5 shrink-0" aria-hidden>
      <path strokeLinecap="round" strokeLinejoin="round" d={d} />
    </svg>
  );
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { phase, error } = useAuth();
  const db = useDb();
  const [changingPassword, setChangingPassword] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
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
  const urgent = allAlerts(visibleCustomers(db), todayISO()).filter(
    (a) => (a.level === "overdue" || a.level === "today") && a.owners.includes(db.currentStaff) && (manager || a.action !== "payment"),
  ).length;

  return (
    <div className="flex min-h-dvh">
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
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
                <span className="rounded-full bg-rose-600 px-1.5 py-0.5 text-xs font-semibold leading-none text-white">{urgent}</span>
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
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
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
                <div className="absolute right-0 z-20 mt-1 w-48 rounded-lg bg-white py-1 shadow-lg ring-1 ring-slate-200">
                  <div className="border-b border-slate-100 px-3 py-2">
                    <RoleBadge role={role} />
                  </div>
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
          <div role="alert" className="flex items-start justify-between gap-3 bg-rose-600 px-4 py-2 text-sm text-white">
            <span>{error}</span>
            <button type="button" onClick={() => actions.clearError()} className="shrink-0 underline">
              Đóng
            </button>
          </div>
        )}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-24 pt-5 sm:px-6 lg:pb-10 lg:pt-8">{children}</main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-30 flex border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
        {nav.map((item) => (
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
            {item.label}
            {item.href === "/" && urgent > 0 && (
              <span className="absolute left-1/2 top-1 ml-1.5 rounded-full bg-rose-600 px-1.5 text-[10px] font-semibold text-white">
                {urgent}
              </span>
            )}
          </Link>
        ))}
      </nav>

      {changingPassword && <PasswordDialog onClose={() => setChangingPassword(false)} />}
      <Toaster />
    </div>
  );
}
