"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ENGLISH_LEVELS, NEEDS_BASIC_LEVEL } from "@/lib/catalog";
import { todayISO } from "@/lib/dates";
import { enrollable } from "@/lib/english";
import { actions, useDb } from "@/lib/store";
import { Button, Field, INPUT, LinkButton, Modal, Select, toast } from "./ui";

// Registers one of the user's customers for English. Students are always
// customers, so someone new is added as a customer first.
export default function EnrollDialog({ onClose }: { onClose: () => void }) {
  const db = useDb();
  const router = useRouter();
  const today = todayISO();
  const customers = db ? enrollable(db).sort((a, b) => a.name.localeCompare(b.name, "vi")) : [];
  const [id, setId] = useState("");
  const [date, setDate] = useState(today);
  const [level, setLevel] = useState("");
  const [showError, setShowError] = useState(false);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!id || !date || !level) {
      setShowError(true);
      return;
    }
    setSaving(true);
    await actions.enrollEnglish(id, date, level);
    toast("Đã thêm học viên");
    onClose();
    router.push(`/tieng-anh/${id}`);
  };

  if (!customers.length) {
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

  return (
    <Modal
      title="Thêm học viên"
      subtitle="Chọn khách hàng đăng ký học tiếng Anh."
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
      <Field
        label="Khách hàng"
        required
        error={showError && !id ? "Chọn khách hàng" : undefined}
        hint="Chỉ hiện khách bạn phụ trách và chưa đăng ký học tiếng Anh."
      >
        <Select
          value={id}
          onChange={(e) => {
            setId(e.target.value);
            // start from the level noted on the customer
            setLevel(customers.find((c) => c.id === e.target.value)?.englishLevel ?? "");
          }}
          options={customers.map((c) => ({ value: c.id, label: `${c.name} · ${c.code}` }))}
          placeholder="Chọn khách hàng…"
        />
      </Field>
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
