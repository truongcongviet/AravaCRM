"use client";

import { useState } from "react";
import { Avatar, Button, Card, Confirm, Field, INPUT, Loading, Modal, NoAccess, PageHeader, Select, cx, toast } from "@/components/ui";
import { isManager } from "@/lib/logic";
import { actions, useDb } from "@/lib/store";
import { supabase } from "@/lib/supabase";
import type { Staff } from "@/lib/types";

const ROLE_LABEL = { manager: "Quản lý", staff: "Nhân viên" };
const MIN_PASSWORD = 8;

async function send(method: "POST" | "PATCH", body: object): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const response = await fetch("/api/staff", {
    method,
    headers: { "content-type": "application/json", authorization: `Bearer ${data.session?.access_token ?? ""}` },
    body: JSON.stringify(body),
  });
  if (response.ok) return "";
  const { error } = await response.json().catch(() => ({ error: "" }));
  return error === "forbidden" ? "Bạn không có quyền làm việc này." : error || "Có lỗi, thử lại sau.";
}

function StaffDialog({ member, onClose }: { member: Staff | null; onClose: () => void }) {
  const [name, setName] = useState(member?.name ?? "");
  const [email, setEmail] = useState(member?.email ?? "");
  const [phone, setPhone] = useState(member?.phone ?? "");
  const [role, setRole] = useState<Staff["role"]>(member?.role ?? "staff");
  const [denmarkCare, setDenmarkCare] = useState(member?.denmarkCare ?? false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (!name.trim() || !email.trim()) return setError("Nhập tên và email.");
    if (!member && password.length < MIN_PASSWORD) return setError(`Mật khẩu cần ít nhất ${MIN_PASSWORD} ký tự.`);
    if (password && password.length < MIN_PASSWORD) return setError(`Mật khẩu cần ít nhất ${MIN_PASSWORD} ký tự.`);
    setBusy(true);
    const fields = { name, email, phone, role, denmarkCare, ...(password ? { password } : {}) };
    const failed = member ? await send("PATCH", { id: member.id, ...fields }) : await send("POST", fields);
    setBusy(false);
    if (failed) return setError(failed);
    await actions.reload();
    toast(member ? "Đã lưu tài khoản" : `Đã tạo tài khoản cho ${name.trim()}`);
    onClose();
  };

  return (
    <Modal
      title={member ? "Sửa tài khoản" : "Thêm nhân viên"}
      subtitle={member ? member.name : "Nhân viên đăng nhập bằng email hoặc số điện thoại, kèm mật khẩu bạn đặt ở đây."}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Huỷ</Button>
          <Button variant="primary" onClick={save} disabled={busy}>
            {busy ? "Đang lưu…" : "Lưu"}
          </Button>
        </>
      }
    >
      <Field label="Tên hiển thị" required hint="Tên ngắn dùng trong toàn hệ thống, ví dụ: Sơn">
        <input value={name} onChange={(e) => setName(e.target.value)} className={INPUT} autoFocus={!member} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Email" required>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoCapitalize="none" className={INPUT} />
        </Field>
        <Field label="Số điện thoại" hint="Để trống nếu chỉ đăng nhập bằng email">
          <input type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className={INPUT} />
        </Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Vai trò" hint={role === "manager" ? "Xem và sửa mọi khách, xem thanh toán" : "Chỉ làm việc trên khách của mình"}>
          <Select
            value={role}
            onChange={(e) => setRole(e.target.value as Staff["role"])}
            options={[
              { value: "staff", label: ROLE_LABEL.staff },
              { value: "manager", label: ROLE_LABEL.manager },
            ]}
          />
        </Field>
        <Field
          label={member ? "Đặt lại mật khẩu" : "Mật khẩu"}
          required={!member}
          hint={member ? "Để trống nếu không đổi" : `Ít nhất ${MIN_PASSWORD} ký tự`}
        >
          <input type="text" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="off" className={INPUT} />
        </Field>
      </div>
      <label className="flex items-start gap-2 text-sm text-slate-700">
        <input
          type="checkbox"
          checked={denmarkCare}
          onChange={(e) => setDenmarkCare(e.target.checked)}
          className="mt-0.5 h-4 w-4 accent-brand-600"
        />
        <span>
          Chăm sóc khách đang thực tập ở Đan Mạch
          <span className="block text-xs text-slate-500">
            Người này xem được khách đang ở Đan Mạch và nhận 3 lần chăm sóc sau xuất cảnh (1 ngày, 1 tháng, 2 tháng). Chỉ một người giữ vai
            trò này.
          </span>
        </span>
      </label>
      {error && (
        <p role="alert" className="text-sm text-rose-600">
          {error}
        </p>
      )}
    </Modal>
  );
}

export default function StaffPage() {
  const db = useDb();
  const [dialog, setDialog] = useState<{ member: Staff | null } | null>(null);
  const [error, setError] = useState("");
  const [locking, setLocking] = useState<Staff | null>(null);

  if (!db) return <Loading />;
  if (!isManager(db.currentStaff)) return <NoAccess />;

  const setActive = async (member: Staff, active: boolean) => {
    const failed = await send("PATCH", { id: member.id, active });
    setError(failed);
    await actions.reload();
    if (!failed) toast(active ? `Đã mở khoá ${member.name}` : `Đã khoá ${member.name}`);
  };

  return (
    <>
      <PageHeader title="Nhân viên" subtitle="Tạo tài khoản, đổi vai trò, đặt lại mật khẩu hoặc khoá tài khoản khi nhân viên nghỉ.">
        <Button variant="primary" onClick={() => setDialog({ member: null })}>
          + Thêm nhân viên
        </Button>
      </PageHeader>

      {error && (
        <p role="alert" className="mb-3 text-sm text-rose-600">
          {error}
        </p>
      )}

      <Card>
        <ul className="divide-y divide-slate-100">
          {db.staff.map((s) => (
            <li key={s.id} className={cx("flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3", !s.active && "opacity-60")}>
              <Avatar name={s.name} className={s.role === "manager" ? undefined : "bg-slate-100 text-slate-600"} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-slate-900">{s.name}</span>
                  <span
                    className={cx(
                      "rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset",
                      s.role === "manager" ? "bg-brand-50 text-brand-800 ring-brand-200" : "bg-slate-50 text-slate-700 ring-slate-200",
                    )}
                  >
                    {ROLE_LABEL[s.role]}
                  </span>
                  {!s.active && (
                    <span className="rounded-full bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-700 ring-1 ring-inset ring-rose-200">
                      Đã khoá
                    </span>
                  )}
                  {s.name === db.currentStaff && <span className="text-xs text-slate-400">(bạn)</span>}
                  {s.denmarkCare && <span className="text-xs text-slate-500">· chăm sóc khách ở Đan Mạch</span>}
                </div>
                <div className="truncate text-sm text-slate-500">
                  {s.email}
                  {s.phone && ` · ${s.phone}`}
                </div>
              </div>
              <div className="flex gap-2">
                <Button onClick={() => setDialog({ member: s })}>Sửa</Button>
                {s.name !== db.currentStaff && (
                  <Button variant={s.active ? "danger" : "secondary"} onClick={() => (s.active ? setLocking(s) : setActive(s, true))}>
                    {s.active ? "Khoá" : "Mở khoá"}
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </Card>

      {dialog && <StaffDialog member={dialog.member} onClose={() => setDialog(null)} />}
      {locking && (
        <Confirm
          title={`Khoá tài khoản của ${locking.name}?`}
          confirmLabel="Khoá tài khoản"
          onConfirm={() => setActive(locking, false)}
          onClose={() => setLocking(null)}
        >
          Người này sẽ không đăng nhập được nữa. Dữ liệu cũ vẫn giữ nguyên và bạn mở khoá lại được bất cứ lúc nào.
        </Confirm>
      )}
    </>
  );
}
