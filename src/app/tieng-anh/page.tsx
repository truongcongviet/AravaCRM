"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import EnglishStats from "@/components/EnglishStats";
import EnrollDialog from "@/components/EnrollDialog";
import { Badge, Button, Card, Empty, LEVEL_STYLE, Loading, PageHeader, Pills, SearchInput, Select, Tabs, cx } from "@/components/ui";
import { STAGES, TEACHERS, type Stage } from "@/lib/catalog";
import { todayISO } from "@/lib/dates";
import { nextStep, stageMeta, stageOf, teacherOf, teachersOf } from "@/lib/english";
import { staffNames } from "@/lib/staff";
import { useDb } from "@/lib/store";
import type { Student } from "@/lib/types";

type Filter = "all" | Stage;
const LEVEL_RANK = { overdue: 0, today: 1, soon: 2, info: 3, none: 4 };

function NextStep({ s, today }: { s: Student; today: string }) {
  const next = nextStep(s, today);
  return <span className={cx("text-sm", next.level === "none" ? "text-slate-500" : LEVEL_STYLE[next.level].text)}>{next.text}</span>;
}

export default function EnglishPage() {
  const db = useDb();
  const router = useRouter();
  const [tab, setTab] = useState<"list" | "stats">("list");
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [staff, setStaff] = useState("");
  const [teacher, setTeacher] = useState("");
  const [enrolling, setEnrolling] = useState(false);

  if (!db) return <Loading />;

  const today = todayISO();
  const q = query.trim().toLowerCase();
  const teachers = [...new Set([...TEACHERS, ...db.students.flatMap(teachersOf)])];
  // everything except the stage filter, so the pill counts stay meaningful
  const pool = db.students.filter(
    (s) =>
      (!staff || s.staff === staff) &&
      (!teacher || teachersOf(s).includes(teacher)) &&
      (!q || [s.name, s.code].some((v) => v.toLowerCase().includes(q))),
  );
  const rows = pool
    .filter((s) => filter === "all" || stageOf(s, today) === filter)
    .sort((a, b) => LEVEL_RANK[nextStep(a, today).level] - LEVEL_RANK[nextStep(b, today).level] || a.name.localeCompare(b.name, "vi"));
  const filtered = q !== "" || staff !== "" || teacher !== "" || filter !== "all";
  const reset = () => {
    setQuery("");
    setStaff("");
    setTeacher("");
    setFilter("all");
  };

  return (
    <>
      <PageHeader title="Lớp tiếng Anh" subtitle="Ai cũng xem được. Học viên là khách hàng đã đăng ký học tiếng Anh.">
        <Button variant="primary" onClick={() => setEnrolling(true)} className="w-full sm:w-auto">
          + Thêm học viên
        </Button>
      </PageHeader>

      <Tabs
        value={tab}
        onChange={setTab}
        options={[
          { value: "list", label: "Học viên", badge: db.students.length },
          { value: "stats", label: "Thống kê" },
        ]}
      />

      {tab === "stats" ? (
        <EnglishStats students={db.students} />
      ) : (
        <>
          <div className="mb-3 flex flex-col gap-2 sm:flex-row">
            <SearchInput value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm theo tên, mã khách hàng…" />
            <div className="flex gap-2">
              <Select
                value={staff}
                onChange={(e) => setStaff(e.target.value)}
                options={staffNames()}
                placeholder="Tất cả nhân viên"
                className="min-w-0 flex-1 sm:w-44 sm:flex-none"
                aria-label="Nhân viên"
              />
              <Select
                value={teacher}
                onChange={(e) => setTeacher(e.target.value)}
                options={teachers}
                placeholder="Tất cả giáo viên"
                className="min-w-0 flex-1 sm:w-44 sm:flex-none"
                aria-label="Giáo viên"
              />
            </div>
          </div>

          <Pills
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all", label: "Tất cả", count: pool.length },
              ...STAGES.map((st) => ({
                value: st.value,
                label: st.short,
                count: pool.filter((s) => stageOf(s, today) === st.value).length,
              })),
            ]}
          />

          {rows.length === 0 ? (
            db.students.length === 0 ? (
              <Empty title="Chưa có học viên nào">
                Thêm học viên từ danh sách khách hàng để theo dõi các lớp tiếng Anh.
                <div>
                  <Button variant="primary" onClick={() => setEnrolling(true)} className="mt-3">
                    + Thêm học viên đầu tiên
                  </Button>
                </div>
              </Empty>
            ) : (
              <Empty title="Không có học viên phù hợp">
                Thử bỏ bớt bộ lọc hoặc đổi từ khoá tìm kiếm.
                {filtered && (
                  <div>
                    <button type="button" onClick={reset} className="mt-2 font-medium text-brand-700 hover:underline">
                      Xoá bộ lọc
                    </button>
                  </div>
                )}
              </Empty>
            )
          ) : (
            <>
              <Card className="hidden overflow-hidden md:block">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5">Học viên</th>
                      <th className="px-4 py-2.5">Giai đoạn</th>
                      <th className="px-4 py-2.5">Việc tiếp theo</th>
                      <th className="px-4 py-2.5">Nhân viên</th>
                      <th className="px-4 py-2.5">Giáo viên phụ trách</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rows.map((s) => {
                      const stage = stageOf(s, today);
                      return (
                        <tr key={s.id} onClick={() => router.push(`/tieng-anh/${s.id}`)} className="cursor-pointer hover:bg-slate-50">
                          <td className="px-4 py-3">
                            <Link
                              href={`/tieng-anh/${s.id}`}
                              className="font-medium text-slate-900 hover:underline"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {s.name}
                            </Link>
                            <div className="text-xs text-slate-500">
                              {s.code} · {s.sector}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <Badge tone={stageMeta(stage).badge}>{stageMeta(stage).label}</Badge>
                          </td>
                          <td className="max-w-xs px-4 py-3">
                            <NextStep s={s} today={today} />
                          </td>
                          <td className="px-4 py-3 text-slate-700">{s.staff}</td>
                          <td className="px-4 py-3 text-slate-700">{teacherOf(s, stage) || <span className="text-slate-300">—</span>}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </Card>

              <ul className="space-y-2 md:hidden">
                {rows.map((s) => {
                  const stage = stageOf(s, today);
                  const teacherName = teacherOf(s, stage);
                  return (
                    <li key={s.id}>
                      <Link
                        href={`/tieng-anh/${s.id}`}
                        className="block rounded-xl bg-surface p-3.5 ring-1 ring-slate-200 active:bg-slate-50"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="truncate font-medium text-slate-900">{s.name}</div>
                            <div className="text-xs text-slate-500">
                              {[s.code, s.sector, `NV ${s.staff}`, teacherName && `GV ${teacherName}`].filter(Boolean).join(" · ")}
                            </div>
                          </div>
                          <Badge tone={stageMeta(stage).badge}>{stageMeta(stage).short}</Badge>
                        </div>
                        <div className="mt-2">
                          <NextStep s={s} today={today} />
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </>
      )}

      {enrolling && <EnrollDialog onClose={() => setEnrolling(false)} />}
    </>
  );
}
