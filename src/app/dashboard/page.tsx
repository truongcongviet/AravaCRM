"use client";

import Link from "next/link";
import { useState } from "react";
import { Card, Loading, PageHeader, Pills, Select, Tabs, cx } from "@/components/ui";
import { CLOSED, FARM_TYPES, FLOW, MAX_AGE, MIN_AGE, PARTNERS, SOURCES, STATUS, VB2_SCHOOLS } from "@/lib/catalog";
import { staffNames } from "@/lib/staff";
import { todayISO } from "@/lib/dates";
import { ageAtRegistration, isManager, isProfileOverdue, visibleCustomers } from "@/lib/logic";
import { useDb } from "@/lib/store";
import type { Customer, Status, StrKey } from "@/lib/types";

type View = "overview" | "now" | "period" | "monthly" | "yearly";

const HAS_VISA: Status[] = ["visa", "interning", "finished"];
// stages a customer goes through once a farm has accepted them
const FARM_STAGES: Status[] = ["awaiting_visa", "visa", "interning", "finished"];
const FIRST_YEAR = 2025;

// The date that puts a customer "in" a month or year for each milestone.
const MILESTONES: { label: string; key: StrKey }[] = [
  { label: "Đăng ký", key: "programDate" },
  { label: "Sẵn sàng hồ sơ (dự kiến)", key: "expectedReadyDate" },
  { label: "ĐK tìm trại", key: "farmSearchDate" },
  { label: "Có trại", key: "farmDate" },
  { label: "Có visa", key: "visaStartDate" },
  { label: "Xuất cảnh", key: "departureDate" },
];

const AGE_GROUPS: { label: string; test: (age: number | null) => boolean }[] = [
  { label: "18–20", test: (a) => a !== null && a >= 18 && a <= 20 },
  { label: "21–23", test: (a) => a !== null && a >= 21 && a <= 23 },
  { label: "24–26", test: (a) => a !== null && a >= 24 && a <= 26 },
  { label: "27–29", test: (a) => a !== null && a >= 27 && a <= 29 },
  { label: "Ngoài độ tuổi", test: (a) => a !== null && (a < MIN_AGE || a >= MAX_AGE) },
  { label: "Chưa có ngày sinh", test: (a) => a === null },
];

const count = (list: Customer[], test: (c: Customer) => boolean) => list.filter(test).length;
const percent = (n: number, total: number) => (total ? `${Math.round((n / total) * 100)}%` : "–");

// Columns shared by several tables: each takes a list of customers and returns one row of numbers.
const GENDER_SECTOR_COLUMNS = ["Nam", "Nữ", "Chăn nuôi", "Trồng trọt", "Tổng đăng ký"];
const genderSector = (list: Customer[]) => [
  count(list, (c) => c.gender === "Nam"),
  count(list, (c) => c.gender === "Nữ"),
  count(list, (c) => c.sector === "Chăn nuôi"),
  count(list, (c) => c.sector === "Trồng trọt"),
  list.length,
];

const AGE_COLUMNS = [...AGE_GROUPS.map((g) => g.label), "Tổng đăng ký", "Tuổi trung bình"];
function ages(list: Customer[]): (number | string)[] {
  const known = list.map(ageAtRegistration).filter((a): a is number => a !== null);
  const average = known.length ? String(Math.round((known.reduce((s, a) => s + a, 0) / known.length) * 10) / 10) : "";
  return [...AGE_GROUPS.map((g) => count(list, (c) => g.test(ageAtRegistration(c)))), list.length, average];
}

const SOURCE_COLUMNS = [...SOURCES, "Chưa có nguồn", "Tổng"];
const sources = (list: Customer[]) => [
  ...SOURCES.map((s) => count(list, (c) => c.source === s)),
  count(list, (c) => !c.source),
  list.length,
];

const FARM_COLUMNS = [...FARM_TYPES.map((f) => f.name), "Chưa nhập loại trại", "Tổng"];
const farmTypes = (list: Customer[]) => [
  ...FARM_TYPES.map((f) => count(list, (c) => c.farmType === f.name)),
  count(list, (c) => !c.farmType),
  list.length,
];

const STAGE_COLUMNS = ["Chờ kết quả visa", "Đã có visa", "Đang thực tập", "Kết thúc thực tập", "Tổng"];
const stages = (list: Customer[]) => [...FARM_STAGES.map((s) => count(list, (c) => c.status === s)), list.length];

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

interface TableRow {
  label: string;
  values: (number | string)[];
  // totals row
  strong?: boolean;
}

// A plain table of counts. Zeros are shown as a dot so the real numbers stand out.
function Table({
  title,
  note,
  corner,
  columns,
  rows,
  children,
}: {
  title: string;
  note?: string;
  corner: string;
  columns: string[];
  rows: TableRow[];
  children?: React.ReactNode;
}) {
  return (
    <Card className="overflow-hidden">
      <div className="px-5 pt-5">
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        {note && <p className="mt-0.5 text-xs text-slate-500">{note}</p>}
        {children && <div className="mt-3">{children}</div>}
      </div>
      <div className="overflow-x-auto">
        <table className="mt-2 w-full text-sm">
          <thead className="text-xs text-slate-500">
            <tr className="border-b border-slate-200">
              <th className="sticky left-0 bg-white px-5 py-2 text-left font-medium">{corner}</th>
              {columns.map((c) => (
                <th key={c} className="px-2 py-2 text-right font-medium last:pr-5">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 tabular-nums">
            {rows.map((r) => (
              <tr key={r.label} className={r.strong ? "bg-slate-50 font-semibold text-slate-900" : undefined}>
                <td className={cx("sticky left-0 px-5 py-2 text-slate-900", r.strong ? "bg-slate-50" : "bg-white")}>{r.label}</td>
                {r.values.map((v, i) => (
                  <td key={i} className={cx("px-2 py-2 text-right last:pr-5", v === 0 && !r.strong && "text-slate-300")}>
                    {v === 0 && !r.strong ? "·" : v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

export default function DashboardPage() {
  const db = useDb();
  const today = todayISO();
  const [view, setView] = useState<View>("overview");
  const [year, setYear] = useState(today.slice(0, 4));
  const [month, setMonth] = useState("");
  const [staff, setStaff] = useState("");
  const [metric, setMetric] = useState<StrKey>("programDate");

  if (!db) return <Loading />;

  const manager = isManager(db.currentStaff);
  // every number on the page follows the staff filter
  const all = visibleCustomers(db).filter((c) => !staff || c.staff === staff);
  const by = (statuses: Status[]) => all.filter((c) => statuses.includes(c.status));
  // customers whose date `key` falls in a month ("2026-03") or a year ("2026")
  const on = (key: StrKey, period: string) => all.filter((c) => String(c[key]).startsWith(period));

  const prefix = month ? `${year}-${month}` : year;
  const periodLabel = month ? `tháng ${Number(month)}/${year}` : `năm ${year}`;
  const months = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, "0"));
  // any year since the programme started, plus next year for planned dates
  const thisYear = Number(today.slice(0, 4));
  const years = Array.from({ length: thisYear + 2 - FIRST_YEAR }, (_, i) => String(FIRST_YEAR + i));
  const registered = on("programDate", prefix);
  const withFarm = by(FARM_STAGES);

  // Per-person columns are for managers looking at the whole company.
  const people = manager && !staff ? staffNames() : [];
  const totalLabel = staff || (manager ? "Toàn công ty" : "Khách của bạn");
  const perPerson = (list: Customer[]) => [...people.map((p) => count(list, (c) => c.staff === p)), list.length];
  const personColumns = [...people, totalLabel];
  // one row per person plus the total
  const personRows = (values: (list: Customer[]) => (number | string)[], from: Customer[]): TableRow[] => [
    ...people.map((p) => ({ label: p, values: values(from.filter((c) => c.staff === p)) })),
    { label: totalLabel, values: values(from), strong: true },
  ];
  // one row per month of the selected year plus the year total
  const monthRows = (key: StrKey, values: (list: Customer[]) => (number | string)[]): TableRow[] => [
    ...months.map((m) => ({ label: `Tháng ${Number(m)}`, values: values(on(key, `${year}-${m}`)) })),
    { label: `Cả năm ${year}`, values: values(on(key, year)), strong: true },
  ];
  const yearRows = (key: StrKey, values: (list: Customer[]) => (number | string)[]): TableRow[] =>
    years.map((y) => ({ label: y, values: values(on(key, y)) }));
  const withShare = (list: Customer[]) => [...perPerson(list), percent(list.length, all.length)];

  const monthly = months.map((m) => on("programDate", `${year}-${m}`).length);
  const monthlyMax = Math.max(1, ...monthly);
  const partnerNames = [...PARTNERS, ""];
  const partnerLabel = (p: string) => p || "Chưa có đối tác";

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle={manager ? "Chọn nhân viên, năm và tháng để lọc số liệu." : "Số liệu tính trên các khách bạn được xem."}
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
        <Select value={year} onChange={(e) => setYear(e.target.value)} options={[...years].reverse()} className="w-24" aria-label="Năm" />
        <Select
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          options={months.map((m) => ({ value: m, label: `Tháng ${Number(m)}` }))}
          placeholder="Cả năm"
          className="w-32"
          aria-label="Tháng"
        />
      </PageHeader>

      <Tabs
        value={view}
        onChange={setView}
        options={[
          { value: "overview", label: "Tổng quan" },
          { value: "now", label: "Hiện tại" },
          { value: "period", label: "Trong kỳ" },
          { value: "monthly", label: "Theo tháng" },
          { value: "yearly", label: "Theo năm" },
        ]}
      />

      {view === "overview" && (
        <>
          <h2 className="mb-2 text-sm font-semibold text-slate-700">Tình hình hiện tại{staff && ` – ${staff}`}</h2>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <Kpi label="Tổng khách hàng" value={all.length} href="/khach-hang" />
            <Kpi label="Quá hạn hồ sơ" value={count(all, (c) => isProfileOverdue(c, today))} href="/khach-hang?loc=overdue" tone="danger" />
            <Kpi label="Đang chờ trang trại" value={by(["sstf"]).length} href="/khach-hang?loc=sstf" />
            <Kpi label="Đang chờ visa" value={by(["awaiting_visa"]).length} href="/khach-hang?loc=awaiting_visa" />
            <Kpi label="Đã có visa (tổng)" value={by(HAS_VISA).length} href="/khach-hang?loc=has_visa" />
          </div>

          <h2 className="mb-2 mt-8 text-sm font-semibold text-slate-700">
            Kết quả trong kỳ: {periodLabel}
            {staff && ` – ${staff}`}
          </h2>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <Kpi label="Đăng ký chương trình" value={registered.length} />
            <Kpi label="Sẵn sàng hồ sơ (dự kiến)" value={on("expectedReadyDate", prefix).length} />
            <Kpi label="Đăng ký tìm trang trại" value={on("farmSearchDate", prefix).length} />
            <Kpi label="Có trang trại" value={on("farmDate", prefix).length} />
            <Kpi label="Có visa" value={on("visaStartDate", prefix).length} />
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <Bars
              title="Khách theo giai đoạn"
              note="Hiện tại"
              rows={[...FLOW, ...CLOSED].map((s) => ({ label: STATUS[s].short, value: by([s]).length, color: STATUS[s].dot }))}
            />
            <Card className="p-5">
              <h2 className="text-sm font-semibold text-slate-900">Đăng ký chương trình theo tháng – {year}</h2>
              <div className="mt-4 flex h-44 items-end gap-1.5 sm:gap-3">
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
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-3">
            <Bars
              title={`Nguồn khách – ${periodLabel}`}
              note="Theo ngày đăng ký chương trình"
              rows={SOURCES.map((s) => ({ label: s, value: count(registered, (c) => c.source === s) }))}
            />
            <Bars
              title="Đối tác tuyển dụng"
              note="Khách từ giai đoạn có trang trại trở đi"
              rows={PARTNERS.map((p) => ({ label: p, value: count(withFarm, (c) => c.partner === p) }))
                .filter((r) => r.value > 0)
                .sort((a, b) => b.value - a.value)}
            />
            <Bars
              title="Loại trang trại trúng tuyển"
              note="Khách từ giai đoạn có trang trại trở đi"
              rows={FARM_TYPES.map((f) => ({ label: `${f.sector} – ${f.name}`, value: count(withFarm, (c) => c.farmType === f.name) }))}
            />
          </div>
        </>
      )}

      {view === "now" && (
        <div className="space-y-4">
          <p className="text-sm text-slate-500">Tính trên toàn bộ khách hàng ở thời điểm này, không phụ thuộc năm và tháng đang chọn.</p>
          <Table
            title="Số khách theo trạng thái và nhân viên"
            corner="Trạng thái"
            columns={[...personColumns, "Tỷ lệ"]}
            rows={[
              ...[...FLOW, ...CLOSED].map((s) => ({ label: STATUS[s].label, values: withShare(by([s])) })),
              { label: "Tổng khách hàng", values: withShare(all), strong: true },
              { label: "Quá hạn hồ sơ", values: withShare(all.filter((c) => isProfileOverdue(c, today))) },
            ]}
          />
          <Table
            title="Cơ cấu khách hàng: giới tính và lĩnh vực"
            corner="Nhóm"
            columns={[...personColumns, "Tỷ lệ"]}
            rows={[
              { label: "Nam", values: withShare(all.filter((c) => c.gender === "Nam")) },
              { label: "Nữ", values: withShare(all.filter((c) => c.gender === "Nữ")) },
              { label: "Chăn nuôi", values: withShare(all.filter((c) => c.sector === "Chăn nuôi")) },
              { label: "Trồng trọt", values: withShare(all.filter((c) => c.sector === "Trồng trọt")) },
            ]}
          />
          <Table
            title="Khách hàng theo trường học VB2 và nhân viên"
            corner="Trường học VB2"
            columns={[...personColumns, "Tỷ lệ"]}
            rows={[
              ...VB2_SCHOOLS.map((v) => ({ label: v, values: withShare(all.filter((c) => c.vb2School === v)) })),
              { label: "Chưa có trường", values: withShare(all.filter((c) => !c.vb2School)) },
              { label: "Tổng", values: withShare(all), strong: true },
            ]}
          />
          <Table
            title="Số khách theo đối tác tuyển dụng"
            note="Khách từ giai đoạn có trang trại trở đi"
            corner="Đối tác tuyển dụng"
            columns={STAGE_COLUMNS}
            rows={[
              ...partnerNames.map((p) => ({ label: partnerLabel(p), values: stages(withFarm.filter((c) => c.partner === p)) })),
              { label: "Tổng", values: stages(withFarm), strong: true },
            ]}
          />
          <Table
            title="Loại trang trại trúng tuyển"
            note="Khách từ giai đoạn có trang trại trở đi"
            corner="Loại trang trại"
            columns={[...STAGE_COLUMNS, "Tỷ lệ"]}
            rows={[
              ...FARM_TYPES.map((f) => {
                const list = withFarm.filter((c) => c.farmType === f.name);
                return { label: `${f.sector} – ${f.name}`, values: [...stages(list), percent(list.length, withFarm.length)] };
              }),
              {
                label: "Chưa nhập loại trại",
                values: [
                  ...stages(withFarm.filter((c) => !c.farmType)),
                  percent(
                    count(withFarm, (c) => !c.farmType),
                    withFarm.length,
                  ),
                ],
              },
              { label: "Tổng", values: [...stages(withFarm), percent(withFarm.length, withFarm.length)], strong: true },
            ]}
          />
          <Table
            title="Loại trang trại trúng tuyển theo đối tác tuyển dụng"
            note="Khách từ giai đoạn có trang trại trở đi"
            corner="Đối tác tuyển dụng"
            columns={FARM_COLUMNS}
            rows={[
              ...partnerNames.map((p) => ({ label: partnerLabel(p), values: farmTypes(withFarm.filter((c) => c.partner === p)) })),
              { label: "Tổng", values: farmTypes(withFarm), strong: true },
            ]}
          />
        </div>
      )}

      {view === "period" && (
        <div className="space-y-4">
          <p className="text-sm text-slate-500">
            Kỳ đang xem: <b className="text-slate-700">{periodLabel}</b>. Đổi năm và tháng ở góc trên.
          </p>
          <Table
            title={`Kết quả theo nhân viên – ${periodLabel}`}
            note="Đăng ký, Nam, Nữ, Chăn nuôi, Trồng trọt đếm khách đăng ký chương trình trong kỳ; các cột còn lại đếm theo ngày của từng mốc."
            corner="Nhân viên"
            columns={["Đăng ký", "Nam", "Nữ", "Chăn nuôi", "Trồng trọt", ...MILESTONES.slice(1).map((m) => m.label)]}
            rows={personRows((list) => {
              const signed = list.filter((c) => c.programDate.startsWith(prefix));
              const [male, female, livestock, crops] = genderSector(signed);
              return [
                signed.length,
                male,
                female,
                livestock,
                crops,
                ...MILESTONES.slice(1).map((m) => count(list, (c) => String(c[m.key]).startsWith(prefix))),
              ];
            }, all)}
          />
          <Table
            title={`Độ tuổi khi đăng ký tham gia chương trình – ${periodLabel}`}
            note={`Tuổi tròn tính tại ngày đăng ký. Độ tuổi được tham gia: ${MIN_AGE} đến dưới ${MAX_AGE}.`}
            corner="Nhân viên"
            columns={AGE_COLUMNS}
            rows={personRows(ages, registered)}
          />
          <Table
            title={`Nguồn khách hàng theo nhân viên – ${periodLabel}`}
            note="Khách đăng ký chương trình trong kỳ"
            corner="Nhân viên"
            columns={SOURCE_COLUMNS}
            rows={personRows(sources, registered)}
          />
        </div>
      )}

      {view === "monthly" && (
        <div className="space-y-4">
          <p className="text-sm text-slate-500">
            Từng tháng của năm <b className="text-slate-700">{year}</b>. Đổi năm ở góc trên.
          </p>
          <Table
            title={`Các mốc theo tháng – ${year}`}
            note="Mỗi cột đếm theo ngày tương ứng của khách: ngày đăng ký, ngày dự kiến sẵn sàng hồ sơ, ngày đăng ký tìm trại, ngày có trại, ngày visa bắt đầu, ngày xuất cảnh."
            corner="Tháng"
            columns={MILESTONES.map((m) => m.label)}
            rows={[
              ...months.map((m) => ({ label: `Tháng ${Number(m)}`, values: MILESTONES.map((x) => on(x.key, `${year}-${m}`).length) })),
              { label: `Cả năm ${year}`, values: MILESTONES.map((x) => on(x.key, year).length), strong: true },
            ]}
          />
          <Table
            title={`Theo tháng, từng nhân viên – ${year}`}
            note="Chọn mốc cần xem."
            corner="Tháng"
            columns={personColumns}
            rows={monthRows(metric, perPerson)}
          >
            <Pills
              value={metric}
              onChange={setMetric}
              options={MILESTONES.slice(0, 5).map((m) => ({ value: m.key, label: m.label, count: on(m.key, year).length }))}
            />
          </Table>
          <Table
            title={`Đăng ký theo giới tính và lĩnh vực – ${year}`}
            corner="Tháng"
            columns={GENDER_SECTOR_COLUMNS}
            rows={monthRows("programDate", genderSector)}
          />
          <Table
            title={`Đăng ký tham gia chương trình theo độ tuổi – ${year}`}
            note={`Tuổi tròn tính tại ngày đăng ký. Độ tuổi được tham gia: ${MIN_AGE} đến dưới ${MAX_AGE}.`}
            corner="Tháng"
            columns={AGE_COLUMNS}
            rows={monthRows("programDate", ages)}
          />
          <Table
            title={`Trúng tuyển theo loại trang trại – ${year}`}
            note="Tính theo ngày có trang trại"
            corner="Tháng"
            columns={FARM_COLUMNS}
            rows={monthRows("farmDate", farmTypes)}
          />
        </div>
      )}

      {view === "yearly" && (
        <div className="space-y-4">
          <p className="text-sm text-slate-500">So sánh các năm, tính theo ngày đăng ký tham gia chương trình (trừ bảng trường VB2).</p>
          <Table
            title="Đăng ký tham gia chương trình theo năm, từng nhân viên"
            corner="Năm"
            columns={personColumns}
            rows={yearRows("programDate", perPerson)}
          />
          <Table
            title="Đăng ký theo giới tính và lĩnh vực theo năm"
            corner="Năm"
            columns={GENDER_SECTOR_COLUMNS}
            rows={yearRows("programDate", genderSector)}
          />
          <Table title="Nguồn khách hàng theo năm" corner="Năm" columns={SOURCE_COLUMNS} rows={yearRows("programDate", sources)} />
          <Table
            title="Đăng ký tham gia chương trình theo độ tuổi theo năm"
            note={`Tuổi tròn tính tại ngày đăng ký. Độ tuổi được tham gia: ${MIN_AGE} đến dưới ${MAX_AGE}.`}
            corner="Năm"
            columns={AGE_COLUMNS}
            rows={yearRows("programDate", ages)}
          />
          <Table
            title="Khách hàng theo trường học VB2 theo năm"
            note="Tính theo ngày đăng ký học Văn bằng 2; khách chưa nhập ngày này chưa được tính."
            corner="Trường học VB2"
            columns={years}
            rows={[
              ...VB2_SCHOOLS.map((v) => ({ label: v, values: years.map((y) => count(on("vb2Date", y), (c) => c.vb2School === v)) })),
              { label: "Chưa có trường", values: years.map((y) => count(on("vb2Date", y), (c) => !c.vb2School)) },
              { label: "Tổng", values: years.map((y) => on("vb2Date", y).length), strong: true },
            ]}
          />
        </div>
      )}
    </>
  );
}
