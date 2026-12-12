"use client";

import { useState } from "react";
import { FLOW, STATUS } from "@/lib/catalog";
import { fmt, todayISO } from "@/lib/dates";
import { autoVisaEnd, chronologyErrors, fieldsForMove, visaEnd } from "@/lib/logic";
import { actions } from "@/lib/store";
import type { Customer, Status, StrKey } from "@/lib/types";
import CustomerField from "./CustomerField";
import { Button, Field, INPUT, Modal, toast } from "./ui";

// The date that marks the moment a customer enters each status.
const ENTRY_DATE: Partial<Record<Status, StrKey>> = {
  sstf: "farmSearchDate",
  awaiting_visa: "farmDate",
  visa: "visaStartDate",
  interning: "departureDate",
};

export default function StatusDialog({
  customer,
  to,
  onClose,
  onMoved,
}: {
  customer: Customer;
  to: Status;
  onClose: () => void;
  onMoved?: (to: Status) => void;
}) {
  const from = FLOW.indexOf(customer.status);
  const forward = from >= 0 && FLOW.indexOf(to) > from;
  const { required, optional } = forward ? fieldsForMove(customer, to) : { required: [], optional: [] };
  const noteRequired = to === "cancelled";

  const [draft, setDraft] = useState<Customer>(() => {
    const entry = ENTRY_DATE[to];
    return forward && entry && !customer[entry] ? { ...customer, [entry]: todayISO() } : customer;
  });
  const [note, setNote] = useState("");
  const [showError, setShowError] = useState(false);

  const set = (k: StrKey, value: string) => setDraft((d) => ({ ...d, [k]: value }));
  const dateErrors = chronologyErrors(draft);
  const errorFor = (k: StrKey) => dateErrors[k] ?? (showError && required.includes(k) && !draft[k] ? "Bắt buộc nhập" : undefined);

  const title =
    to === "cancelled"
      ? "Huỷ hồ sơ"
      : to === "visa_failed"
        ? "Ghi nhận rớt visa"
        : forward
          ? `Chuyển sang: ${STATUS[to].short}`
          : `Đưa về: ${STATUS[to].short}`;

  const save = () => {
    const fields = [...required, ...optional];
    const invalid = required.some((k) => !draft[k]) || fields.some((k) => dateErrors[k]) || (noteRequired && !note.trim());
    if (invalid) {
      setShowError(true);
      return;
    }
    const patch = Object.fromEntries(fields.map((k) => [k, draft[k]])) as Partial<Customer>;
    // an end date equal to the automatic one is not stored, so it keeps following the start date
    if (patch.visaEndDate === autoVisaEnd(draft)) patch.visaEndDate = "";
    actions.changeStatus(customer.id, to, patch, note.trim());
    toast(`Đã chuyển sang «${STATUS[to].short}»`);
    onMoved?.(to);
    onClose();
  };

  return (
    <Modal
      title={title}
      subtitle={`${customer.name} · hiện tại: ${STATUS[customer.status].short}`}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Để sau</Button>
          <Button variant={to === "cancelled" || to === "visa_failed" ? "danger" : "primary"} onClick={save}>
            Xác nhận
          </Button>
        </>
      }
    >
      {forward && required.length > 0 && <p className="text-sm text-slate-600">Cần các thông tin sau để chuyển giai đoạn:</p>}
      {!forward && to !== "cancelled" && to !== "visa_failed" && (
        <p className="text-sm text-slate-600">Dữ liệu đã nhập được giữ nguyên. Dùng khi chuyển nhầm giai đoạn hoặc mở lại hồ sơ.</p>
      )}
      {to === "finished" && (
        <p className="text-sm text-slate-600">
          Visa kết thúc ngày <b>{fmt(visaEnd(customer))}</b>. Sau khi xác nhận, hệ thống ngừng nhắc chăm sóc khách này.
        </p>
      )}

      {required.map((k) => (
        <CustomerField key={k} k={k} c={draft} onChange={set} required error={errorFor(k)} />
      ))}
      {optional.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {optional.map((k) =>
            k === "visaEndDate" ? (
              <CustomerField
                key={k}
                k={k}
                c={{ ...draft, visaEndDate: visaEnd(draft) }}
                onChange={set}
                error={errorFor(k)}
                hint="Tự tính: ngày bắt đầu + 18 tháng. Sửa nếu thực tế khác."
                className="sm:col-span-2"
              />
            ) : (
              <CustomerField
                key={k}
                k={k}
                c={draft}
                onChange={set}
                error={errorFor(k)}
                hint="Có thể bổ sung sau"
                className={k === "farmName" ? "sm:col-span-2" : undefined}
              />
            ),
          )}
        </div>
      )}

      <Field
        label={noteRequired ? "Lý do huỷ" : "Ghi chú"}
        required={noteRequired}
        error={showError && noteRequired && !note.trim() ? "Nhập lý do để xem lại sau này" : undefined}
      >
        <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} className={INPUT} />
      </Field>
    </Modal>
  );
}
