"use client";

import Link from "next/link";
import { useState } from "react";
import { Card, Loading, PageHeader, Select, cx } from "@/components/ui";
import { CLOSED, FARM_TYPES, FLOW, MAX_AGE, MIN_AGE, PARTNERS, SOURCES, STATUS, VB2_SCHOOLS } from "@/lib/catalog";
import { staffNames } from "@/lib/staff";
import { todayISO } from "@/lib/dates";
import { ageAtRegistration, isManager, isProfileOverdue, visibleCustomers } from "@/lib/logic";
import { useDb } from "@/lib/store";
import type { Customer, Status, StrKey } from "@/lib/types";

const HAS_VISA: Status[] = ["visa", "interning", "finished"];
const WITH_FARM: Status[] = ["awaiting_visa", ...HAS_VISA];
const FIRST_YEAR = 2025;

// What "in the period" means for each column of the detailed tables.
const MILESTONES: { label: string; key: StrKey }[] = [
  { label: "Đăng ký", key: "programDate" },
  { label: "Sẵn sàng hồ sơ (dự kiến)", key: "expectedReadyDate" },
  { label: "ĐK tìm trại", key: "farmSearchDate" },
  { label: "Có trại", key: "farmDate" },
  { label: "Có visa", key: "visaStartDate" },
  { label: "Xuất cảnh", key: "departureDate" },
];

const AGE_GROUPS: { label: string; test: (age: number | null) => boolean }[] = [
  { label: "18–20 tuổi", test: (a) => a !== null && a >= 18 && a <= 20 },
  { label: "21–23 tuổi", test: (a) => a !== null && a >= 21 && a <= 23 },
  { label: "24–26 tuổi", test: (a) => a !== null && a >= 24 && a <= 26 },
  { label: "27–29 tuổi", test: (a) => a !== null && a >= 27 && a <= 29 },
  { label: "Ngoài độ tuổi", test: (a) => a !== null && (a < MIN_AGE || a >= MAX_AGE) },
  { label: "Chưa có ngày sinh", test: (a) => a === null },
];

const TH = "px-2 py-2 text-right font-medium";
const TD = "px-2 py-2 text-right";
const dash = (n: number) => n || "·";

function Kpi({ label, value, href, tone }: { label: string; value: number; href?: string; tone?: "danger" }) {
  const body = (
    <Card className={cx("h-full p-4", href && "transition-shadow hover:shadow-md")}>
      <div className="text-sm text-slate-500">{label}</div>
      <div className={cx("mt-1 text-3xl font-semibold tabular-nums", tone === "danger" && value > 0 ? "text-rose-600" : "text-slate-900")}>
        {value}
      </div>
      {href && <div className="mt-1 text-xs text-brand-700">Xem danh sách →</div>}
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
              <span className={cx("block h-full rounded-full", r.color ?? "bg-brand-500")} style={{ width: `${(r.value / max) * 100}%` }} />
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
  const [staff, setStaff] = useState("");

  if (!db) return <Loading />;

  const manager = isManager(db.currentStaff);
  // every number on the page follows the staff filter
  const all = visibleCustomers(db).filter((c) => !staff || c.staff === staff);
  const by = (statuses: Status[]) => all.filter((c) => statuses.includes(c.status));
  const prefix = month ? `${year}-${month}` : year;
  const inPeriod = (list: Customer[], k: StrKey) => list.filter((c) => String(c[k]).startsWith(prefix)).length;
  const periodLabel = month ? `tháng ${Number(month)}/${year}` : `năm ${year}`;

  // any year since the programme started, plus next year for planned dates
  const thisYear = Number(today.slice(0, 4));
  const years = Array.from({ length: thisYear + 1 - FIRST_YEAR + 1 }, (_, i) => String(thisYear + 1 - i));
  const registered = all.filter((c) => c.programDate.startsWith(prefix));
  const countIn = (list: Customer[], key: StrKey, period: string) => list.filter((c) => String(c[key]).startsWith(period)).length;
  const months = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, "0"));
  const withFarm = by(WITH_FARM);
  const monthly = months.map((m) => all.filter((c) => c.programDate.startsWith(`${year}-${m}`)).length);
  const monthlyMax = Math.max(1, ...monthly);

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle={manager ? "Bấm vào một ô số để mở danh sách khách tương ứng." : "Số liệu tính trên các khách bạn được xem."}
      >
        {manager && (
          <Select
            value={staff}
            onChange={(e) => setStaff(e.target.value)}
            options={staffNames()}
            placeholder="Tất cả nhân viên"
            className="w-44"
            aria-label="Nhân viên"
          />
        )}
        <Select value={year} onChange={(e) => setYear(e.target.value)} options={years} className="w-24" aria-label="Năm" />
        <Select
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          options={months.map((m) => ({ value: m, label: `Tháng ${Number(m)}` }))}
          placeholder="Cả năm"
          className="w-32"
          aria-label="Tháng"
        />
      </PageHeader>

      <h2 className="mb-2 text-sm font-semibold text-slate-700">Tình hình hiện tại{staff && ` – ${staff}`}</h2>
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
        {manager && !staff && (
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

      <h2 className="mb-2 mt-8 text-sm font-semibold text-slate-700">
        Kết quả trong kỳ: {periodLabel}
        {staff && ` – ${staff}`}
      </h2>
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
                className={cx("w-full rounded-t", months[i] === month ? "bg-brand-600" : "bg-brand-300")}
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

      <h2 className="mb-2 mt-8 text-sm font-semibold text-slate-700">Thống kê chi tiết</h2>

      <Card className="overflow-hidden">
        <h3 className="px-5 pt-5 text-sm font-semibold text-slate-900">Theo từng tháng – {year}</h3>
        <p className="px-5 text-xs text-slate-500">
          Mỗi cột đếm theo ngày tương ứng của khách (ngày đăng ký, ngày có trại, ngày visa bắt đầu…).
        </p>
        <div className="overflow-x-auto">
          <table className="mt-2 w-full text-sm">
            <thead className="text-xs text-slate-500">
              <tr className="border-b border-slate-200">
                <th className="px-5 py-2 text-left font-medium">Tháng</th>
                {MILESTONES.map((m) => (
                  <th key={m.key} className={TH}>
                    {m.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {months.map((m) => (
                <tr key={m} className={m === month ? "bg-brand-50" : undefined}>
                  <td className="px-5 py-2 text-slate-900">Tháng {Number(m)}</td>
                  {MILESTONES.map((x) => (
                    <td key={x.key} className={TD}>
                      {dash(countIn(all, x.key, `${year}-${m}`))}
                    </td>
                  ))}
                </tr>
              ))}
              <tr className="bg-slate-50 font-semibold text-slate-900">
                <td className="px-5 py-2">Cả năm</td>
                {MILESTONES.map((x) => (
                  <td key={x.key} className={TD}>
                    {countIn(all, x.key, year)}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </Card>

      {manager && !staff && (
        <Card className="mt-4 overflow-hidden">
          <h3 className="px-5 pt-5 text-sm font-semibold text-slate-900">Kết quả theo nhân viên – {periodLabel}</h3>
          <div className="overflow-x-auto">
            <table className="mt-2 w-full text-sm">
              <thead className="text-xs text-slate-500">
                <tr className="border-b border-slate-200">
                  <th className="px-5 py-2 text-left font-medium">Nhân viên</th>
                  <th className={TH}>Đăng ký</th>
                  <th className={TH}>Nam</th>
                  <th className={TH}>Nữ</th>
                  <th className={TH}>Chăn nuôi</th>
                  <th className={TH}>Trồng trọt</th>
                  {MILESTONES.slice(1).map((m) => (
                    <th key={m.key} className={TH}>
                      {m.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {[...staffNames(), ""].map((name) => {
                  const mine = name ? all.filter((c) => c.staff === name) : all;
                  const signed = mine.filter((c) => c.programDate.startsWith(prefix));
                  const n = (test: (c: Customer) => boolean) => dash(signed.filter(test).length);
                  return (
                    <tr key={name} className={name ? undefined : "bg-slate-50 font-semibold text-slate-900"}>
                      <td className="px-5 py-2 text-slate-900">{name || "Toàn công ty"}</td>
                      <td className={cx(TD, "font-medium")}>{signed.length}</td>
                      <td className={TD}>{n((c) => c.gender === "Nam")}</td>
                      <td className={TD}>{n((c) => c.gender === "Nữ")}</td>
                      <td className={TD}>{n((c) => c.sector === "Chăn nuôi")}</td>
                      <td className={TD}>{n((c) => c.sector === "Trồng trọt")}</td>
                      {MILESTONES.slice(1).map((m) => (
                        <td key={m.key} className={TD}>
                          {dash(countIn(mine, m.key, prefix))}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Bars
          title={`Giới tính và lĩnh vực – ${periodLabel}`}
          note="Khách đăng ký chương trình trong kỳ"
          rows={[
            { label: "Nam", value: registered.filter((c) => c.gender === "Nam").length },
            { label: "Nữ", value: registered.filter((c) => c.gender === "Nữ").length },
            { label: "Chăn nuôi", value: registered.filter((c) => c.sector === "Chăn nuôi").length, color: "bg-sky-500" },
            { label: "Trồng trọt", value: registered.filter((c) => c.sector === "Trồng trọt").length, color: "bg-sky-500" },
          ]}
        />
        <Bars
          title={`Độ tuổi khi đăng ký – ${periodLabel}`}
          note={`Độ tuổi được tham gia: ${MIN_AGE} đến dưới ${MAX_AGE}`}
          rows={AGE_GROUPS.map((g) => ({ label: g.label, value: registered.filter((c) => g.test(ageAtRegistration(c))).length }))}
        />
        <Bars
          title={`Trường học VB2 – ${periodLabel}`}
          note="Khách đăng ký chương trình trong kỳ"
          rows={[
            ...VB2_SCHOOLS.map((v) => ({ label: v, value: registered.filter((c) => c.vb2School === v).length })).filter((r) => r.value > 0),
            { label: "Chưa có trường", value: registered.filter((c) => !c.vb2School).length },
          ].sort((a, b) => b.value - a.value)}
        />
      </div>
    </>
  );
}
