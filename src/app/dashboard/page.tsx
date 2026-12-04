"use client";

import Link from "next/link";
import { useState } from "react";
import { Card, Loading, PageHeader, Select, cx } from "@/components/ui";
import { CLOSED, FARM_TYPES, FLOW, PARTNERS, SOURCES, STATUS } from "@/lib/catalog";
import { staffNames } from "@/lib/staff";
import { todayISO } from "@/lib/dates";
import { isManager, isProfileOverdue, visibleCustomers } from "@/lib/logic";
import { useDb } from "@/lib/store";
import type { Customer, Status, StrKey } from "@/lib/types";

const HAS_VISA: Status[] = ["visa", "interning", "finished"];
const WITH_FARM: Status[] = ["awaiting_visa", ...HAS_VISA];

function Kpi({ label, value, href, tone }: { label: string; value: number; href?: string; tone?: "danger" }) {
  const body = (
    <Card className={cx("h-full p-4", href && "transition-shadow hover:shadow-md")}>
      <div className="text-sm text-slate-500">{label}</div>
      <div className={cx("mt-1 text-3xl font-semibold tabular-nums", tone === "danger" && value > 0 ? "text-rose-600" : "text-slate-900")}>
        {value}
      </div>
      {href && <div className="mt-1 text-xs text-emerald-700">Xem danh sách →</div>}
    </Card>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

function Bars({ title, note, rows }: { title: string; note?: string; rows: { label: string; value: number; color?: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <Card className="p-5">
      <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
      {note && <p className="mt-0.5 text-xs text-slate-500">{note}</p>}
      <ul className="mt-3 space-y-2">
        {rows.map((r) => (
          <li key={r.label} className="grid grid-cols-[8.5rem_1fr_2rem] items-center gap-2 text-sm">
            <span className="truncate text-slate-600" title={r.label}>
              {r.label}
            </span>
            <span className="h-2.5 overflow-hidden rounded-full bg-slate-100">
              <span
                className={cx("block h-full rounded-full", r.color ?? "bg-emerald-500")}
                style={{ width: `${(r.value / max) * 100}%` }}
              />
            </span>
            <span className="text-right font-medium tabular-nums text-slate-900">{r.value}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export default function DashboardPage() {
  const db = useDb();
  const today = todayISO();
  const [year, setYear] = useState(today.slice(0, 4));
  const [month, setMonth] = useState("");

  if (!db) return <Loading />;

  const manager = isManager(db.currentStaff);
  const all = visibleCustomers(db);
  const by = (statuses: Status[]) => all.filter((c) => statuses.includes(c.status));
  const prefix = month ? `${year}-${month}` : year;
  const inPeriod = (list: Customer[], k: StrKey) => list.filter((c) => String(c[k]).startsWith(prefix)).length;
  const periodLabel = month ? `tháng ${Number(month)}/${year}` : `năm ${year}`;

  const years = [...new Set([today.slice(0, 4), ...all.map((c) => c.programDate.slice(0, 4)).filter(Boolean)])].sort().reverse();
  const months = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, "0"));
  const withFarm = by(WITH_FARM);
  const monthly = months.map((m) => all.filter((c) => c.programDate.startsWith(`${year}-${m}`)).length);
  const monthlyMax = Math.max(1, ...monthly);

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle={manager ? "Bấm vào một ô số để mở danh sách khách tương ứng." : "Số liệu tính trên các khách bạn được xem."}
      />

      <h2 className="mb-2 text-sm font-semibold text-slate-700">Tình hình hiện tại</h2>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Kpi label="Tổng khách hàng" value={all.length} href="/khach-hang" />
        <Kpi
          label="Quá hạn hồ sơ"
          value={all.filter((c) => isProfileOverdue(c, today)).length}
          href="/khach-hang?loc=overdue"
          tone="danger"
        />
        <Kpi label="Đang chờ trang trại" value={by(["sstf"]).length} href="/khach-hang?loc=sstf" />
        <Kpi label="Đang chờ visa" value={by(["awaiting_visa"]).length} href="/khach-hang?loc=awaiting_visa" />
        <Kpi label="Đã có visa (tổng)" value={by(HAS_VISA).length} href="/khach-hang?loc=has_visa" />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Bars
          title="Khách theo giai đoạn"
          rows={[...FLOW, ...CLOSED].map((s) => ({
            label: STATUS[s].short,
            value: by([s]).length,
            color: STATUS[s].dot,
          }))}
        />
        {manager && (
          <Card className="overflow-hidden">
            <h2 className="px-5 pt-5 text-sm font-semibold text-slate-900">Theo nhân viên</h2>
            <div className="overflow-x-auto">
              <table className="mt-2 w-full text-sm">
                <thead className="text-xs text-slate-500">
                  <tr className="border-b border-slate-200">
                    <th className="px-5 py-2 text-left font-medium">Nhân viên</th>
                    <th className="px-2 py-2 text-right font-medium">Tổng</th>
                    <th className="px-2 py-2 text-right font-medium">Hồ sơ</th>
                    <th className="px-2 py-2 text-right font-medium">Chờ trại</th>
                    <th className="px-2 py-2 text-right font-medium">Chờ visa</th>
                    <th className="px-2 py-2 text-right font-medium">Có visa</th>
                    <th className="px-5 py-2 text-right font-medium">Huỷ/Rớt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {staffNames().map((s) => {
                    const mine = all.filter((c) => c.staff === s);
                    const n = (st: Status[]) => mine.filter((c) => st.includes(c.status)).length || "·";
                    return (
                      <tr key={s}>
                        <td className="px-5 py-2 text-slate-900">{s}</td>
                        <td className="px-2 py-2 text-right font-medium">{mine.length}</td>
                        <td className="px-2 py-2 text-right">{n(["preparing"])}</td>
                        <td className="px-2 py-2 text-right">{n(["sstf"])}</td>
                        <td className="px-2 py-2 text-right">{n(["awaiting_visa"])}</td>
                        <td className="px-2 py-2 text-right">{n(HAS_VISA)}</td>
                        <td className="px-5 py-2 text-right">{n(CLOSED)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </div>

      <div className="mb-2 mt-8 flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-sm font-semibold text-slate-700">Kết quả trong kỳ: {periodLabel}</h2>
        <Select value={year} onChange={(e) => setYear(e.target.value)} options={years} className="w-24" aria-label="Năm" />
        <Select
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          options={months.map((m) => ({ value: m, label: `Tháng ${Number(m)}` }))}
          placeholder="Cả năm"
          className="w-32"
          aria-label="Tháng"
        />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Đăng ký chương trình" value={inPeriod(all, "programDate")} />
        <Kpi label="Đăng ký tìm trang trại" value={inPeriod(all, "farmSearchDate")} />
        <Kpi label="Có trang trại" value={inPeriod(all, "farmDate")} />
        <Kpi label="Có visa" value={inPeriod(all, "visaStartDate")} />
      </div>

      <Card className="mt-4 p-5">
        <h2 className="text-sm font-semibold text-slate-900">Đăng ký chương trình theo tháng – {year}</h2>
        <div className="mt-4 flex h-36 items-end gap-1.5 sm:gap-3">
          {monthly.map((v, i) => (
            <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
              <span className="text-xs tabular-nums text-slate-600">{v || ""}</span>
              <span
                className={cx("w-full rounded-t", months[i] === month ? "bg-emerald-600" : "bg-emerald-300")}
                style={{ height: `${Math.max((v / monthlyMax) * 80, v ? 4 : 1)}%` }}
              />
              <span className="text-xs text-slate-500">T{i + 1}</span>
            </div>
          ))}
        </div>
      </Card>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Bars
          title="Đối tác tuyển dụng"
          note="Khách từ giai đoạn có trang trại trở đi"
          rows={PARTNERS.map((p) => ({ label: p, value: withFarm.filter((c) => c.partner === p).length }))
            .filter((r) => r.value > 0)
            .sort((a, b) => b.value - a.value)}
        />
        <Bars
          title="Loại trang trại trúng tuyển"
          note="Khách từ giai đoạn có trang trại trở đi"
          rows={FARM_TYPES.map((f) => ({
            label: `${f.sector} – ${f.name}`,
            value: withFarm.filter((c) => c.farmType === f.name).length,
          }))}
        />
        <Bars
          title={`Nguồn khách – ${periodLabel}`}
          note="Theo ngày đăng ký chương trình"
          rows={SOURCES.map((s) => ({
            label: s,
            value: all.filter((c) => c.source === s && c.programDate.startsWith(prefix)).length,
          }))}
        />
      </div>
    </>
  );
}
