"use client";

import Link from "next/link";
import { useState } from "react";
import { IELTS_TEACHERS, TEACHERS } from "@/lib/catalog";
import { diffDays, fmt, todayISO } from "@/lib/dates";
import { examOverdue, ieltsExpected, taughtIn, teachersOf } from "@/lib/english";
import { staffNames } from "@/lib/staff";
import type { Student } from "@/lib/types";
import { Columns, Kpi, Table, percent } from "./stats";
import { Card, Select } from "./ui";

const MONTHS = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, "0"));
// A period inside the chosen year: "" = the whole year, "Q2" = a quarter, "05" = a month.
const PERIODS = [
  ...[1, 2, 3, 4].map((q) => ({ value: `Q${q}`, label: `Quý ${q}` })),
  ...MONTHS.map((m) => ({ value: m, label: `Tháng ${Number(m)}` })),
];
const monthsOf = (period: string) =>
  period === "" ? MONTHS : period.startsWith("Q") ? MONTHS.slice((Number(period[1]) - 1) * 3, Number(period[1]) * 3) : [period];
const NO_TEACHER = "Chưa ghi giáo viên";

export default function EnglishStats({ students }: { students: Student[] }) {
  const today = todayISO();
  const thisYear = Number(today.slice(0, 4));
  const [year, setYear] = useState(String(thisYear));
  const [period, setPeriod] = useState("");
  const [staff, setStaff] = useState("");
  const [teacher, setTeacher] = useState("");

  // from the first registration up to next year, for exams that are already booked
  const firstYear = Math.min(thisYear, ...students.map((s) => Number(s.englishDate.slice(0, 4))));
  const years = Array.from({ length: thisYear + 2 - firstYear }, (_, i) => String(thisYear + 1 - i));
  const months = monthsOf(period);
  const inPeriod = (date: string) => date.startsWith(year) && months.includes(date.slice(5, 7));
  const periodLabel = period === "" ? `năm ${year}` : `${PERIODS.find((p) => p.value === period)!.label.toLowerCase()}/${year}`;
  const teachers = [...new Set([...TEACHERS, ...students.flatMap(teachersOf)])];

  const list = students.filter((s) => (!staff || s.staff === staff) && (!teacher || teachersOf(s).includes(teacher)));
  const enrolled = (prefix: string) => list.filter((s) => s.englishDate.startsWith(prefix)).length;
  const examined = (prefix: string) => list.filter((s) => s.ieltsExamDate.startsWith(prefix)).length;

  // IELTS results, credited to the teacher of the IELTS class and dated by the exam
  const sat = list.filter((s) => inPeriod(s.ieltsExamDate));
  const resultRow = (label: string, exams: Student[], strong = false) => {
    const passed = exams.filter((s) => s.ieltsResult === "Đạt").length;
    const failed = exams.filter((s) => s.ieltsResult === "Rớt").length;
    return { label, values: [exams.length, passed, failed, exams.length - passed - failed, percent(passed, passed + failed)], strong };
  };
  const examTeachers = teacher ? [teacher] : [...new Set([...IELTS_TEACHERS, ...sat.map((s) => s.ieltsTeacher).filter(Boolean)])];
  const results = [
    ...examTeachers.map((t) =>
      resultRow(
        t,
        sat.filter((s) => s.ieltsTeacher === t),
      ),
    ),
    ...(!teacher && sat.some((s) => !s.ieltsTeacher)
      ? [
          resultRow(
            NO_TEACHER,
            sat.filter((s) => !s.ieltsTeacher),
          ),
        ]
      : []),
    resultRow("Tổng", teacher ? sat.filter((s) => s.ieltsTeacher === teacher) : sat, true),
  ];
  const late = list
    .filter((s) => examOverdue(s, today))
    .sort((a, b) => ieltsExpected(a).localeCompare(ieltsExpected(b)) || a.name.localeCompare(b.name, "vi"));

  return (
    <>
      <div className="mb-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        <Select value={year} onChange={(e) => setYear(e.target.value)} options={years} className="w-full sm:w-auto" aria-label="Năm" />
        <Select
          value={period}
          onChange={(e) => setPeriod(e.target.value)}
          options={PERIODS}
          placeholder="Cả năm"
          className="w-full sm:w-auto"
          aria-label="Quý hoặc tháng"
        />
        <Select
          value={staff}
          onChange={(e) => setStaff(e.target.value)}
          options={staffNames()}
          placeholder="Tất cả nhân viên"
          className="w-full sm:w-auto"
          aria-label="Nhân viên"
        />
        <Select
          value={teacher}
          onChange={(e) => setTeacher(e.target.value)}
          options={teachers}
          placeholder="Tất cả giáo viên"
          className="w-full sm:w-auto"
          aria-label="Giáo viên"
        />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label={`Đăng ký học – ${periodLabel}`} value={list.filter((s) => inPeriod(s.englishDate)).length} />
        <Kpi label={`Thi IELTS – ${periodLabel}`} value={sat.length} />
        <Kpi label="Chờ thi IELTS, quá hạn dự kiến" value={late.length} tone="danger" />
        <Kpi label="Tổng học viên" value={list.length} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Columns
          title={`Đăng ký học và thi IELTS theo tháng – ${year}`}
          note="Thi IELTS tính theo ngày thi"
          series={["Đăng ký học", "Thi IELTS"]}
          rows={MONTHS.map((m) => ({ label: `T${Number(m)}`, values: [enrolled(`${year}-${m}`), examined(`${year}-${m}`)] }))}
        />
        <Card className="p-5">
          <h2 className="text-sm font-semibold text-slate-900">Học viên chờ thi IELTS quá hạn dự kiến</h2>
          <p className="mt-0.5 text-xs text-slate-500">Đã qua 3 tháng từ ngày bắt đầu lớp IELTS mà chưa thi. Tính đến hôm nay.</p>
          {late.length === 0 ? (
            <p className="mt-4 text-sm text-slate-400">Không có học viên nào quá hạn.</p>
          ) : (
            <ul className="mt-2 divide-y divide-slate-100">
              {late.map((s) => (
                <li key={s.id}>
                  <Link
                    href={`/tieng-anh/${s.id}`}
                    className="-mx-2 flex items-center justify-between gap-3 rounded-lg px-2 py-2 hover:bg-slate-50"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-slate-900">{s.name}</div>
                      <div className="text-xs text-slate-500">
                        {[s.code, `NV ${s.staff}`, s.ieltsTeacher && `GV ${s.ieltsTeacher}`].filter(Boolean).join(" · ")}
                      </div>
                    </div>
                    <div className="shrink-0 text-right text-xs">
                      <div className="font-medium text-rose-700">Trễ {diffDays(today, ieltsExpected(s))} ngày</div>
                      <div className="text-slate-500">
                        {s.ieltsExamDate ? `Đã đăng ký thi ${fmt(s.ieltsExamDate)}` : `Dự kiến thi ${fmt(ieltsExpected(s))}`}
                      </div>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="mt-4 space-y-4">
        <Table
          title={`Kết quả thi IELTS theo giáo viên – ${periodLabel}`}
          note="Tính theo ngày thi và giáo viên lớp IELTS. Tỷ lệ đạt = Đạt / (Đạt + Rớt). Chọn quý hoặc tháng ở bộ lọc phía trên."
          corner="Giáo viên"
          columns={["Đã thi", "Đạt", "Rớt", "Chưa có kết quả", "Tỷ lệ đạt"]}
          rows={results}
        />
        <Table
          title={`Số học viên mỗi giáo viên dạy theo tháng – ${year}`}
          note="Đếm học viên có lớp với giáo viên trong tháng đó. Lớp chưa nhập ngày kết thúc được tính đến hôm nay."
          corner="Giáo viên"
          columns={MONTHS.map((m) => `T${Number(m)}`)}
          rows={(teacher ? [teacher] : teachers).map((t) => ({
            label: t,
            values: MONTHS.map((m) => taughtIn(list, t, `${year}-${m}`, today)),
          }))}
        />
        <Table
          title={`Đăng ký học và thi IELTS theo tháng – ${year}`}
          corner="Tháng"
          columns={["Đăng ký học tiếng Anh", "Thi IELTS"]}
          rows={[
            ...MONTHS.map((m) => ({ label: `Tháng ${Number(m)}`, values: [enrolled(`${year}-${m}`), examined(`${year}-${m}`)] })),
            { label: `Cả năm ${year}`, values: [enrolled(year), examined(year)], strong: true },
          ]}
        />
      </div>
    </>
  );
}
