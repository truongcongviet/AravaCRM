"use client";

import { useState } from "react";
import { CARE_METHODS } from "@/lib/catalog";
import { fmt, todayISO } from "@/lib/dates";
import { canEdit, canLogCare, careSchedule } from "@/lib/logic";
import { actions, useDb } from "@/lib/store";
import type { Customer } from "@/lib/types";
import { Button, Field, INPUT, Modal, Select, toast } from "./ui";

const EXTRA = "extra";

export default function CareDialog({ customer, session, onClose }: { customer: Customer; session?: number; onClose: () => void }) {
  const db = useDb();
  const today = todayISO();
  const me = db?.currentStaff ?? "";
  // only the calls this person is allowed to record
  const open = careSchedule(customer).filter((s) => !s.log && canLogCare(customer, me, s.n));
  const canAddExtra = canEdit(customer, me);
  const dueFirst = open.filter((s) => s.due).sort((a, b) => a.due.localeCompare(b.due))[0];
  const initial = session ?? dueFirst?.n ?? open[0]?.n;

  const [slot, setSlot] = useState(initial ? String(initial) : EXTRA);
  const [date, setDate] = useState(today);
  const [method, setMethod] = useState(CARE_METHODS[0]);
  const [content, setContent] = useState("");
  const [showError, setShowError] = useState(false);
  const chosen = open.find((s) => String(s.n) === slot);
  // some calls ask for something specific, e.g. the customer's future plans
  const contentLabel = chosen?.prompt ?? "Nội dung trao đổi";

  const save = () => {
    if (!content.trim() || !date) {
      setShowError(true);
      return;
    }
    actions.addCareLog(customer.id, {
      date,
      method,
      content: content.trim(),
      staff: me || customer.staff,
      session: slot === EXTRA ? null : Number(slot),
    });
    toast(chosen ? `Đã ghi nhận chăm sóc lần ${chosen.no}` : "Đã lưu lần trao đổi");
    onClose();
  };

  return (
    <Modal
      title="Ghi nhận chăm sóc"
      subtitle={`${customer.name} · ${customer.code}`}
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
      <Field label="Lần chăm sóc" hint="Chọn lần theo lịch để đánh dấu hoàn thành, hoặc ghi một lần trao đổi thêm.">
        <Select
          value={slot}
          onChange={(e) => setSlot(e.target.value)}
          options={[
            ...open.map((s) => ({
              value: String(s.n),
              label: `Lần ${s.no} – ${s.label}${s.due ? ` (hẹn ${fmt(s.due)})` : ""}`,
            })),
            ...(canAddExtra ? [{ value: EXTRA, label: "Trao đổi thêm (ngoài lịch)" }] : []),
          ]}
        />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Ngày" required error={showError && !date ? "Chọn ngày" : undefined}>
          <input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} className={INPUT} />
        </Field>
        <Field label="Hình thức">
          <Select value={method} onChange={(e) => setMethod(e.target.value)} options={CARE_METHODS} />
        </Field>
      </div>
      <Field label={contentLabel} required error={showError && !content.trim() ? "Nhập nội dung đã trao đổi với khách" : undefined}>
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          rows={4}
          autoFocus
          placeholder={
            chosen?.prompt
              ? "Ví dụ: Khách muốn gia hạn, chuyển trại, về nước làm việc…"
              : "Ví dụ: Hỏi tiến độ học tiếng Anh, khách hẹn nộp hồ sơ tuần sau…"
          }
          className={INPUT}
        />
      </Field>
    </Modal>
  );
}
