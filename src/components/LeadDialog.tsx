"use client";

import { useState } from "react";
import { GENDERS, LEAD_EDUCATION, LEAD_ENGLISH, LEAD_SOURCES, LEAD_STATUS, LEAD_STATUSES, PROGRAMS } from "@/lib/catalog";
import { fmt, todayISO } from "@/lib/dates";
import { isManager, staffNames } from "@/lib/staff";
import { actions, useDb } from "@/lib/store";
import type { Lead } from "@/lib/types";
import { Button, Confirm, Field, INPUT, Modal, Segmented, Select, toast } from "./ui";

// keeps a value that is no longer on the list selectable
const withCurrent = (options: string[], value: string) => (value && !options.includes(value) ? [value, ...options] : options);

const digits = (s: string) => s.replace(/\D/g, "");
// 9 to 12 digits, written with or without spaces, dots, dashes or a leading +
const PHONE = /^\+?(\d[\s.-]?){8,11}\d$/;

// Adds a person who asked for advice, or edits one when `lead` is given.
export default function LeadDialog({ lead, onClose }: { lead?: Lead; onClose: () => void }) {
  const db = useDb();
  const today = todayISO();
  const me = db?.currentStaff ?? "";
  const manager = isManager(me);
  const [draft, setDraft] = useState<Omit<Lead, "id">>(
    () =>
      lead ?? {
        staff: me,
        date: today,
        name: "",
        phone: "",
        gender: "",
        source: "",
        education: "",
        englishLevel: "",
        program: "",
        field: "",
        status: "follow_up",
        note: "",
        followUp: "",
      },
  );
  const [showError, setShowError] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const set = <K extends keyof Lead>(key: K, value: Lead[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const fields = PROGRAMS[draft.program] ?? [];
  const phone = digits(draft.phone);
  // optional, but a number that is entered has to be one that can be called
  const phoneError = draft.phone.trim() !== "" && !PHONE.test(draft.phone.trim()) ? "Số điện thoại chưa đúng" : undefined;
  // the same person is easily entered twice, by a second call or a second channel
  const twin = phone && !phoneError ? db?.leads.find((l) => l.id !== lead?.id && digits(l.phone) === phone) : undefined;

  const save = () => {
    if (!draft.name.trim() || !draft.date || phoneError) {
      setShowError(true);
      return;
    }
    const clean = {
      ...draft,
      name: draft.name.trim(),
      phone: draft.phone.trim(),
      note: draft.note.trim(),
      followUp: draft.followUp.trim(),
    };
    if (lead) actions.saveLead({ ...clean, id: lead.id });
    else actions.addLead(clean);
    toast(lead ? "Đã lưu thay đổi" : "Đã thêm khách tư vấn");
    onClose();
  };

  if (lead && confirming) {
    return (
      <Confirm
        title="Xoá khách tư vấn này?"
        confirmLabel="Xoá"
        onConfirm={() => {
          actions.removeLead(lead.id);
          toast("Đã xoá khách tư vấn");
          onClose();
        }}
        onClose={() => setConfirming(false)}
      >
        <b>{lead.name}</b> sẽ bị xoá khỏi danh sách tư vấn và các bảng thống kê. Không khôi phục lại được.
      </Confirm>
    );
  }

  return (
    <Modal
      title={lead ? "Sửa khách tư vấn" : "Thêm khách tư vấn"}
      subtitle={lead ? lead.name : "Chỉ cần họ tên và ngày tư vấn, phần còn lại bổ sung sau cũng được."}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Huỷ</Button>
          <Button variant="primary" onClick={save}>
            Lưu
          </Button>
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_12rem]">
        <Field label="Họ và tên" required error={showError && !draft.name.trim() ? "Nhập họ tên khách" : undefined}>
          <input value={draft.name} onChange={(e) => set("name", e.target.value)} autoFocus={!lead} className={INPUT} />
        </Field>
        <Field label="Số điện thoại" error={showError ? phoneError : undefined}>
          <input
            type="tel"
            inputMode="tel"
            value={draft.phone}
            onChange={(e) => set("phone", e.target.value)}
            placeholder="09xx xxx xxx"
            className={INPUT}
          />
        </Field>
      </div>
      {twin && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-amber-200">
          Số này đã có trong danh sách: <b>{twin.name}</b>, tư vấn ngày {fmt(twin.date)}
          {manager && ` (NV ${twin.staff})`}. Vẫn lưu được nếu đây là khách khác.
        </p>
      )}
      {lead && phone && !phoneError && (
        <div className="flex flex-wrap gap-2">
          <a
            href={`tel:${phone}`}
            className="rounded-lg bg-surface px-2.5 py-1 text-sm font-medium text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
          >
            Gọi {draft.phone.trim()}
          </a>
          <a
            href={`https://zalo.me/${phone}`}
            target="_blank"
            rel="noreferrer"
            className="rounded-lg bg-surface px-2.5 py-1 text-sm font-medium text-sky-700 ring-1 ring-slate-200 hover:bg-sky-50"
          >
            Zalo
          </a>
        </div>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Ngày tư vấn" required error={showError && !draft.date ? "Chọn ngày" : undefined}>
          <input type="date" value={draft.date} max={today} onChange={(e) => set("date", e.target.value)} className={INPUT} />
        </Field>
        <Field label="Giới tính">
          <Select value={draft.gender} onChange={(e) => set("gender", e.target.value)} options={GENDERS} placeholder="Chưa rõ" />
        </Field>
        {manager && (
          <Field label="Nhân viên tư vấn">
            <Select value={draft.staff} onChange={(e) => set("staff", e.target.value)} options={withCurrent(staffNames(), draft.staff)} />
          </Field>
        )}
        <Field label="Nguồn khách hàng">
          <Select
            value={draft.source}
            onChange={(e) => set("source", e.target.value)}
            options={withCurrent(LEAD_SOURCES, draft.source)}
            placeholder="Chưa rõ"
          />
        </Field>
        <Field label="Trình độ">
          <Select
            value={draft.education}
            onChange={(e) => set("education", e.target.value)}
            options={withCurrent(LEAD_EDUCATION, draft.education)}
            placeholder="Chưa rõ"
          />
        </Field>
        <Field label="Trình độ tiếng Anh">
          <Select
            value={draft.englishLevel}
            onChange={(e) => set("englishLevel", e.target.value)}
            options={withCurrent(LEAD_ENGLISH, draft.englishLevel)}
            placeholder="Chưa rõ"
          />
        </Field>
        <Field label="Chương trình quan tâm">
          <Select
            value={draft.program}
            onChange={(e) => {
              const program = e.target.value;
              // the fields on offer differ per programme
              setDraft((d) => ({ ...d, program, field: (PROGRAMS[program] ?? []).includes(d.field) ? d.field : "" }));
            }}
            options={withCurrent(Object.keys(PROGRAMS), draft.program)}
            placeholder="Chưa rõ"
          />
        </Field>
        <Field label="Lĩnh vực quan tâm" hint={draft.program ? undefined : "Chọn chương trình trước"}>
          <Select
            value={draft.field}
            onChange={(e) => set("field", e.target.value)}
            options={withCurrent(fields, draft.field)}
            placeholder="Chưa rõ"
            disabled={!draft.program}
          />
        </Field>
      </div>
      {/* not a Field: a label around buttons would press the first one when its caption is clicked */}
      <div>
        <div className="mb-1 text-sm font-medium text-slate-700">Tình trạng khách hàng</div>
        <Segmented
          value={draft.status}
          onChange={(v) => set("status", v)}
          options={LEAD_STATUSES.map((s) => ({ value: s, label: LEAD_STATUS[s].label }))}
        />
      </div>
      <Field label="Ghi chú khách hàng">
        <textarea
          value={draft.note}
          onChange={(e) => set("note", e.target.value)}
          rows={2}
          placeholder="Ví dụ: Đang làm công nhân, muốn đi trong năm sau…"
          className={INPUT}
        />
      </Field>
      <Field label="Tình trạng follow up" hint="Mỗi lần liên hệ ghi thêm một dòng, bắt đầu bằng ngày.">
        <textarea
          value={draft.followUp}
          onChange={(e) => set("followUp", e.target.value)}
          rows={3}
          placeholder="Ví dụ: 21/12: gửi lộ trình; hẹn gọi lại 28/12"
          className={INPUT}
        />
      </Field>
      {lead && manager && (
        <button type="button" onClick={() => setConfirming(true)} className="text-sm font-medium text-rose-700 hover:underline">
          Xoá khách tư vấn này
        </button>
      )}
    </Modal>
  );
}
