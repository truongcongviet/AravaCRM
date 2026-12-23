"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FLOW, MAX_AGE, MIN_AGE, STATUS } from "@/lib/catalog";
import { addMonths } from "@/lib/dates";
import { ageAtRegistration, ageOutOfRange, chronologyErrors, isManager, requiredUpTo, stepOf, visaEnd, autoVisaEnd } from "@/lib/logic";
import { actions } from "@/lib/store";
import type { Customer, StrKey } from "@/lib/types";
import CustomerField from "./CustomerField";
import { Button, Card } from "./ui";

const ALWAYS_REQUIRED: StrKey[] = ["name", "code", "gender", "staff"];

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <Card className="p-5">
      <h2 className="text-base font-semibold text-slate-900">{title}</h2>
      {hint && <p className="mt-0.5 text-sm text-slate-500">{hint}</p>}
      <div className="mt-4 grid gap-4 sm:grid-cols-2">{children}</div>
    </Card>
  );
}

export default function CustomerForm({ initial, customers, me }: { initial: Customer; customers: Customer[]; me: string }) {
  const router = useRouter();
  const isNew = !initial.id;
  const [c, setC] = useState<Customer>(initial);
  // Until the user types their own value, these two follow the fields they derive from.
  const [codeTouched, setCodeTouched] = useState(!isNew);
  const [readyTouched, setReadyTouched] = useState(!isNew);
  const [showError, setShowError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  // a code the database refused because another customer already has it
  const [takenCode, setTakenCode] = useState("");

  // Next free code for each sector. Only the database knows every code in
  // use, so it hands them out; they are shown so staff know what comes next.
  const [nextCodes, setNextCodes] = useState<{ date: string; C: string; T: string } | null>(null);
  const codeDate = c.programDate || c.createdAt;
  useEffect(() => {
    if (!isNew) return;
    let stale = false;
    Promise.all([actions.nextCode("Chăn nuôi", codeDate), actions.nextCode("Trồng trọt", codeDate)]).then(([C, T]) => {
      if (!stale) setNextCodes({ date: codeDate, C, T });
    });
    return () => {
      stale = true;
    };
  }, [isNew, codeDate]);
  const suggested = nextCodes?.date === codeDate ? (c.sector === "Trồng trọt" ? nextCodes.T : nextCodes.C) : "";

  // What the form shows: the suggested code until the user types their own,
  // and the automatic visa end date until a different one is entered.
  const view: Customer = { ...c, code: codeTouched ? c.code : suggested, visaEndDate: visaEnd(c) };

  const set = (k: StrKey, value: string) => {
    if (k === "code") setCodeTouched(true);
    if (k === "expectedReadyDate") setReadyTouched(true);
    setC((prev) => {
      const next = { ...prev, [k]: value } as Customer;
      if (k === "sector" && next.farmType) next.farmType = "";
      if (k === "programDate" && !readyTouched) next.expectedReadyDate = value ? addMonths(value, 4) : "";
      return next;
    });
  };

  const step = stepOf(c);
  const required = [...ALWAYS_REQUIRED, ...requiredUpTo(FLOW[step])];
  const dateErrors = chronologyErrors(view);
  const code = view.code.trim();
  const duplicate = code !== "" && (code === takenCode || customers.some((x) => x.id !== c.id && x.code.trim() === code));

  const errorFor = (k: StrKey): string | undefined => {
    if (k === "code" && duplicate) return "Mã này đã dùng cho khách khác";
    if (dateErrors[k]) return dateErrors[k];
    if (showError && required.includes(k) && !String(view[k]).trim()) return "Bắt buộc nhập";
    return undefined;
  };

  const f = (k: StrKey, extra: { hint?: React.ReactNode; className?: string } = {}) => (
    <CustomerField key={k} k={k} c={view} onChange={set} required={required.includes(k)} error={errorFor(k)} {...extra} />
  );

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const invalid = duplicate || Object.keys(dateErrors).length > 0 || required.some((k) => !String(view[k]).trim());
    if (invalid) {
      setShowError(true);
      // bring the first problem into view
      requestAnimationFrame(() => document.querySelector("[data-field-error]")?.scrollIntoView({ block: "center", behavior: "smooth" }));
      return;
    }
    // an end date equal to the automatic one is not stored, so it keeps following the start date
    const clean = { ...c, name: c.name.trim(), code, visaEndDate: c.visaEndDate === autoVisaEnd(c) ? "" : c.visaEndDate };
    setSaving(true);
    setSaveError("");
    const result = await (isNew ? actions.addCustomer(clean) : actions.saveCustomer(clean));
    setSaving(false);
    if ("id" in result) {
      router.push(`/khach-hang/${result.id}`);
    } else if (result.error === "duplicate") {
      setTakenCode(code);
      setShowError(true);
    } else {
      setSaveError("Không lưu được. Kiểm tra mạng rồi thử lại.");
    }
  };

  const age = ageAtRegistration(c);

  return (
    <form onSubmit={submit} className="mx-auto max-w-3xl space-y-4" noValidate>
      <Section title="1. Thông tin cá nhân">
        {f("name", { className: "sm:col-span-2" })}
        {f("gender")}
        {f("dob", {
          hint:
            age === null ? undefined : ageOutOfRange(c) ? (
              <span className="text-rose-600">
                {age} tuổi khi đăng ký – ngoài độ tuổi tham gia ({MIN_AGE} đến dưới {MAX_AGE})
              </span>
            ) : (
              `${age} tuổi khi đăng ký chương trình`
            ),
        })}
        {f("zalo")}
        {f("email")}
        {f("cccd")}
        {f("address", { className: "sm:col-span-2" })}
      </Section>

      <Section title="2. Học vấn">
        {f("education")}
        {f("major")}
        {f("englishLevel")}
        {f("englishDate")}
        {f("vb2School")}
        {f("vb2Date")}
      </Section>

      <Section title="3. Đăng ký chương trình">
        {f("sector")}
        {isManager(me) ? (
          f("staff")
        ) : (
          <div>
            <span className="mb-1 block text-sm font-medium text-slate-700">Nhân viên phụ trách</span>
            <div className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700 ring-1 ring-inset ring-slate-200">{c.staff}</div>
          </div>
        )}
        {f("source")}
        {f("programDate")}
        {f("expectedReadyDate", { hint: readyTouched ? undefined : "Tự gợi ý: ngày đăng ký + 4 tháng, sửa được" })}
        {f("code", {
          hint: nextCodes ? (
            <>
              Mã tiếp theo – Chăn nuôi: <b>{nextCodes.C}</b> · Trồng trọt: <b>{nextCodes.T}</b>
            </>
          ) : isNew ? (
            "Đang lấy mã tiếp theo…"
          ) : undefined,
        })}
      </Section>

      {step >= 1 && (
        <Section
          title="4. Các mốc đã đạt"
          hint={`Khách đang ở giai đoạn «${STATUS[c.status].short}». Muốn chuyển giai đoạn, dùng nút ở trang hồ sơ.`}
        >
          {f("farmSearchDate")}
          {step >= 2 && (
            <>
              {f("partner")}
              {f("farmName")}
              {f("farmType")}
              {f("farmDate")}
              {f("contractDate")}
              {f("contractNo")}
            </>
          )}
          {step >= 3 && (
            <>
              {f("visaStartDate")}
              {f("visaEndDate", { hint: c.visaEndDate ? undefined : "Tự tính: ngày bắt đầu + 18 tháng, sửa được" })}
            </>
          )}
          {step >= 4 && f("departureDate")}
        </Section>
      )}

      <Card className="p-5">
        <CustomerField k="note" c={c} onChange={set} />
      </Card>

      <div className="sticky bottom-16 z-10 flex items-center justify-end gap-2 rounded-xl bg-surface/95 p-3 ring-1 ring-slate-200 backdrop-blur lg:bottom-4">
        {(saveError || showError) && (
          <span className="mr-auto text-sm text-rose-600">{saveError || "Còn ô chưa hợp lệ, xem các ô báo đỏ."}</span>
        )}
        <Button onClick={() => router.back()}>Huỷ</Button>
        <Button variant="primary" type="submit" disabled={saving}>
          {saving ? "Đang lưu…" : isNew ? "Tạo hồ sơ" : "Lưu thay đổi"}
        </Button>
      </div>
    </form>
  );
}
