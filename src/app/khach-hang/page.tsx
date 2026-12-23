"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import {
  Card,
  Empty,
  LEVEL_STYLE,
  LinkButton,
  Loading,
  PageHeader,
  Pills,
  SearchInput,
  Segmented,
  Select,
  StatusBadge,
  cx,
} from "@/components/ui";
import { CARE_SESSIONS, CLOSED, FLOW, SECTORS, STATUS } from "@/lib/catalog";
import { staffNames } from "@/lib/staff";
import { todayISO } from "@/lib/dates";
import {
  careDoneCount,
  careStopped,
  customerAlerts,
  isManager,
  isProfileOverdue,
  nextHint,
  sortAlerts,
  visibleCustomers,
} from "@/lib/logic";
import { useDb } from "@/lib/store";
import type { Customer, Status } from "@/lib/types";

// "overdue" and "has_visa" are shortcuts used by the dashboard cards.
type Filter = "all" | "overdue" | "has_visa" | Status;
const HAS_VISA: Status[] = ["visa", "interning", "finished"];
const LEVEL_RANK = { overdue: 0, today: 1, soon: 2, info: 3 };

function matches(c: Customer, filter: Filter, today: string): boolean {
  if (filter === "all") return true;
  if (filter === "overdue") return isProfileOverdue(c, today);
  if (filter === "has_visa") return HAS_VISA.includes(c.status);
  return c.status === filter;
}

function HintText({ c, today }: { c: Customer; today: string }) {
  const hint = nextHint(c, today);
  return <span className={cx("text-sm", hint.level === "none" ? "text-slate-500" : LEVEL_STYLE[hint.level].text)}>{hint.text}</span>;
}

function CustomerList() {
  const db = useDb();
  const router = useRouter();
  const params = useSearchParams();
  const [filter, setFilter] = useState<Filter>((params.get("loc") as Filter) || "all");
  const [query, setQuery] = useState("");
  const [staff, setStaff] = useState("");
  const [sector, setSector] = useState("");
  const [view, setView] = useState<"table" | "board">("table");

  if (!db) return <Loading />;

  const today = todayISO();
  const q = query.trim().toLowerCase();
  // everything except the status filter, so the pill counts stay meaningful
  const manager = isManager(db.currentStaff);
  const visible = visibleCustomers(db);
  const pool = visible.filter(
    (c) =>
      (!staff || c.staff === staff) &&
      (!sector || c.sector === sector) &&
      (!q || [c.name, c.code, c.zalo, c.email].some((v) => v.toLowerCase().includes(q))),
  );
  const urgency = (c: Customer) => {
    const top = sortAlerts(customerAlerts(c, today))[0];
    return top ? LEVEL_RANK[top.level] : 4;
  };
  const rows = pool
    .filter((c) => view === "board" || matches(c, filter, today))
    .sort((a, b) => urgency(a) - urgency(b) || a.name.localeCompare(b.name, "vi"));

  const count = (f: Filter) => pool.filter((c) => matches(c, f, today)).length;
  const pill = (value: Filter, label: string, danger?: boolean) => ({ value, label, count: count(value), danger });
  const pills = [
    pill("all", "Tất cả"),
    ...(count("overdue") || filter === "overdue" ? [pill("overdue", "Quá hạn hồ sơ", true)] : []),
    ...(filter === "has_visa" ? [pill("has_visa", "Đã có visa (tổng)")] : []),
    ...[...FLOW, ...CLOSED].map((s) => pill(s, STATUS[s].short)),
  ];
  const filtered = q !== "" || staff !== "" || sector !== "" || (view === "table" && filter !== "all");
  const reset = () => {
    setQuery("");
    setStaff("");
    setSector("");
    setFilter("all");
  };

  return (
    <>
      <PageHeader title="Khách hàng" subtitle={`${rows.length} / ${visible.length} khách${manager ? "" : " bạn được xem"}`}>
        <Segmented
          value={view}
          onChange={setView}
          options={[
            { value: "table", label: "Danh sách" },
            { value: "board", label: "Theo giai đoạn" },
          ]}
        />
        <LinkButton href="/khach-hang/moi" variant="primary">
          + Thêm khách hàng
        </LinkButton>
      </PageHeader>

      <div className="mb-3 flex flex-col gap-2 sm:flex-row">
        <SearchInput value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm theo tên, mã, số Zalo, email…" />
        <div className="flex gap-2">
          {manager && (
            <Select
              value={staff}
              onChange={(e) => setStaff(e.target.value)}
              options={staffNames()}
              placeholder="Tất cả nhân viên"
              className="min-w-0 flex-1 sm:w-44 sm:flex-none"
              aria-label="Nhân viên"
            />
          )}
          <Select
            value={sector}
            onChange={(e) => setSector(e.target.value)}
            options={SECTORS}
            placeholder="Tất cả lĩnh vực"
            className="min-w-0 flex-1 sm:w-40 sm:flex-none"
            aria-label="Lĩnh vực"
          />
        </div>
      </div>

      {view === "table" && <Pills value={filter} onChange={setFilter} options={pills} />}

      {rows.length === 0 ? (
        visible.length === 0 ? (
          <Empty title="Chưa có khách hàng nào">
            <LinkButton href="/khach-hang/moi" variant="primary" className="mt-3">
              + Thêm khách hàng đầu tiên
            </LinkButton>
          </Empty>
        ) : (
          <Empty title="Không có khách hàng phù hợp">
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
      ) : view === "table" ? (
        <>
          <Card className="hidden overflow-hidden md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Khách hàng</th>
                  <th className="px-4 py-2.5">Giai đoạn</th>
                  <th className="px-4 py-2.5">Việc tiếp theo</th>
                  <th className="px-4 py-2.5">Nhân viên</th>
                  <th className="px-4 py-2.5 text-right">Chăm sóc</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((c) => (
                  <tr key={c.id} onClick={() => router.push(`/khach-hang/${c.id}`)} className="cursor-pointer hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <Link
                        href={`/khach-hang/${c.id}`}
                        className="font-medium text-slate-900 hover:underline"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {c.name}
                      </Link>
                      <div className="text-xs text-slate-500">
                        {c.code} · {c.sector}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={c.status} short />
                    </td>
                    <td className="max-w-xs px-4 py-3">
                      <HintText c={c} today={today} />
                    </td>
                    <td className="px-4 py-3 text-slate-700">{c.staff}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                      {careStopped(c) && careDoneCount(c) < CARE_SESSIONS.length ? "—" : `${careDoneCount(c)}/${CARE_SESSIONS.length}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>

          <ul className="space-y-2 md:hidden">
            {rows.map((c) => (
              <li key={c.id}>
                <Link href={`/khach-hang/${c.id}`} className="block rounded-xl bg-surface p-3.5 ring-1 ring-slate-200 active:bg-slate-50">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate font-medium text-slate-900">{c.name}</div>
                      <div className="text-xs text-slate-500">
                        {c.code} · {c.sector} · NV {c.staff}
                      </div>
                    </div>
                    <StatusBadge status={c.status} short />
                  </div>
                  <div className="mt-2">
                    <HintText c={c} today={today} />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-3 sm:mx-0 sm:px-0">
          {[...FLOW.map((s) => [s]), CLOSED].map((group) => {
            const items = rows.filter((c) => group.includes(c.status));
            const closed = group.length > 1;
            return (
              <section key={group[0]} className="w-64 shrink-0 rounded-xl bg-slate-100 p-2">
                <h2 className="flex items-center gap-2 px-1.5 py-1 text-sm font-semibold text-slate-700">
                  <span className={cx("h-2 w-2 rounded-full", STATUS[group[0]].dot)} />
                  {closed ? "Huỷ / Rớt visa" : STATUS[group[0]].short}
                  <span className="ml-auto font-normal text-slate-500">{items.length}</span>
                </h2>
                <ul className="mt-1 space-y-2">
                  {items.map((c) => (
                    <li key={c.id}>
                      <Link
                        href={`/khach-hang/${c.id}`}
                        className="block rounded-lg bg-surface p-3 ring-1 ring-slate-200 hover:ring-slate-300"
                      >
                        <div className="text-sm font-medium text-slate-900">{c.name}</div>
                        <div className="text-xs text-slate-500">
                          {c.code} · NV {c.staff}
                        </div>
                        <div className="mt-1.5 leading-snug">
                          {closed ? <StatusBadge status={c.status} short /> : <HintText c={c} today={today} />}
                        </div>
                      </Link>
                    </li>
                  ))}
                  {!items.length && <li className="px-1.5 py-3 text-xs text-slate-400">Chưa có khách</li>}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}

export default function CustomersPage() {
  return (
    <Suspense fallback={<Loading />}>
      <CustomerList />
    </Suspense>
  );
}
