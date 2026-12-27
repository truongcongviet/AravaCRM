"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ENGLISH_LEVELS, NEEDS_BASIC_LEVEL } from "@/lib/catalog";
import { todayISO } from "@/lib/dates";
import { enrollable } from "@/lib/english";
import { isManager } from "@/lib/staff";
import { actions, useDb } from "@/lib/store";
import { matches } from "@/lib/text";
import type { Student } from "@/lib/types";
import { Button, Field, INPUT, LinkButton, Modal, SearchInput, Select, cx, toast } from "./ui";

// Registers one of the user's customers for English, or corrects the
// registration of `student`. Students are always customers, so someone new is
// added as a customer first.
export default function EnrollDialog({ student, onClose }: { student?: Student; onClose: () => void }) {
  const db = useDb();
  const router = useRouter();
  const today = todayISO();
  const customers = db && !student ? enrollable(db).sort((a, b) => a.name.localeCompare(b.name, "vi")) : [];
  const [query, setQuery] = useState("");
  const [id, setId] = useState(student?.id ?? "");
  const [date, setDate] = useState(student?.englishDate ?? today);
  const [level, setLevel] = useState(student?.englishLevel ?? "");
  const [showError, setShowError] = useState(false);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!id || !date || !level) {
      setShowError(true);
      return;
    }
    setSaving(true);
    await actions.enrollEnglish(id, date, level);
    toast(student ? "Đã lưu thay đổi" : "Đã thêm học viên");
    onClose();
    if (!student) router.push(`/tieng-anh/${id}`);
  };

  if (!student && !customers.length) {
    return (
      <Modal
        title="Thêm học viên"
        onClose={onClose}
        footer={
          <>
            <Button onClick={onClose}>Đóng</Button>
            <LinkButton href="/khach-hang/moi" variant="primary">
              + Thêm khách hàng
            </LinkButton>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          Bạn không còn khách hàng nào chưa đăng ký học tiếng Anh. Học viên mới cần được thêm vào danh sách khách hàng trước.
        </p>
      </Modal>
    );
  }

  const showStaff = isManager(db?.currentStaff ?? "");
  const found = customers.filter((c) => matches(query, c.name, c.code));
  const chosen = customers.find((c) => c.id === id);

  return (
    <Modal
      title={student ? "Sửa đăng ký học" : "Thêm học viên"}
      subtitle={student ? `${student.name} · ${student.code}` : "Chọn khách hàng đăng ký học tiếng Anh."}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Huỷ</Button>
          <Button variant="primary" onClick={save} disabled={saving}>
            Lưu
          </Button>
        </>
      }
    >
      {!student && (
        <div>
          <div className="mb-1 text-sm font-medium text-slate-700">
            Khách hàng <span className="text-rose-600">*</span>
          </div>
          {chosen ? (
            <div className="flex items-center justify-between gap-3 rounded-lg bg-brand-50 px-3 py-2 ring-1 ring-inset ring-brand-300">
              <div className="min-w-0">
                <div className="truncate text-sm font-medium text-slate-900">{chosen.name}</div>
                <div className="text-xs text-slate-600">
                  {[chosen.code, chosen.sector, showStaff && `NV ${chosen.staff}`].filter(Boolean).join(" · ")}
                </div>
              </div>
              <button type="button" onClick={() => setId("")} className="shrink-0 text-sm font-medium text-brand-700 hover:underline">
                Đổi
              </button>
            </div>
          ) : (
            <>
              <SearchInput
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm theo tên hoặc mã khách hàng…"
                autoFocus
              />
              <ul
                className={cx(
                  "mt-2 max-h-52 divide-y divide-slate-100 overflow-y-auto rounded-lg ring-1 ring-inset",
                  showError ? "ring-rose-300" : "ring-slate-200",
                )}
              >
                {found.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setId(c.id);
                        // start from the level noted on the customer
                        setLevel(c.englishLevel);
                      }}
                      className="block w-full px-3 py-2 text-left hover:bg-slate-50"
                    >
                      <div className="truncate text-sm font-medium text-slate-900">{c.name}</div>
                      <div className="text-xs text-slate-500">
                        {[c.code, c.sector, showStaff && `NV ${c.staff}`].filter(Boolean).join(" · ")}
                      </div>
                    </button>
                  </li>
                ))}
                {found.length === 0 && <li className="px-3 py-4 text-center text-sm text-slate-500">Không tìm thấy khách hàng phù hợp.</li>}
              </ul>
              {showError ? (
                <p className="mt-1 text-xs text-rose-600">Chọn khách hàng</p>
              ) : (
                <p className="mt-1 text-xs text-slate-500">
                  {customers.length} khách {showStaff ? "" : "bạn phụ trách "}chưa đăng ký học tiếng Anh.
                </p>
              )}
            </>
          )}
        </div>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Ngày đăng ký học" required error={showError && !date ? "Chọn ngày" : undefined}>
          <input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} className={INPUT} />
        </Field>
        <Field label="Trình độ ban đầu" required error={showError && !level ? "Chọn trình độ" : undefined}>
          <Select value={level} onChange={(e) => setLevel(e.target.value)} options={ENGLISH_LEVELS} placeholder="Chọn…" />
        </Field>
      </div>
      <p className="text-xs text-slate-500">
        Học viên «{NEEDS_BASIC_LEVEL}» bắt đầu từ lớp căn bản, các trình độ khác vào thẳng lớp IELTS.
      </p>
    </Modal>
  );
}
