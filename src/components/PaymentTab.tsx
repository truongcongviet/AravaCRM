"use client";

import { useState } from "react";
import { COLLECTION_LABEL } from "@/lib/catalog";
import { diffDays, fmt } from "@/lib/dates";
import {
  PAY_STATE,
  codeYear,
  feeOf,
  invoiceText,
  money,
  paidOf,
  payState,
  paymentDue,
  remainingOf,
  scheduleFee,
  standardDue,
} from "@/lib/logic";
import { actions } from "@/lib/store";
import type { Collection, Customer, Payment } from "@/lib/types";
import PaymentDialog from "./PaymentDialog";
import { Button, Card, Confirm, INPUT, Segmented, cx, toast } from "./ui";

export function PayBadge({ c }: { c: Customer }) {
  const state = PAY_STATE[payState(c)];
  return (
    <span className={cx("inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap", state.badge)}>
      {state.label}
    </span>
  );
}

export default function PaymentTab({ c, today }: { c: Customer; today: string }) {
  const [dialog, setDialog] = useState<{ payment?: Payment } | null>(null);
  const [removing, setRemoving] = useState<Payment | null>(null);
  const [copied, setCopied] = useState(false);
  const [feeDraft, setFeeDraft] = useState<string | null>(null);

  const fee = feeOf(c);
  const paid = paidOf(c);
  const remaining = remainingOf(c);
  const due = paymentDue(c);
  const late = due && remaining > 0 ? diffDays(today, due) : 0;
  const schedule = scheduleFee(c);
  const payments = [...c.payments].sort((a, b) => b.date.localeCompare(a.date));
  const invoice = invoiceText(c);

  const saveFee = () => {
    const value = Number((feeDraft ?? "").replace(/\D/g, ""));
    // same as the schedule = no override needed
    actions.setFeeOverride(c.id, value && value !== schedule ? value : null);
    setFeeDraft(null);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(invoice);
    } catch {
      // clipboard blocked by the browser: select the text so Ctrl/Cmd+C works
      const node = document.getElementById("invoice-text");
      if (node) window.getSelection()?.selectAllChildren(node);
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="space-y-4">
        <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900">Phí dịch vụ</h3>
            <PayBadge c={c} />
          </div>

          <dl className="mt-3 grid grid-cols-3 gap-3 text-center">
            <div className="rounded-lg bg-slate-50 p-3">
              <dt className="text-xs text-slate-500">Phải thu</dt>
              <dd className="mt-0.5 text-base font-semibold tabular-nums text-slate-900">{money(fee)}</dd>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <dt className="text-xs text-slate-500">Đã thu</dt>
              <dd className="mt-0.5 text-base font-semibold tabular-nums text-emerald-700">{money(paid)}</dd>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <dt className="text-xs text-slate-500">Còn lại</dt>
              <dd className={cx("mt-0.5 text-base font-semibold tabular-nums", remaining ? "text-rose-600" : "text-slate-400")}>
                {money(remaining)}
              </dd>
            </div>
          </dl>

          <div className="mt-3 text-xs text-slate-500">
            {feeDraft === null ? (
              <>
                {c.feeOverride !== null
                  ? "Mức phí nhập riêng cho khách này."
                  : schedule
                    ? `Theo bảng phí ${codeYear(c)} – ${c.sector}.`
                    : `Bảng phí chưa có năm ${codeYear(c) ?? "?"}.`}{" "}
                <button
                  type="button"
                  onClick={() => setFeeDraft(String(fee || ""))}
                  className="font-medium text-brand-700 hover:underline"
                >
                  Sửa mức phí
                </button>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <input
                  inputMode="numeric"
                  autoFocus
                  value={feeDraft ? Number(feeDraft.replace(/\D/g, "")).toLocaleString("vi-VN") : ""}
                  onChange={(e) => setFeeDraft(e.target.value.replace(/\D/g, ""))}
                  onKeyDown={(e) => e.key === "Enter" && saveFee()}
                  aria-label="Mức phí"
                  className={cx(INPUT, "max-w-44")}
                />
                <Button variant="primary" onClick={saveFee}>
                  Lưu
                </Button>
                <Button variant="ghost" onClick={() => setFeeDraft(null)}>
                  Huỷ
                </Button>
              </div>
            )}
          </div>

          {remaining > 0 && (
            <div className="mt-4 border-t border-slate-100 pt-4">
              <div className="text-sm">
                <span className="text-slate-500">Hạn thu: </span>
                {due ? (
                  <span className={cx("font-medium", late > 0 ? "text-rose-600" : "text-slate-900")}>
                    {fmt(due)}
                    {late > 0 && ` – quá hạn ${late} ngày`}
                  </span>
                ) : (
                  <span className="text-slate-500">chưa tính được vì thiếu ngày xuất cảnh</span>
                )}
                {c.collection === "deferred" && standardDue(c) && (
                  <span className="text-xs text-slate-500"> (hạn gốc {fmt(standardDue(c))})</span>
                )}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Segmented<Collection>
                  value={c.collection}
                  onChange={(v) => actions.setCollection(c.id, v, v === "deferred" ? c.promisedDate : "")}
                  options={(Object.keys(COLLECTION_LABEL) as Collection[]).map((v) => ({ value: v, label: COLLECTION_LABEL[v] }))}
                />
                {c.collection === "deferred" && (
                  <label className="flex items-center gap-2 text-sm text-slate-600">
                    Hẹn trả ngày
                    <input
                      type="date"
                      value={c.promisedDate}
                      onChange={(e) => actions.setCollection(c.id, "deferred", e.target.value)}
                      className={cx(INPUT, "w-auto")}
                    />
                  </label>
                )}
              </div>
            </div>
          )}
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900">Thông tin xuất hoá đơn</h3>
            <Button onClick={copy}>{copied ? "Đã sao chép ✓" : "Sao chép"}</Button>
          </div>
          <pre id="invoice-text" className="mt-3 whitespace-pre-wrap rounded-lg bg-slate-50 p-3 font-sans text-sm text-slate-800">
            {invoice}
          </pre>
          {(!c.cccd || !c.contractNo) && (
            <p className="mt-2 text-xs text-amber-700">
              Còn thiếu {[!c.cccd && "số CCCD", !c.contractNo && "số hợp đồng"].filter(Boolean).join(", ")} – bổ sung ở «Sửa thông tin».
            </p>
          )}
        </Card>
      </div>

      <Card className="p-5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900">Các đợt đã thanh toán</h3>
          {remaining > 0 && (
            <Button variant="primary" onClick={() => setDialog({})}>
              + Ghi nhận thanh toán
            </Button>
          )}
        </div>
        {payments.length === 0 ? (
          <p className="mt-3 text-sm text-slate-400">Chưa có đợt thanh toán nào.</p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100">
            {payments.map((p) => (
              <li key={p.id} className="py-3">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-base font-semibold tabular-nums text-slate-900">{money(p.amount)}</span>
                  <span className="text-sm text-slate-500">{fmt(p.date)}</span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                  {p.invoiceNo ? (
                    <span className="text-emerald-700">
                      Hoá đơn {p.invoiceNo} · {fmt(p.invoiceDate)}
                    </span>
                  ) : (
                    <span className="rounded bg-amber-50 px-1.5 py-0.5 text-amber-800 ring-1 ring-inset ring-amber-200">
                      Chưa xuất hoá đơn
                    </span>
                  )}
                  {p.note && <span className="text-slate-500">{p.note}</span>}
                  <span className="text-slate-400">ghi bởi {p.by}</span>
                  <button
                    type="button"
                    onClick={() => setDialog({ payment: p })}
                    className="ml-auto font-medium text-brand-700 hover:underline"
                  >
                    {p.invoiceNo ? "Sửa" : "Thêm hoá đơn"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setRemoving(p)}
                    className="text-slate-400 hover:text-rose-600"
                  >
                    Xoá
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {dialog && <PaymentDialog customer={c} payment={dialog.payment} onClose={() => setDialog(null)} />}
      {removing && (
        <Confirm
          title="Xoá đợt thanh toán?"
          confirmLabel="Xoá"
          onConfirm={() => {
            actions.removePayment(c.id, removing.id);
            toast("Đã xoá đợt thanh toán");
          }}
          onClose={() => setRemoving(null)}
        >
          Đợt <b className="text-slate-900">{money(removing.amount)}</b> ngày {fmt(removing.date)} sẽ bị xoá và không khôi phục được.
        </Confirm>
      )}
    </div>
  );
}
