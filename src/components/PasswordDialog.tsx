"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { Button, Field, INPUT, Modal } from "./ui";

const MIN_LENGTH = 8;

// Lets the signed-in user change their own password.
export default function PasswordDialog({ onClose }: { onClose: () => void }) {
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const save = async () => {
    if (password.length < MIN_LENGTH) return setError(`Mật khẩu cần ít nhất ${MIN_LENGTH} ký tự.`);
    if (password !== again) return setError("Hai lần nhập chưa giống nhau.");
    setBusy(true);
    const { error: failed } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (failed) return setError("Không đổi được mật khẩu. Thử mật khẩu khác hoặc đăng nhập lại.");
    setDone(true);
  };

  return (
    <Modal
      title="Đổi mật khẩu"
      onClose={onClose}
      footer={
        done ? (
          <Button variant="primary" onClick={onClose}>
            Xong
          </Button>
        ) : (
          <>
            <Button onClick={onClose}>Huỷ</Button>
            <Button variant="primary" onClick={save} disabled={busy}>
              Lưu
            </Button>
          </>
        )
      }
    >
      {done ? (
        <p className="text-sm text-slate-700">Đã đổi mật khẩu. Lần sau bạn đăng nhập bằng mật khẩu mới.</p>
      ) : (
        <>
          <Field label="Mật khẩu mới" hint={`Ít nhất ${MIN_LENGTH} ký tự`}>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              autoFocus
              className={INPUT}
            />
          </Field>
          <Field label="Nhập lại mật khẩu mới" error={error || undefined}>
            <input type="password" value={again} onChange={(e) => setAgain(e.target.value)} autoComplete="new-password" className={INPUT} />
          </Field>
        </>
      )}
    </Modal>
  );
}
