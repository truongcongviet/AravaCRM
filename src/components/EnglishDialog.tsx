"use client";

import { useState } from "react";
import { CLASSES, type EnglishSection } from "@/lib/english";
import { actions } from "@/lib/store";
import type { EnglishKey, Student } from "@/lib/types";
import { Button, Field, INPUT, Modal, Select, cx, toast } from "./ui";

type Draft = Partial<Record<EnglishKey, string>>;

// IELTS band scores: 0 to 9 in half steps.
const validScore = (v: string) => v === "" || (Number(v) >= 0 && Number(v) <= 9 && Number.isInteger(Number(v) * 2));

function check(section: EnglishSection, draft: Draft): Draft {
  const errors: Draft = {};
  const { start, end } = CLASSES.find((c) => c.kind === section.kind)!;
  if (section.fields.some((f) => f.key === start)) {
    if (draft[end] && !draft[start]) errors[start] = "Nhập ngày bắt đầu";
    else if (draft[end] && draft[end] < draft[start]!) errors[end] = "Phải sau ngày bắt đầu";
  }
  for (const f of section.fields) {
    if (f.type === "score" && !validScore(draft[f.key] ?? "")) errors[f.key] = "Từ 0 đến 9, bước 0.5";
  }
  return errors;
}

// Edits one part of a student's English record: a class, or the IELTS exam.
export default function EnglishDialog({ student, section, onClose }: { student: Student; section: EnglishSection; onClose: () => void }) {
  const [draft, setDraft] = useState<Draft>(() => Object.fromEntries(section.fields.map((f) => [f.key, student[f.key]])));
  const [showError, setShowError] = useState(false);
  const errors = check(section, draft);
  const set = (key: EnglishKey, value: string) => setDraft((d) => ({ ...d, [key]: value }));

  const save = () => {
    if (Object.keys(errors).length) {
      setShowError(true);
      return;
    }
    actions.saveEnglish(student.id, Object.fromEntries(Object.entries(draft).map(([k, v]) => [k, v.trim()])));
    toast(`Đã lưu ${section.dialog.charAt(0).toLowerCase()}${section.dialog.slice(1)}`);
    onClose();
  };

  return (
    <Modal
      title={section.dialog}
      subtitle={`${student.name} · ${student.code}`}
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
        {section.fields.map((f) => {
          const value = draft[f.key] ?? "";
          const options = f.options ?? [];
          return (
            <Field
              key={f.key}
              label={f.label}
              error={showError ? errors[f.key] : undefined}
              className={cx((f.type === "textarea" || f.type === "text") && "col-span-2")}
            >
              {f.type === "select" ? (
                <Select
                  value={value}
                  onChange={(e) => set(f.key, e.target.value)}
                  // a name that is no longer on the list stays selectable
                  options={value && !options.includes(value) ? [value, ...options] : options}
                  placeholder="Chưa có"
                />
              ) : f.type === "textarea" ? (
                <textarea value={value} onChange={(e) => set(f.key, e.target.value)} rows={3} className={INPUT} />
              ) : f.type === "score" ? (
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={9}
                  step={0.5}
                  value={value}
                  onChange={(e) => set(f.key, e.target.value)}
                  placeholder="0 – 9"
                  className={INPUT}
                />
              ) : (
                <input type={f.type} value={value} onChange={(e) => set(f.key, e.target.value)} className={INPUT} />
              )}
            </Field>
          );
        })}
      </div>
    </Modal>
  );
}
