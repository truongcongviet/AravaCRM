"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import AlertRow from "@/components/AlertRow";
import CareDialog from "@/components/CareDialog";
import PaymentTab from "@/components/PaymentTab";
import StatusDialog from "@/components/StatusDialog";
import { Button, Card, Confirm, Empty, INPUT, LinkButton, Loading, NoAccess, Segmented, Select, StatusBadge, Tabs, cx, toast } from "@/components/ui";
import { FARM_TYPES, FIELD_LABEL, FLOW, SSTF_TASKS, STATUS, TASK_STATUS } from "@/lib/catalog";
import { staffNames } from "@/lib/staff";
import { diffDays, fmt, todayISO } from "@/lib/dates";
import {
  ageAtRegistration,
  ageOutOfRange,
  canDelete,
  canEdit,
  canView,
  careDoneCount,
  careSchedule,
  careStopped,
  customerAlerts,
  hasFee,
  isClosed,
  isManager,
  nextStatus,
  previousStatus,
  reopenStatus,
  sortAlerts,
  sstfDoneCount,
  stepOf,
  visaEnd,
} from "@/lib/logic";
import { actions, useDb } from "@/lib/store";
import type { Customer, Status, StrKey, TaskStatus } from "@/lib/types";

type Tab = "info" | "care" | "sstf" | "payment" | "history";

function Stepper({ c }: { c: Customer }) {
  const step = stepOf(c);
  const closed = isClosed(c);
  const end = visaEnd(c);
  const dates = [c.programDate, c.farmSearchDate, c.farmDate, c.visaStartDate, c.departureDate, end];
  // on a phone only a few steps fit: start with the current one in view
  const currentRef = useRef<HTMLLIElement>(null);
  useEffect(() => {
    currentRef.current?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [step]);
  return (
    <ol className="flex overflow-x-auto" aria-label={`Giai đoạn ${step + 1} trên ${FLOW.length}`}>
      {FLOW.map((s, i) => {
        const done = i < step || (i === step && c.status === "finished");
        const current = i === step && !done;
        return (
          <li key={s} ref={i === step ? currentRef : undefined} aria-current={current ? "step" : undefined} className="relative min-w-28 flex-1 px-1 text-center">
            {i > 0 && (
              <span
                className={cx("absolute right-1/2 top-3 h-0.5 w-full -translate-y-1/2", i <= step ? "bg-emerald-500" : "bg-slate-200")}
                aria-hidden
              />
            )}
            <span
              className={cx(
                "relative z-10 mx-auto flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold",
                done && "bg-emerald-500 text-white",
                current && (closed ? "bg-rose-500 text-white" : "bg-white text-emerald-700 ring-2 ring-emerald-500"),
                !done && !current && "bg-white text-slate-400 ring-1 ring-slate-300",
              )}
            >
              {done ? "✓" : i + 1}
            </span>
            <div className={cx("mt-1.5 text-xs", current ? "font-semibold text-slate-900" : done ? "font-medium text-slate-700" : "font-medium text-slate-400")}>
              {STATUS[s].short}
            </div>
            <div className="text-xs text-slate-500">
              {i === 5 && end && c.status !== "finished" ? `dự kiến ${fmt(end)}` : i <= step || dates[i] ? fmt(dates[i]) : ""}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function Rows({ c, keys, extra }: { c: Customer; keys: StrKey[]; extra?: Partial<Record<StrKey, React.ReactNode>> }) {
  return (
    <dl className="divide-y divide-slate-100">
      {keys.map((k) => (
        <div key={k} className="flex justify-between gap-4 py-2 text-sm sm:grid sm:grid-cols-[13rem_minmax(0,1fr)]">
          <dt className="shrink-0 text-slate-500">{FIELD_LABEL[k]}</dt>
          <dd className="break-words text-right font-medium text-slate-900 sm:text-left">
            {String(c[k]) ? k.endsWith("Date") || k === "dob" ? fmt(c[k]) : c[k] : <span className="text-slate-300">—</span>}
            {extra?.[k]}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function InfoTab({ c }: { c: Customer }) {
  const step = stepOf(c);
  const age = ageAtRegistration(c);
  const program: StrKey[] = ["sector", "staff", "source", "programDate", "expectedReadyDate"];
  // only the milestones the customer has reached, so the page stays short
  if (step >= 1) program.push("farmSearchDate");
  if (step >= 2) program.push("partner", "farmType", "farmDate", "contractDate", "contractNo");
  if (step >= 3) program.push("visaStartDate");
  if (step >= 4) program.push("departureDate");

  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <Card className="p-5">
        <h3 className="mb-1 text-sm font-semibold text-slate-900">Chương trình</h3>
        <Rows
          c={c}
          keys={program}
          extra={{
            visaStartDate: c.visaStartDate ? <div className="text-xs text-slate-500">kết thúc {fmt(visaEnd(c))}</div> : null,
          }}
        />
      </Card>
      <div className="space-y-4">
        <Card className="p-5">
          <h3 className="mb-1 text-sm font-semibold text-slate-900">Thông tin cá nhân</h3>
          <Rows
            c={c}
            keys={["gender", "dob", "zalo", "email", "cccd", "address"]}
            extra={{
              dob:
                age === null ? null : (
                  <div className={cx("text-xs", ageOutOfRange(c) ? "text-rose-600" : "text-slate-500")}>
                    {age} tuổi khi đăng ký{ageOutOfRange(c) && " – ngoài độ tuổi"}
                  </div>
                ),
            }}
          />
        </Card>
        <Card className="p-5">
          <h3 className="mb-1 text-sm font-semibold text-slate-900">Học vấn</h3>
          <Rows c={c} keys={["education", "major", "englishLevel", "englishDate", "vb2School", "vb2Date"]} />
        </Card>
        {c.note && (
          <Card className="p-5">
            <h3 className="mb-1 text-sm font-semibold text-slate-900">Ghi chú</h3>
            <p className="whitespace-pre-wrap text-sm text-slate-700">{c.note}</p>
          </Card>
        )}
      </div>
    </div>
  );
}

function CareTab({ c, today, editable, onLog }: { c: Customer; today: string; editable: boolean; onLog: (session?: number) => void }) {
  const [removing, setRemoving] = useState<string | null>(null);
  const stopped = careStopped(c);
  const logs = [...c.careLogs].sort((a, b) => b.date.localeCompare(a.date));
  const waitingFor: Record<number, string> = { 4: "Chờ ngày ký hợp đồng", 5: "Chờ ngày xuất cảnh" };

  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <Card className="p-5">
        <h3 className="text-sm font-semibold text-slate-900">Lịch 5 lần chăm sóc</h3>
        <p className="mt-0.5 text-xs text-slate-500">
          {stopped ? "Đã ngừng nhắc chăm sóc cho khách này." : "Ngày hẹn tự tính theo các mốc của khách."}
        </p>
        <ul className="mt-3 divide-y divide-slate-100">
          {careSchedule(c).map((s) => {
            const late = s.due && !s.log ? diffDays(today, s.due) : 0;
            return (
              <li key={s.n} className="flex items-center gap-3 py-2.5">
                <span
                  className={cx(
                    "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                    s.log ? "bg-emerald-500 text-white" : "bg-slate-100 text-slate-500",
                  )}
                >
                  {s.log ? "✓" : s.n}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm text-slate-900">{s.label}</div>
                  <div className="text-xs">
                    {s.log ? (
                      <span className="text-emerald-700">Hoàn thành {fmt(s.log.date)}</span>
                    ) : !s.due ? (
                      <span className="text-slate-400">{waitingFor[s.n] ?? "Chờ ngày đăng ký chương trình"}</span>
                    ) : stopped ? (
                      <span className="text-slate-400">Hẹn {fmt(s.due)}</span>
                    ) : late > 0 ? (
                      <span className="text-rose-700">
                        Quá hạn {late} ngày (hẹn {fmt(s.due)})
                      </span>
                    ) : late === 0 ? (
                      <span className="text-amber-700">Đến hạn hôm nay</span>
                    ) : (
                      <span className="text-slate-500">Hẹn {fmt(s.due)}</span>
                    )}
                  </div>
                </div>
                {!s.log && !stopped && editable && <Button onClick={() => onLog(s.n)}>Ghi nhận</Button>}
              </li>
            );
          })}
        </ul>
      </Card>

      <Card className="p-5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900">Nhật ký trao đổi</h3>
          {editable && <Button onClick={() => onLog()}>+ Thêm</Button>}
        </div>
        {logs.length === 0 ? (
          <p className="mt-3 text-sm text-slate-400">Chưa có lần trao đổi nào.</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {logs.map((l) => (
              <li key={l.id} className="rounded-lg bg-slate-50 p-3">
                <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                  <span className="font-medium text-slate-700">{fmt(l.date)}</span>
                  <span>{l.method}</span>
                  <span>· {l.staff}</span>
                  {l.session && <span className="rounded bg-emerald-100 px-1.5 text-emerald-800">Lần {l.session}</span>}
                  {editable && (
                    <button
                      type="button"
                      onClick={() => setRemoving(l.id)}
                      className="ml-auto text-slate-400 hover:text-rose-600"
                    >
                      Xoá
                    </button>
                  )}
                </div>
                <p className="mt-1 whitespace-pre-wrap text-sm text-slate-800">{l.content}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>
      {removing && (
        <Confirm
          title="Xoá lần trao đổi này?"
          confirmLabel="Xoá"
          onConfirm={() => {
            actions.removeCareLog(c.id, removing);
            toast("Đã xoá lần trao đổi");
          }}
          onClose={() => setRemoving(null)}
        >
          Nội dung đã ghi sẽ mất và không khôi phục được. Nếu đây là một lần chăm sóc theo lịch, lần đó sẽ trở lại trạng thái chưa làm.
        </Confirm>
      )}
    </div>
  );
}

function SstfTab({ c, today, editable, me }: { c: Customer; today: string; editable: boolean; me: string }) {
  const farmTypes = FARM_TYPES.filter((f) => f.sector === c.sector).map((f) => f.name);
  const statusOptions = (Object.keys(TASK_STATUS) as TaskStatus[]).map((v) => ({ value: v, label: TASK_STATUS[v] }));

  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <Card className="p-5">
        <h3 className="text-sm font-semibold text-slate-900">3 việc cần làm khi khách chờ trang trại</h3>
        <p className="mt-0.5 text-xs text-slate-500">
          {c.status === "sstf"
            ? "Cần xong trong 7 ngày kể từ ngày đăng ký tìm trang trại. Thay đổi được lưu tự động."
            : "Khách không ở giai đoạn chờ trang trại nên các việc này không bị nhắc."}
        </p>
        <ul className="mt-3 divide-y divide-slate-100">
          {c.sstf.tasks.map((t, i) => {
            const mine = editable || t.assignee === me;
            return (
              <li key={i} className="space-y-2 py-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="text-sm font-medium text-slate-900">
                    {i + 1}. {SSTF_TASKS[i]}
                  </div>
                  {t.status === "done" && t.doneDate && <span className="text-xs text-emerald-700">Xong {fmt(t.doneDate)}</span>}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Segmented
                    value={t.status}
                    onChange={(status) => actions.setTask(c.id, i, { status, doneDate: status === "done" ? today : "" })}
                    options={statusOptions}
                    disabled={!mine}
                  />
                  <Select
                    value={t.assignee}
                    onChange={(e) => actions.setTask(c.id, i, { assignee: e.target.value })}
                    options={staffNames()}
                    className="w-28"
                    aria-label="Nhân viên được giao"
                    disabled={!editable}
                  />
                </div>
                {i === 2 && (
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      key={c.sstf.classShift}
                      defaultValue={c.sstf.classShift}
                      onBlur={(e) => e.target.value !== c.sstf.classShift && actions.patchSstf(c.id, { classShift: e.target.value })}
                      placeholder="Lớp / ca học"
                      aria-label="Lớp / ca học"
                      disabled={!mine}
                      className={INPUT}
                    />
                    <input
                      type="date"
                      value={c.sstf.classStart}
                      onChange={(e) => actions.patchSstf(c.id, { classStart: e.target.value })}
                      aria-label="Ngày bắt đầu học"
                      disabled={!mine}
                      className={INPUT}
                    />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </Card>

      <Card className="space-y-3 p-5">
        <h3 className="text-sm font-semibold text-slate-900">Mong muốn về trang trại</h3>
        <label className="block">
          <span className="mb-1 block text-sm text-slate-600">Loại trại mong muốn</span>
          <Select
            value={c.sstf.wantedFarmType}
            onChange={(e) => actions.patchSstf(c.id, { wantedFarmType: e.target.value })}
            options={farmTypes}
            placeholder="Chưa chọn"
            disabled={!editable}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm text-slate-600">Mong muốn chi tiết (khu vực, quy mô, yêu cầu…)</span>
          <textarea
            key={c.sstf.wantedDetail}
            defaultValue={c.sstf.wantedDetail}
            onBlur={(e) => e.target.value !== c.sstf.wantedDetail && actions.patchSstf(c.id, { wantedDetail: e.target.value })}
            rows={4}
            disabled={!editable}
            className={INPUT}
          />
        </label>
      </Card>
    </div>
  );
}

function HistoryTab({ c }: { c: Customer }) {
  return (
    <Card className="p-5">
      <ul className="space-y-3">
        {[...c.history].reverse().map((h, i) => (
          <li key={i} className="flex gap-3 text-sm">
            <span className="w-24 shrink-0 text-slate-500">{fmt(h.date)}</span>
            <div>
              <div className="text-slate-900">{h.from ? `${STATUS[h.from].short} → ${STATUS[h.to].short}` : STATUS[h.to].short}</div>
              <div className="text-xs text-slate-500">
                {h.by}
                {h.note && ` · ${h.note}`}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function CustomerDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const params = useSearchParams();
  const db = useDb();
  const [tab, setTab] = useState<Tab>((params.get("tab") as Tab) || "info");
  const [moveTo, setMoveTo] = useState<Status | null>(null);
  const [care, setCare] = useState<{ session?: number } | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (!db) return <Loading />;
  const c = db.customers.find((x) => x.id === id);
  if (!c) {
    return (
      <Empty title="Không tìm thấy khách hàng">
        <LinkButton href="/khach-hang" className="mt-3">
          Về danh sách
        </LinkButton>
      </Empty>
    );
  }

  const me = db.currentStaff;
  if (!canView(c, me)) return <NoAccess>Khách này do nhân viên khác phụ trách.</NoAccess>;

  const today = todayISO();
  const manager = isManager(me);
  const editable = canEdit(c, me);
  const showPayment = manager && hasFee(c);
  const alerts = sortAlerts(customerAlerts(c, today)).filter(
    (a) => (manager || a.action !== "payment") && (editable || a.action === "sstf"),
  );
  const next = editable ? nextStatus(c) : null;
  const prev = previousStatus(c);
  const reopen = editable ? reopenStatus(c) : null;
  const closedNote = [...c.history].reverse().find((h) => h.to === c.status)?.note;
  const phone = c.zalo.replace(/\D/g, "");
  const hasSstf = stepOf(c) >= 1;

  const tabs: { value: Tab; label: string; badge?: string }[] = [
    { value: "info", label: "Thông tin" },
    { value: "care", label: "Chăm sóc", badge: `${careDoneCount(c)}/5` },
    ...(hasSstf ? [{ value: "sstf" as Tab, label: "Task SSTF", badge: `${sstfDoneCount(c)}/3` }] : []),
    ...(showPayment ? [{ value: "payment" as Tab, label: "Thanh toán" }] : []),
    { value: "history", label: "Lịch sử" },
  ];
  const activeTab = tabs.some((t) => t.value === tab) ? tab : "info";

  const menu: { label: string; danger?: boolean; run: () => void }[] = [
    ...(prev ? [{ label: `Đưa về «${STATUS[prev].short}»`, run: () => setMoveTo(prev) }] : []),
    ...(c.status === "awaiting_visa" ? [{ label: "Ghi nhận rớt visa", danger: true, run: () => setMoveTo("visa_failed") }] : []),
    ...(!isClosed(c) && c.status !== "finished" ? [{ label: "Huỷ hồ sơ", danger: true, run: () => setMoveTo("cancelled") }] : []),
    ...(canDelete(c, me)
      ? [
          {
            label: "Xoá hồ sơ",
            danger: true,
            run: () => setDeleting(true),
          },
        ]
      : []),
  ];

  return (
    <>
      <Link href="/khach-hang" className="text-sm text-slate-500 hover:text-slate-800">
        ← Khách hàng
      </Link>

      <div className="mb-4 mt-2 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="text-xl font-semibold text-slate-900 sm:text-2xl">{c.name}</h1>
            <StatusBadge status={c.status} />
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {c.code} · {c.sector} · NV phụ trách: {c.staff}
          </p>
          {(phone || c.email) && (
            <div className="mt-2 flex flex-wrap gap-2">
              {phone && (
                <>
                  <a
                    href={`https://zalo.me/${phone}`}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-lg bg-white px-2.5 py-1 text-sm font-medium text-sky-700 ring-1 ring-slate-200 hover:bg-sky-50"
                  >
                    Zalo {c.zalo}
                  </a>
                  <a
                    href={`tel:${phone}`}
                    className="rounded-lg bg-white px-2.5 py-1 text-sm font-medium text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
                  >
                    Gọi
                  </a>
                </>
              )}
              {c.email && (
                <a
                  href={`mailto:${c.email}`}
                  className="rounded-lg bg-white px-2.5 py-1 text-sm font-medium text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
                >
                  Email
                </a>
              )}
            </div>
          )}
        </div>

        {!editable && (
          <span className="rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-600">Chỉ xem – bạn cập nhật được task giao cho mình</span>
        )}
        {editable && (
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <LinkButton href={`/khach-hang/${c.id}/sua`} className="flex-1 sm:flex-none">
              Sửa thông tin
            </LinkButton>
            {menu.length > 0 && (
              <div className="relative flex-1 sm:flex-none">
                <Button onClick={() => setMenuOpen((v) => !v)} aria-expanded={menuOpen} className="w-full">
                  Khác ▾
                </Button>
                {menuOpen && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
                    <ul className="absolute right-0 z-20 mt-1 w-56 rounded-lg bg-white py-1 shadow-lg ring-1 ring-slate-200">
                      {menu.map((m) => (
                        <li key={m.label}>
                          <button
                            type="button"
                            onClick={() => {
                              setMenuOpen(false);
                              m.run();
                            }}
                            className={cx(
                              "block w-full px-3 py-2 text-left text-sm hover:bg-slate-50",
                              m.danger ? "text-rose-700" : "text-slate-700",
                            )}
                          >
                            {m.label}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
            )}
            {next && (
              <Button variant="primary" onClick={() => setMoveTo(next)} className="order-first w-full sm:order-none sm:w-auto">
                Chuyển sang: {STATUS[next].short} →
              </Button>
            )}
            {reopen && (
              <Button variant="primary" onClick={() => setMoveTo(reopen)} className="order-first w-full sm:order-none sm:w-auto">
                Mở lại hồ sơ
              </Button>
            )}
          </div>
        )}
      </div>

      {isClosed(c) && (
        <div className="mb-4 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800 ring-1 ring-rose-200">
          Hồ sơ đã đóng: <b>{STATUS[c.status].label}</b>
          {closedNote && ` – ${closedNote}`}
        </div>
      )}

      <Card className="mb-4 px-2 py-4">
        <Stepper c={c} />
        <p className="mt-2 px-2 text-center text-xs text-slate-400 sm:hidden">
          Giai đoạn {stepOf(c) + 1}/{FLOW.length} · vuốt ngang để xem các giai đoạn khác
        </p>
      </Card>

      {alerts.length > 0 && (
        <Card className="mb-4 overflow-hidden">
          <h2 className="border-b border-slate-100 bg-slate-50 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
            Việc cần làm với khách này · {alerts.length}
          </h2>
          <ul className="divide-y divide-slate-100">
            {alerts.map((a) => (
              <AlertRow key={a.id} alert={a} showCustomer={false} onCare={(x) => setCare({ session: x.session })} onTab={setTab} />
            ))}
          </ul>
        </Card>
      )}

      <Tabs value={activeTab} onChange={setTab} options={tabs} />

      {activeTab === "info" && <InfoTab c={c} />}
      {activeTab === "care" && <CareTab c={c} today={today} editable={editable} onLog={(session) => setCare({ session })} />}
      {activeTab === "sstf" && <SstfTab c={c} today={today} editable={editable} me={me} />}
      {activeTab === "payment" && <PaymentTab c={c} today={today} />}
      {activeTab === "history" && <HistoryTab c={c} />}

      {moveTo && <StatusDialog customer={c} to={moveTo} onClose={() => setMoveTo(null)} />}
      {care && <CareDialog customer={c} session={care.session} onClose={() => setCare(null)} />}
      {deleting && (
        <Confirm
          title={`Xoá hẳn hồ sơ của ${c.name}?`}
          confirmLabel="Xoá hồ sơ"
          onConfirm={() => {
            actions.removeCustomer(c.id);
            toast(`Đã xoá hồ sơ ${c.name}`);
            router.push("/khach-hang");
          }}
          onClose={() => setDeleting(false)}
        >
          Toàn bộ nhật ký chăm sóc, task và thanh toán của khách này cũng bị xoá và không khôi phục được. Nếu khách chỉ ngừng tham gia, hãy
          dùng «Huỷ hồ sơ» để giữ lại dữ liệu.
        </Confirm>
      )}
    </>
  );
}

export default function CustomerPage() {
  return (
    <Suspense fallback={<Loading />}>
      <CustomerDetail />
    </Suspense>
  );
}
