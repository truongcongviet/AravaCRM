"use client";

import { useState } from "react";
import LeadDialog from "@/components/LeadDialog";
import LeadStats from "@/components/LeadStats";
import { Badge, Button, Card, Empty, Loading, PageHeader, Pills, SearchInput, Select, Tabs } from "@/components/ui";
import { LEAD_SOURCES, LEAD_STATUS, LEAD_STATUSES } from "@/lib/catalog";
import { fmt } from "@/lib/dates";
import { isManager, staffNames } from "@/lib/staff";
import { useDb } from "@/lib/store";
import type { Lead, LeadStatus } from "@/lib/types";

type Filter = "all" | LeadStatus;

const profile = (l: Lead) => [l.phone, l.gender, l.education, l.englishLevel && `Tiếng Anh: ${l.englishLevel}`].filter(Boolean).join(" · ");
const interest = (l: Lead) => [l.program, l.field].filter(Boolean).join(" – ");

function LeadBadge({ status }: { status: LeadStatus }) {
  const meta = LEAD_STATUS[status];
  return (
    <Badge tone={meta.badge} dot={meta.dot}>
      {meta.label}
    </Badge>
  );
}

export default function ConsultingPage() {
  const db = useDb();
  const [tab, setTab] = useState<"list" | "stats">("list");
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [staff, setStaff] = useState("");
  const [source, setSource] = useState("");
  // the lead being edited, or "new"
  const [editing, setEditing] = useState<Lead | "new" | null>(null);

  if (!db) return <Loading />;

  const manager = isManager(db.currentStaff);
  const q = query.trim().toLowerCase();
  // a number is found however it was spaced when typed in
  const qPhone = /^[\d\s.+-]+$/.test(q) ? q.replace(/\D/g, "") : "";
  // everything except the status filter, so the pill counts stay meaningful
  const pool = db.leads.filter(
    (l) =>
      (!staff || l.staff === staff) &&
      (!source || l.source === source) &&
      (!q ||
        [l.name, l.note, l.followUp].some((v) => v.toLowerCase().includes(q)) ||
        (qPhone !== "" && l.phone.replace(/\D/g, "").includes(qPhone))),
  );
  const rows = pool.filter((l) => filter === "all" || l.status === filter).sort((a, b) => b.date.localeCompare(a.date));
  const filtered = q !== "" || staff !== "" || source !== "" || filter !== "all";
  const reset = () => {
    setQuery("");
    setStaff("");
    setSource("");
    setFilter("all");
  };

  return (
    <>
      <PageHeader
        title="Tư vấn"
        subtitle={
          manager ? "Khách đã được tư vấn, trước khi đăng ký chương trình." : "Khách bạn đã tư vấn, trước khi đăng ký chương trình."
        }
      >
        <Button variant="primary" onClick={() => setEditing("new")} className="w-full sm:w-auto">
          + Thêm khách tư vấn
        </Button>
      </PageHeader>

      <Tabs
        value={tab}
        onChange={setTab}
        options={[
          { value: "list", label: "Danh sách", badge: db.leads.length },
          { value: "stats", label: "Thống kê" },
        ]}
      />

      {tab === "stats" ? (
        <LeadStats leads={db.leads} manager={manager} />
      ) : (
        <>
          <div className="mb-3 flex flex-col gap-2 sm:flex-row">
            <SearchInput value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm theo tên, số điện thoại, ghi chú…" />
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
                value={source}
                onChange={(e) => setSource(e.target.value)}
                options={LEAD_SOURCES}
                placeholder="Tất cả nguồn"
                className="min-w-0 flex-1 sm:w-40 sm:flex-none"
                aria-label="Nguồn khách hàng"
              />
            </div>
          </div>

          <Pills
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all", label: "Tất cả", count: pool.length },
              ...LEAD_STATUSES.map((s) => ({ value: s, label: LEAD_STATUS[s].label, count: pool.filter((l) => l.status === s).length })),
            ]}
          />

          {rows.length === 0 ? (
            db.leads.length === 0 ? (
              <Empty title="Chưa có khách tư vấn nào">
                Mỗi lần tư vấn xong, thêm khách vào đây để theo dõi và gọi lại.
                <div>
                  <Button variant="primary" onClick={() => setEditing("new")} className="mt-3">
                    + Thêm khách tư vấn đầu tiên
                  </Button>
                </div>
              </Empty>
            ) : (
              <Empty title="Không có khách tư vấn phù hợp">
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
                      <th className="px-4 py-2.5">Ngày tư vấn</th>
                      <th className="px-4 py-2.5">Khách hàng</th>
                      <th className="px-4 py-2.5">Nguồn</th>
                      <th className="px-4 py-2.5">Quan tâm</th>
                      <th className="px-4 py-2.5">Tình trạng</th>
                      <th className="px-4 py-2.5">Follow up</th>
                      {manager && <th className="px-4 py-2.5">Nhân viên</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rows.map((l) => (
                      <tr key={l.id} onClick={() => setEditing(l)} className="cursor-pointer align-top hover:bg-slate-50">
                        <td className="px-4 py-3 tabular-nums whitespace-nowrap text-slate-700">{fmt(l.date)}</td>
                        <td className="px-4 py-3">
                          <button type="button" className="text-left font-medium text-slate-900 hover:underline">
                            {l.name}
                          </button>
                          <div className="text-xs text-slate-500">{profile(l)}</div>
                        </td>
                        <td className="px-4 py-3 text-slate-700">{l.source || "—"}</td>
                        <td className="px-4 py-3 text-slate-700">{interest(l) || "—"}</td>
                        <td className="px-4 py-3">
                          <LeadBadge status={l.status} />
                        </td>
                        <td className="max-w-xs px-4 py-3 text-slate-600">
                          <div className="line-clamp-2 whitespace-pre-line" title={l.followUp}>
                            {l.followUp || l.note || "—"}
                          </div>
                        </td>
                        {manager && <td className="px-4 py-3 text-slate-700">{l.staff}</td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>

              <ul className="space-y-2 md:hidden">
                {rows.map((l) => (
                  <li key={l.id}>
                    <button
                      type="button"
                      onClick={() => setEditing(l)}
                      className="block w-full rounded-xl bg-surface p-3.5 text-left ring-1 ring-slate-200 active:bg-slate-50"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate font-medium text-slate-900">{l.name}</div>
                          <div className="text-xs text-slate-500">
                            {[fmt(l.date), l.phone, l.source, manager && `NV ${l.staff}`].filter(Boolean).join(" · ")}
                          </div>
                        </div>
                        <LeadBadge status={l.status} />
                      </div>
                      {interest(l) && <div className="mt-2 text-sm text-slate-700">{interest(l)}</div>}
                      {(l.followUp || l.note) && (
                        <div className="mt-1 line-clamp-2 whitespace-pre-line text-sm text-slate-500">{l.followUp || l.note}</div>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}

      {editing && <LeadDialog lead={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
    </>
  );
}
