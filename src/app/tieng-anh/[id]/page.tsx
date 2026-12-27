"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import EnglishDialog from "@/components/EnglishDialog";
import EnrollDialog from "@/components/EnrollDialog";
import { Badge, Button, Card, Empty, LEVEL_STYLE, LinkButton, Loading, Segmented, cx, toast } from "@/components/ui";
import { NEEDS_BASIC_LEVEL } from "@/lib/catalog";
import { fmt, todayISO } from "@/lib/dates";
import {
  CLASSES,
  CLASS_STATE,
  SECTIONS,
  canEditStudent,
  classState,
  examOverdue,
  ieltsExpected,
  nextStep,
  reminders,
  stageMeta,
  stageOf,
  type EnglishField,
  type EnglishSection,
} from "@/lib/english";
import { canView, dueText, levelFor } from "@/lib/logic";
import { isManager } from "@/lib/staff";
import { actions, useDb } from "@/lib/store";
import type { Student } from "@/lib/types";

const EMPTY = <span className="font-normal text-slate-300">—</span>;

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-2 text-sm sm:grid sm:grid-cols-[11rem_minmax(0,1fr)]">
      <dt className="shrink-0 text-slate-500">{label}</dt>
      <dd className="break-words text-right font-medium text-slate-900 sm:text-left">{children}</dd>
    </div>
  );
}

function value(s: Student, f: EnglishField) {
  const v = s[f.key];
  if (!v) return EMPTY;
  if (f.type === "date") return fmt(v);
  return f.type === "textarea" ? <span className="whitespace-pre-line font-normal">{v}</span> : v;
}

// One part of a class card: its fields, or a single button while nothing has been entered.
function Section({ s, section, today, onEdit }: { s: Student; section: EnglishSection; today: string; onEdit?: () => void }) {
  const blank = section.fields.every((f) => !s[f.key]);
  const exam = section.id === "exam";
  const expected = ieltsExpected(s);
  // only beginners have to take the basic class; say so rather than leave it looking forgotten
  const optional = section.kind === "basic" && s.englishLevel !== "" && s.englishLevel !== NEEDS_BASIC_LEVEL;
  const empty = exam
    ? expected
      ? `Chưa có ngày thi. Dự kiến thi ${fmt(expected)}.`
      : "Chưa có ngày thi."
    : optional
      ? `Không bắt buộc với trình độ «${s.englishLevel}».`
      : "Chưa xếp lớp.";
  return (
    <div className="mt-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">{section.heading || "Thông tin lớp"}</h3>
        {onEdit && !blank && (
          <button type="button" onClick={onEdit} className="text-sm font-medium text-brand-700 hover:underline">
            Sửa
          </button>
        )}
      </div>
      {blank ? (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2.5 text-sm text-slate-500">
          {empty}
          {onEdit && <Button onClick={onEdit}>{exam ? "Nhập ngày thi" : "Xếp lớp"}</Button>}
        </div>
      ) : (
        <dl className="mt-1 divide-y divide-slate-100">
          {section.fields.map((f) => (
            <Row key={f.key} label={f.label}>
              {value(s, f)}
            </Row>
          ))}
          {section.id === "ielts" && (
            <Row label="Thời gian dự kiến thi">
              {expected ? fmt(expected) : EMPTY}
              {examOverdue(s, today) && <span className="ml-2 text-xs font-medium text-rose-700">đã quá hạn</span>}
            </Row>
          )}
        </dl>
      )}
    </div>
  );
}

export default function StudentPage() {
  const { id } = useParams<{ id: string }>();
  const db = useDb();
  const [editing, setEditing] = useState<EnglishSection | null>(null);
  const [editingEnrollment, setEditingEnrollment] = useState(false);

  if (!db) return <Loading />;

  const s = db.students.find((x) => x.id === id);
  if (!s) {
    return (
      <Empty title="Không tìm thấy học viên">
        Khách hàng này chưa đăng ký học tiếng Anh, hoặc hồ sơ đã huỷ.
        <div>
          <LinkButton href="/tieng-anh" className="mt-3">
            Về Lớp tiếng Anh
          </LinkButton>
        </div>
      </Empty>
    );
  }

  const today = todayISO();
  const me = db.currentStaff;
  const editable = canEditStudent(s, me);
  // tuition is the office's business, not the teachers'
  const office = isManager(me) || s.staff === me;
  const stage = stageMeta(stageOf(s, today));
  const next = nextStep(s, today);
  const open = stageOf(s, today) === "done" ? [] : reminders(s);
  const customer = db.customers.find((c) => c.id === s.id);

  return (
    <>
      <Link href="/tieng-anh" className="text-sm text-slate-500 hover:text-slate-800">
        ← Lớp tiếng Anh
      </Link>

      <div className="mb-4 mt-2 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="text-xl font-semibold text-slate-900 sm:text-2xl">{s.name}</h1>
            <Badge tone={stage.badge}>{stage.label}</Badge>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {s.code} · {s.sector} · NV phụ trách: {s.staff}
          </p>
        </div>
        {customer && canView(customer, me) ? (
          <LinkButton href={`/khach-hang/${s.id}`} className="w-full sm:w-auto">
            Mở hồ sơ khách hàng
          </LinkButton>
        ) : (
          !editable && <span className="rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-600">Chỉ xem</span>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">Thông tin học viên</h2>
            {office && (
              <button
                type="button"
                onClick={() => setEditingEnrollment(true)}
                className="text-sm font-medium text-brand-700 hover:underline"
              >
                Sửa
              </button>
            )}
          </div>
          <dl className="mt-1 divide-y divide-slate-100">
            <Row label="Mã khách hàng">{s.code}</Row>
            <Row label="Ngày đăng ký học">{fmt(s.englishDate)}</Row>
            <Row label="Trình độ ban đầu">{s.englishLevel || EMPTY}</Row>
            <Row label="Trạng thái">{stage.label}</Row>
            <Row label="Tình trạng học phí">
              {office ? (
                <Segmented
                  value={s.tuitionPaid ? "paid" : "unpaid"}
                  onChange={(v) => {
                    actions.saveEnglish(s.id, { tuitionPaid: v === "paid" });
                    toast(v === "paid" ? "Đã ghi nhận: đã đóng học phí" : "Đã ghi nhận: chưa đóng học phí");
                  }}
                  options={[
                    { value: "unpaid", label: "Chưa đóng" },
                    { value: "paid", label: "Đã đóng" },
                  ]}
                />
              ) : s.tuitionPaid ? (
                "Đã đóng"
              ) : (
                "Chưa đóng"
              )}
            </Row>
          </dl>
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-semibold text-slate-900">Việc tiếp theo</h2>
          <p className={cx("mt-2 text-sm font-medium", next.level === "none" ? "text-slate-900" : LEVEL_STYLE[next.level].text)}>
            {next.text}
          </p>
          {open.length > 0 && (
            <>
              <h3 className="mt-4 text-xs font-semibold uppercase tracking-wide text-slate-500">Nhắc việc</h3>
              <ul className="mt-1 divide-y divide-slate-100">
                {open.map((r) => {
                  const level = levelFor(r.due, today);
                  return (
                    <li key={r.key} className="flex items-center gap-3 py-2 text-sm">
                      <span className={cx("h-2 w-2 shrink-0 rounded-full", level ? LEVEL_STYLE[level].dot : "bg-slate-300")} aria-hidden />
                      <span className="min-w-0 flex-1 text-slate-900">{r.title}</span>
                      <span className={cx("shrink-0 text-xs", level ? LEVEL_STYLE[level].text : "text-slate-500")}>
                        {level ? dueText(r.due, today) : `Hạn ${fmt(r.due)}`}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
          <p className="mt-4 text-xs text-slate-500">
            Trạng thái và nhắc việc tự tính theo ngày của các lớp bên dưới. Nhắc việc cũng hiện ở «Việc hôm nay» của nhân viên phụ trách.
          </p>
        </Card>

        {CLASSES.map((c) => {
          const state = CLASS_STATE[classState(s, c.kind, today)];
          return (
            <Card key={c.kind} className="p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-900">{c.title}</h2>
                <Badge tone={state.badge}>{state.label}</Badge>
              </div>
              {SECTIONS.filter((x) => x.kind === c.kind).map((section) => (
                <Section key={section.id} s={s} section={section} today={today} onEdit={editable ? () => setEditing(section) : undefined} />
              ))}
            </Card>
          );
        })}
      </div>

      {editing && <EnglishDialog student={s} section={editing} onClose={() => setEditing(null)} />}
      {editingEnrollment && <EnrollDialog student={s} onClose={() => setEditingEnrollment(false)} />}
    </>
  );
}
