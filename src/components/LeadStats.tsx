"use client";

import { useState } from "react";
import { GENDERS, LEAD_EDUCATION, LEAD_ENGLISH, LEAD_FIRST_YEAR, LEAD_SOURCES, PROGRAMS } from "@/lib/catalog";
import { todayISO } from "@/lib/dates";
import { staffNames } from "@/lib/staff";
import type { Lead } from "@/lib/types";
import { Columns, GroupedBars, Kpi, StackedBars, Table, percent, type TableRow } from "./stats";
import { Select } from "./ui";

const MISSING = "Chưa nhập";
const MONTHS = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, "0"));

const count = (list: Lead[], test: (l: Lead) => boolean) => list.filter(test).length;
const won = (list: Lead[]) => count(list, (l) => l.status === "won");
const [MALE, FEMALE] = GENDERS;
const male = (list: Lead[]) => count(list, (l) => l.gender === MALE);
const female = (list: Lead[]) => count(list, (l) => l.gender === FEMALE);
// Số KH, Đã chốt, Follow up, Drop, Tỷ lệ chốt
const outcome = (list: Lead[]) => [
  list.length,
  won(list),
  count(list, (l) => l.status === "follow_up"),
  count(list, (l) => l.status === "dropped"),
  percent(won(list), list.length),
];
const OUTCOME = ["Số KH", "Đã chốt", "Follow up", "Drop", "Tỷ lệ chốt"];

// The listed values, plus "" for leads where the field was left empty or holds something else.
const groups = (list: Lead[], options: string[], value: (l: Lead) => string) => {
  const rest = list.some((l) => !options.includes(value(l)));
  return (rest ? [...options, ""] : options).map((o) => ({
    label: o || MISSING,
    list: list.filter((l) => (o ? value(l) === o : !options.includes(value(l)))),
  }));
};

// "Dashboard hiệu quả tư vấn": every table and chart of the consulting sheet.
export default function LeadStats({ leads, manager }: { leads: Lead[]; manager: boolean }) {
  const today = todayISO();
  const thisYear = Number(today.slice(0, 4));
  const [staff, setStaff] = useState("");
  const [year, setYear] = useState(String(thisYear));
  const [month, setMonth] = useState("");

  const years = Array.from({ length: thisYear + 1 - LEAD_FIRST_YEAR }, (_, i) => String(thisYear - i));
  const prefix = month ? `${year}-${month}` : year;
  const periodLabel = month ? `tháng ${Number(month)}/${year}` : `năm ${year}`;
  const scope = `${periodLabel}${staff ? ` – ${staff}` : ""}`;

  const mine = leads.filter((l) => !staff || l.staff === staff);
  // follows all three filters
  const list = mine.filter((l) => l.date.startsWith(prefix));
  // the comparison between staff ignores the staff filter
  const period = leads.filter((l) => l.date.startsWith(prefix));
  const people = [...new Set([...staffNames(), ...period.map((l) => l.staff)])].filter(Boolean);
  const bySource = groups(list, LEAD_SOURCES, (l) => l.source);
  const byMonth = MONTHS.map((m) => ({ label: `T${Number(m)}`, list: mine.filter((l) => l.date.startsWith(`${year}-${m}`)) }));
  const inYear = mine.filter((l) => l.date.startsWith(year));
  const interests = Object.entries(PROGRAMS).flatMap(([program, fields]) =>
    fields.map((field) => ({ label: `${program} – ${field}`, list: list.filter((l) => l.program === program && l.field === field) })),
  );
  const noInterest = list.filter((l) => !(PROGRAMS[l.program] ?? []).includes(l.field));

  // one row per source, one column per value of `value`
  const crossTable = (options: string[], value: (l: Lead) => string) => {
    const columns = groups(list, options, value).map((g) => g.label);
    const cells = (from: Lead[]) => [...groups(list, options, value).map((g) => count(from, (l) => g.list.includes(l))), from.length];
    const rows: TableRow[] = [
      ...bySource.map((s) => ({ label: s.label, values: cells(s.list) })),
      { label: "Tổng", values: cells(list), strong: true },
    ];
    return { columns: [...columns, "Tổng"], rows };
  };
  const education = crossTable(LEAD_EDUCATION, (l) => l.education);
  const english = crossTable(LEAD_ENGLISH, (l) => l.englishLevel);

  return (
    <>
      <div className="mb-4 flex flex-wrap gap-2">
        {manager && (
          <Select
            value={staff}
            onChange={(e) => setStaff(e.target.value)}
            options={people}
            placeholder="Tất cả nhân viên"
            className="min-w-0 flex-1 sm:w-auto sm:flex-none"
            aria-label="Nhân viên"
          />
        )}
        <Select value={year} onChange={(e) => setYear(e.target.value)} options={years} className="w-auto" aria-label="Năm" />
        <Select
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          options={MONTHS.map((m) => ({ value: m, label: `Tháng ${Number(m)}` }))}
          placeholder="Cả năm"
          className="w-auto"
          aria-label="Tháng"
        />
      </div>

      <h2 className="mb-2 text-sm font-semibold text-slate-700">Tổng quan – {scope}</h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        <Kpi label="Tổng KH" value={list.length} />
        <Kpi label="Đã chốt" value={won(list)} />
        <Kpi label="Cần follow up" value={count(list, (l) => l.status === "follow_up")} />
        <Kpi label="Drop" value={count(list, (l) => l.status === "dropped")} />
        <Kpi label="Tỷ lệ chốt" value={percent(won(list), list.length)} />
        <Kpi label="Nam" value={male(list)} />
        <Kpi label="Nữ" value={female(list)} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        {manager && (
          <GroupedBars
            title="Số KH và số chốt theo nhân viên"
            note={`Trong ${periodLabel}`}
            series={["Số KH", "Đã chốt"]}
            rows={people.map((p) => {
              const own = period.filter((l) => l.staff === p);
              return { label: p, values: [own.length, won(own)] };
            })}
          />
        )}
        <GroupedBars
          title="Số KH và số chốt theo kênh"
          note={`Trong ${scope}`}
          series={["Số KH", "Đã chốt"]}
          rows={bySource.map((s) => ({ label: s.label, values: [s.list.length, won(s.list)] }))}
        />
        <Columns
          title={`Khách hàng Nam / Nữ theo tháng – ${year}`}
          note={staff || undefined}
          series={[MALE, FEMALE]}
          rows={byMonth.map((m) => ({ label: m.label, values: [male(m.list), female(m.list)] }))}
        />
        <StackedBars
          title="Trình độ học vấn theo kênh"
          note={`Trong ${scope}`}
          series={LEAD_EDUCATION}
          rows={bySource.map((s) => ({ label: s.label, values: LEAD_EDUCATION.map((e) => count(s.list, (l) => l.education === e)) }))}
        />
      </div>

      <div className="mt-4 space-y-4">
        {manager && (
          <Table
            title="1. Hiệu quả tư vấn theo nhân viên"
            note={`Trong ${periodLabel}. Bảng này so sánh các nhân viên nên không theo bộ lọc nhân viên.`}
            corner="Nhân viên"
            columns={[...OUTCOME, MALE, FEMALE]}
            rows={[
              ...people.map((p) => {
                const own = period.filter((l) => l.staff === p);
                return { label: p, values: [...outcome(own), male(own), female(own)] };
              }),
              { label: "Tổng", values: [...outcome(period), male(period), female(period)], strong: true },
            ]}
          />
        )}
        <Table
          title={`${manager ? "2. " : ""}Hiệu quả theo kênh`}
          note={`Trong ${scope}. Tỷ trọng là phần của kênh trong tổng số khách.`}
          corner="Kênh"
          columns={[...OUTCOME, "Tỷ trọng"]}
          rows={[
            ...bySource.map((s) => ({ label: s.label, values: [...outcome(s.list), percent(s.list.length, list.length)] })),
            { label: "Tổng", values: [...outcome(list), percent(list.length, list.length)], strong: true },
          ]}
        />
        <Table
          title={`${manager ? "3. " : ""}Số khách liên hệ và Nam / Nữ theo tháng – ${year}`}
          note={staff || undefined}
          corner="Tháng"
          columns={["Số KH", MALE, FEMALE, "Đã chốt", "Tỷ lệ chốt"]}
          rows={[
            ...byMonth.map((m, i) => ({
              label: `Tháng ${i + 1}`,
              values: [m.list.length, male(m.list), female(m.list), won(m.list), percent(won(m.list), m.list.length)],
            })),
            {
              label: `Cả năm ${year}`,
              values: [inYear.length, male(inYear), female(inYear), won(inYear), percent(won(inYear), inYear.length)],
              strong: true,
            },
          ]}
        />
        <div className="grid gap-4 lg:grid-cols-2">
          <Table
            title={`${manager ? "4. " : ""}Trình độ học vấn theo kênh`}
            note={`Trong ${scope}`}
            corner="Kênh"
            columns={education.columns}
            rows={education.rows}
          />
          <Table
            title={`${manager ? "5. " : ""}Trình độ tiếng Anh theo kênh`}
            note={`Trong ${scope}`}
            corner="Kênh"
            columns={english.columns}
            rows={english.rows}
          />
        </div>
        <Table
          title={`${manager ? "6. " : ""}Chương trình và lĩnh vực quan tâm`}
          note={`Trong ${scope}`}
          corner="Chương trình – lĩnh vực"
          columns={["Số KH", "Đã chốt", "Tỷ lệ chốt"]}
          rows={[
            ...[...interests, ...(noInterest.length ? [{ label: MISSING, list: noInterest }] : [])].map((g) => ({
              label: g.label,
              values: [g.list.length, won(g.list), percent(won(g.list), g.list.length)],
            })),
            { label: "Tổng", values: [list.length, won(list), percent(won(list), list.length)], strong: true },
          ]}
        />
      </div>
    </>
  );
}
