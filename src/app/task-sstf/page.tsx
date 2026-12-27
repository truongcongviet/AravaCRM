"use client";

import Link from "next/link";
import { useState } from "react";
import { Card, Empty, Loading, PageHeader, Pills, cx } from "@/components/ui";
import { SSTF_TASKS, TASK_STATUS } from "@/lib/catalog";
import { diffDays, fmt, todayISO } from "@/lib/dates";
import { canEdit, isManager, sstfDoneCount, visibleCustomers, wantedFarmTypes } from "@/lib/logic";
import { staffNames } from "@/lib/staff";
import { actions, useDb } from "@/lib/store";
import type { Customer, TaskStatus } from "@/lib/types";

type Filter = "open" | "mine" | "all";
const DEADLINE_DAYS = 7;
const STATUSES = Object.keys(TASK_STATUS) as TaskStatus[];

const TASK_STYLE: Record<TaskStatus, string> = {
  todo: "bg-surface text-slate-700 ring-slate-300",
  doing: "bg-amber-50 text-amber-800 ring-amber-300",
  done: "bg-emerald-50 text-emerald-800 ring-emerald-300",
};

// One task: the person allowed to work on it gets a dropdown, everyone else a label.
function TaskCell({ c, index, me, today }: { c: Customer; index: number; me: string; today: string }) {
  const task = c.sstf.tasks[index];
  const mine = canEdit(c, me) || task.assignee === me;
  const style = cx("w-full rounded-lg py-1.5 pl-2 pr-7 text-sm font-medium ring-1 ring-inset", TASK_STYLE[task.status]);
  return (
    <div>
      {mine ? (
        <select
          value={task.status}
          onChange={(e) => {
            const status = e.target.value as TaskStatus;
            actions.setTask(c.id, index, { status, doneDate: status === "done" ? today : "" });
          }}
          aria-label={`${SSTF_TASKS[index]} – ${c.name}`}
          className={cx(style, "select-arrow cursor-pointer")}
        >
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {TASK_STATUS[s]}
            </option>
          ))}
        </select>
      ) : (
        <div className={style}>{TASK_STATUS[task.status]}</div>
      )}
      <div className="mt-1 text-xs text-slate-500">
        {task.assignee || "Chưa giao"}
        {task.status === "done" && task.doneDate && ` · xong ${fmt(task.doneDate)}`}
      </div>
    </div>
  );
}

export default function SstfTasksPage() {
  const db = useDb();
  const [filter, setFilter] = useState<Filter>("open");

  if (!db) return <Loading />;

  const today = todayISO();
  const me = db.currentStaff;
  const manager = isManager(me);
  // tasks only matter while the customer is waiting for a farm
  const waiting = visibleCustomers(db).filter((c) => c.status === "sstf");
  const isMine = (c: Customer) => c.sstf.tasks.some((t) => t.assignee === me && t.status !== "done");
  const test: Record<Filter, (c: Customer) => boolean> = {
    open: (c) => sstfDoneCount(c) < 3,
    mine: isMine,
    all: () => true,
  };
  const rows = waiting.filter(test[filter]).sort((a, b) => a.farmSearchDate.localeCompare(b.farmSearchDate));

  const tasks = waiting.flatMap((c) => c.sstf.tasks);
  const people = staffNames().filter((name) => tasks.some((t) => t.assignee === name));
  const count = (name: string, status: TaskStatus) => tasks.filter((t) => t.assignee === name && t.status === status).length;

  return (
    <>
      <PageHeader
        title="Task SSTF"
        subtitle="Ba việc cần làm cho mỗi khách đang chờ trang trại, xong trong 7 ngày kể từ ngày đăng ký tìm trại. Đổi trạng thái ngay tại đây."
      />

      {manager && people.length > 0 && (
        <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {people.map((name) => (
            <Card key={name} className="p-4">
              <div className="text-sm font-medium text-slate-900">{name}</div>
              <div className="mt-2 flex gap-4 text-sm tabular-nums">
                {STATUSES.map((s) => (
                  <div key={s}>
                    <div className="text-xl font-semibold text-slate-900">{count(name, s)}</div>
                    <div className="text-xs text-slate-500">{TASK_STATUS[s]}</div>
                  </div>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Pills
        value={filter}
        onChange={setFilter}
        options={[
          { value: "open", label: "Chưa xong", count: waiting.filter(test.open).length },
          { value: "mine", label: "Việc của tôi", count: waiting.filter(test.mine).length },
          { value: "all", label: "Tất cả khách đang chờ trại", count: waiting.length },
        ]}
      />

      {rows.length === 0 ? (
        <Empty title={waiting.length === 0 ? "Chưa có khách nào đang chờ trang trại" : "Không còn việc nào trong nhóm này"}>
          {waiting.length === 0 && "Khách sẽ hiện ở đây khi được chuyển sang giai đoạn «Chờ trang trại»."}
        </Empty>
      ) : (
        <div className="space-y-3">
          {rows.map((c) => {
            const days = c.farmSearchDate ? diffDays(today, c.farmSearchDate) : 0;
            const done = sstfDoneCount(c);
            const late = done < 3 && days > DEADLINE_DAYS;
            return (
              <Card key={c.id} className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                  <div className="min-w-0">
                    <Link href={`/khach-hang/${c.id}?tab=sstf`} className="font-semibold text-slate-900 hover:underline">
                      {c.name}
                    </Link>
                    <div className="text-xs text-slate-500">
                      {c.code} · {c.sector} · NV phụ trách: {c.staff}
                    </div>
                  </div>
                  <div className="text-right text-sm">
                    <div className={cx("font-medium", done === 3 ? "text-emerald-700" : late ? "text-rose-600" : "text-slate-700")}>
                      {done}/3 việc xong{late && ` · quá hạn ${days - DEADLINE_DAYS} ngày`}
                    </div>
                    <div className="text-xs text-slate-500">
                      Đăng ký tìm trại {fmt(c.farmSearchDate)} · đã chờ {days} ngày
                    </div>
                  </div>
                </div>

                <div className="mt-3 grid gap-3 sm:grid-cols-3">
                  {SSTF_TASKS.map((label, i) => (
                    <div key={label}>
                      <div className="mb-1 text-xs font-medium text-slate-600">
                        {i + 1}. {label}
                      </div>
                      <TaskCell c={c} index={i} me={me} today={today} />
                    </div>
                  ))}
                </div>

                {(wantedFarmTypes(c).length > 0 || c.sstf.wantedDetail || c.sstf.searchNote) && (
                  <dl className="mt-3 space-y-1 border-t border-slate-100 pt-3 text-sm">
                    {wantedFarmTypes(c).length > 0 && (
                      <div>
                        <dt className="inline text-slate-500">Loại trại mong muốn: </dt>
                        <dd className="inline text-slate-900">{wantedFarmTypes(c).join(", ")}</dd>
                      </div>
                    )}
                    {c.sstf.wantedDetail && (
                      <div>
                        <dt className="inline text-slate-500">Mong muốn: </dt>
                        <dd className="inline whitespace-pre-wrap text-slate-900">{c.sstf.wantedDetail}</dd>
                      </div>
                    )}
                    {c.sstf.searchNote && (
                      <div>
                        <dt className="inline text-slate-500">Cập nhật tìm farm: </dt>
                        <dd className="inline whitespace-pre-wrap text-slate-900">{c.sstf.searchNote}</dd>
                      </div>
                    )}
                  </dl>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
