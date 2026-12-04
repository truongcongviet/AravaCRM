"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PayBadge } from "@/components/PaymentTab";
import { Card, Empty, INPUT, Loading, NoAccess, PageHeader, Select, cx } from "@/components/ui";
import { SECTORS } from "@/lib/catalog";
import { fmt, todayISO } from "@/lib/dates";
import { feeOf, hasFee, isManager, isPaymentOverdue, money, paidOf, payState, paymentDue, remainingOf } from "@/lib/logic";
import { useDb } from "@/lib/store";
import type { Customer } from "@/lib/types";

type Filter = "open" | "overdue" | "no_invoice" | "paid" | "all";

const noInvoice = (c: Customer) => c.payments.some((p) => !p.invoiceNo);

function Kpi({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: "good" | "danger" }) {
  return (
    <Card className="p-4">
      <div className="text-sm text-slate-500">{label}</div>
      <div
        className={cx(
          "mt-1 text-xl font-semibold tabular-nums sm:text-2xl",
          tone === "danger" ? "text-rose-600" : tone === "good" ? "text-emerald-700" : "text-slate-900",
        )}
      >
        {value}
      </div>
      {sub && <div className="mt-0.5 text-xs text-slate-500">{sub}</div>}
    </Card>
  );
}

export default function PaymentsPage() {
  const db = useDb();
  const router = useRouter();
  const today = todayISO();
  const [filter, setFilter] = useState<Filter>("open");
  const [sector, setSector] = useState("");
  const [query, setQuery] = useState("");
  const [year, setYear] = useState(today.slice(0, 4));

  if (!db) return <Loading />;
  if (!isManager(db.currentStaff)) return <NoAccess />;

  const all = db.customers.filter(hasFee);
  const sum = (list: Customer[], f: (c: Customer) => number) => list.reduce((s, c) => s + f(c), 0);
  const overdue = all.filter((c) => isPaymentOverdue(c, today));

  const test: Record<Filter, (c: Customer) => boolean> = {
    open: (c) => payState(c) !== "paid",
    overdue: (c) => isPaymentOverdue(c, today),
    no_invoice: noInvoice,
    paid: (c) => payState(c) === "paid",
    all: () => true,
  };
  const q = query.trim().toLowerCase();
  const pool = all.filter((c) => (!sector || c.sector === sector) && (!q || [c.name, c.code].some((v) => v.toLowerCase().includes(q))));
  const rows = pool
    .filter(test[filter])
    // most overdue first, customers without a due date last
    .sort((a, b) => (paymentDue(a) || "9999").localeCompare(paymentDue(b) || "9999"));

  const pills: { value: Filter; label: string }[] = [
    { value: "open", label: "Chưa thu đủ" },
    { value: "overdue", label: "Quá hạn" },
    { value: "no_invoice", label: "Chưa xuất hoá đơn" },
    { value: "paid", label: "Đã thu đủ" },
    { value: "all", label: "Tất cả" },
  ];

  // collected: by the date money came in; expected: what is still owed, by due date
  const months = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, "0"));
  const byMonth = months.map((m) => {
    const prefix = `${year}-${m}`;
    return {
      m,
      collected: sum(all, (c) => c.payments.filter((p) => p.date.startsWith(prefix)).reduce((s, p) => s + p.amount, 0)),
      expected: sum(
        all.filter((c) => paymentDue(c).startsWith(prefix)),
        remainingOf,
      ),
    };
  });
  const noDue = all.filter((c) => remainingOf(c) > 0 && !paymentDue(c));
  const years = [
    ...new Set([
      today.slice(0, 4),
      ...all
        .flatMap((c) => [paymentDue(c), ...c.payments.map((p) => p.date)])
        .filter(Boolean)
        .map((d) => d.slice(0, 4)),
    ]),
  ]
    .sort()
    .reverse();
  const peak = Math.max(1, ...byMonth.map((r) => Math.max(r.collected, r.expected)));

  return (
    <>
      <PageHeader title="Thanh toán" subtitle="Phí dịch vụ của khách đã có visa. Chỉ quản lý xem được trang này." />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Tổng phải thu" value={money(sum(all, feeOf))} sub={`${all.length} khách`} />
        <Kpi label="Đã thu" value={money(sum(all, paidOf))} tone="good" />
        <Kpi label="Còn phải thu" value={money(sum(all, remainingOf))} />
        <Kpi
          label="Quá hạn"
          value={money(sum(overdue, remainingOf))}
          sub={`${overdue.length} khách`}
          tone={overdue.length ? "danger" : undefined}
        />
      </div>

      <div className="mb-3 mt-6 flex flex-col gap-2 sm:flex-row">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Tìm theo tên hoặc mã…"
          className={INPUT}
        />
        <Select
          value={sector}
          onChange={(e) => setSector(e.target.value)}
          options={SECTORS}
          placeholder="Tất cả lĩnh vực"
          className="w-full sm:w-40"
        />
      </div>
      <div className="-mx-4 mb-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {pills.map((p) => (
          <button
            key={p.value}
            type="button"
            onClick={() => setFilter(p.value)}
            aria-pressed={filter === p.value}
            className={cx(
              "rounded-full px-3 py-1.5 text-sm font-medium whitespace-nowrap ring-1 ring-inset transition-colors",
              filter === p.value ? "bg-slate-900 text-white ring-slate-900" : "bg-white text-slate-600 ring-slate-200 hover:bg-slate-50",
            )}
          >
            {p.label} <span className="opacity-60">{pool.filter(test[p.value]).length}</span>
          </button>
        ))}
      </div>

      {rows.length === 0 ? (
        <Empty title="Không có khách nào trong nhóm này" />
      ) : (
        <>
          <Card className="hidden overflow-hidden md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Khách hàng</th>
                  <th className="px-4 py-2.5 text-right">Phải thu</th>
                  <th className="px-4 py-2.5 text-right">Đã thu</th>
                  <th className="px-4 py-2.5 text-right">Còn lại</th>
                  <th className="px-4 py-2.5">Hạn thu</th>
                  <th className="px-4 py-2.5">Tình trạng</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((c) => {
                  const late = isPaymentOverdue(c, today);
                  return (
                    <tr
                      key={c.id}
                      onClick={() => router.push(`/khach-hang/${c.id}?tab=payment`)}
                      className="cursor-pointer hover:bg-slate-50"
                    >
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{c.name}</div>
                        <div className="text-xs text-slate-500">
                          {c.code} · {c.sector}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">{money(feeOf(c))}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-emerald-700">{money(paidOf(c))}</td>
                      <td
                        className={cx(
                          "px-4 py-3 text-right font-medium tabular-nums",
                          remainingOf(c) ? "text-slate-900" : "text-slate-400",
                        )}
                      >
                        {money(remainingOf(c))}
                      </td>
                      <td className={cx("px-4 py-3", late ? "font-medium text-rose-600" : "text-slate-700")}>
                        {remainingOf(c) === 0 ? "—" : paymentDue(c) ? fmt(paymentDue(c)) : "Thiếu ngày xuất cảnh"}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <PayBadge c={c} />
                          {noInvoice(c) && <span className="text-xs text-amber-700">Chưa xuất HĐ</span>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>

          <ul className="space-y-2 md:hidden">
            {rows.map((c) => (
              <li key={c.id}>
                <Link href={`/khach-hang/${c.id}?tab=payment`} className="block rounded-xl bg-white p-3.5 ring-1 ring-slate-200">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate font-medium text-slate-900">{c.name}</div>
                      <div className="text-xs text-slate-500">{c.code}</div>
                    </div>
                    <PayBadge c={c} />
                  </div>
                  <div className="mt-2 flex items-baseline justify-between text-sm">
                    <span className="text-slate-500">
                      Còn <b className="text-slate-900">{money(remainingOf(c))}</b> / {money(feeOf(c))}
                    </span>
                    <span className={isPaymentOverdue(c, today) ? "font-medium text-rose-600" : "text-slate-500"}>
                      {remainingOf(c) > 0 && paymentDue(c) ? `Hạn ${fmt(paymentDue(c))}` : ""}
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}

      <div className="mb-2 mt-8 flex items-center gap-2">
        <h2 className="mr-auto text-sm font-semibold text-slate-700">Doanh thu theo tháng – {year}</h2>
        <Select value={year} onChange={(e) => setYear(e.target.value)} options={years} className="w-24" aria-label="Năm" />
      </div>
      <Card className="overflow-hidden">
        <table className="w-full text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-2.5 text-left">Tháng</th>
              <th className="px-4 py-2.5 text-right">Đã thu</th>
              <th className="px-4 py-2.5 text-right">Còn phải thu (theo hạn)</th>
              <th className="hidden w-1/3 px-4 py-2.5 sm:table-cell" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 tabular-nums">
            {byMonth.map((r) => (
              <tr key={r.m} className={r.collected || r.expected ? "" : "text-slate-300"}>
                <td className="px-4 py-2">Tháng {Number(r.m)}</td>
                <td className="px-4 py-2 text-right">{r.collected ? money(r.collected) : "—"}</td>
                <td className="px-4 py-2 text-right">{r.expected ? money(r.expected) : "—"}</td>
                <td className="hidden px-4 py-2 sm:table-cell">
                  <div className="flex h-2 gap-0.5">
                    <span className="rounded-full bg-emerald-500" style={{ width: `${(r.collected / peak) * 100}%` }} />
                    <span className="rounded-full bg-amber-400" style={{ width: `${(r.expected / peak) * 100}%` }} />
                  </div>
                </td>
              </tr>
            ))}
            <tr className="bg-slate-50 font-semibold text-slate-900">
              <td className="px-4 py-2.5">Cả năm</td>
              <td className="px-4 py-2.5 text-right text-emerald-700">{money(byMonth.reduce((s, r) => s + r.collected, 0))}</td>
              <td className="px-4 py-2.5 text-right">{money(byMonth.reduce((s, r) => s + r.expected, 0))}</td>
              <td className="hidden sm:table-cell" />
            </tr>
          </tbody>
        </table>
      </Card>
      {noDue.length > 0 && (
        <p className="mt-2 text-xs text-slate-500">
          Chưa tính vào bảng: {money(sum(noDue, remainingOf))} của {noDue.length} khách chưa có hạn thu (thiếu ngày xuất cảnh).
        </p>
      )}
    </>
  );
}
