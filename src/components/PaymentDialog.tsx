"use client";

import { useState } from "react";
import { todayISO } from "@/lib/dates";
import { money, remainingOf } from "@/lib/logic";
import { actions } from "@/lib/store";
import type { Customer, Payment } from "@/lib/types";
import { Button, Field, INPUT, Modal, toast } from "./ui";

// digits only, capped well above any real fee
const digits = (s: string) => s.replace(/\D/g, "").slice(0, 12);
const grouped = (s: string) => (s ? Number(s).toLocaleString("vi-VN") : "");

// Records one instalment, or edits an existing one (e.g. to add the invoice later).
export default function PaymentDialog({ customer, payment, onClose }: { customer: Customer; payment?: Payment; onClose: () => void }) {
  const today = todayISO();
  const remaining = remainingOf(customer) + (payment?.amount ?? 0);
  const [amount, setAmount] = useState(String(payment?.amount ?? remaining));
  const [date, setDate] = useState(payment?.date ?? today);
  const [invoiceNo, setInvoiceNo] = useState(payment?.invoiceNo ?? "");
  const [invoiceDate, setInvoiceDate] = useState(payment?.invoiceDate ?? "");
  const [note, setNote] = useState(payment?.note ?? "");
  const [showError, setShowError] = useState(false);

  const value = Number(amount);
  const amountError = !value ? "Nhập số tiền" : value > remaining ? `Vượt số còn phải thu (${money(remaining)})` : undefined;
  const invoiceError = invoiceNo.trim() && !invoiceDate ? "Nhập ngày xuất hoá đơn" : undefined;

  const save = () => {
    if (amountError || invoiceError || !date) {
      setShowError(true);
      return;
    }
    const data = { date, amount: value, invoiceNo: invoiceNo.trim(), invoiceDate: invoiceNo.trim() ? invoiceDate : "", note: note.trim() };
    if (payment) actions.updatePayment(customer.id, payment.id, data);
    else actions.addPayment(customer.id, data);
    toast(payment ? "Đã lưu đợt thanh toán" : `Đã ghi nhận ${money(value)}`);
    onClose();
  };

  return (
    <Modal
      title={payment ? "Sửa đợt thanh toán" : "Ghi nhận thanh toán"}
      subtitle={`${customer.name} · còn phải thu ${money(remaining)}`}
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
      <div className="grid grid-cols-2 gap-3">
        <Field label="Số tiền (đ)" required error={showError ? amountError : undefined} hint="Để nguyên nếu khách trả hết phần còn lại">
          <input
            inputMode="numeric"
            value={grouped(amount)}
            onChange={(e) => setAmount(digits(e.target.value))}
            className={INPUT}
            autoFocus
          />
        </Field>
        <Field label="Ngày thanh toán" required error={showError && !date ? "Chọn ngày" : undefined}>
          <input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} className={INPUT} />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Số hoá đơn" hint="Chưa xuất thì để trống, bổ sung sau">
          <input value={invoiceNo} onChange={(e) => setInvoiceNo(e.target.value)} className={INPUT} />
        </Field>
        <Field label="Ngày xuất hoá đơn" error={showError ? invoiceError : undefined}>
          <input type="date" value={invoiceDate} onChange={(e) => setInvoiceDate(e.target.value)} className={INPUT} />
        </Field>
      </div>
      <Field label="Ghi chú">
        <input value={note} onChange={(e) => setNote(e.target.value)} className={INPUT} />
      </Field>
    </Modal>
  );
}
