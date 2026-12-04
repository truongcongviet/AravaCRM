"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { Button, Field, INPUT } from "./ui";

async function signIn(identifier: string, password: string): Promise<boolean> {
  if (identifier.includes("@")) {
    const { error } = await supabase.auth.signInWithPassword({ email: identifier, password });
    return !error;
  }
  // phone number: the server finds the account and checks the password
  const response = await fetch("/api/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ phone: identifier, password }),
  });
  if (!response.ok) return false;
  const { error } = await supabase.auth.setSession(await response.json());
  return !error;
}

export default function Login() {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim() || !password) {
      setError("Nhập email hoặc số điện thoại và mật khẩu.");
      return;
    }
    setBusy(true);
    setError("");
    const ok = await signIn(identifier.trim(), password).catch(() => false);
    setBusy(false);
    if (!ok) setError("Sai thông tin đăng nhập, hoặc tài khoản đã bị khoá.");
  };

  return (
    <div className="flex min-h-dvh items-center justify-center px-4">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-2xl bg-white p-6 ring-1 ring-slate-200">
        <div>
          <div className="text-xl font-semibold tracking-tight text-emerald-700">ARAVA</div>
          <p className="text-sm text-slate-500">Quản lý khách hàng chương trình Đan Mạch</p>
        </div>
        <Field label="Email hoặc số điện thoại">
          <input
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            autoComplete="username"
            autoCapitalize="none"
            autoFocus
            className={INPUT}
          />
        </Field>
        <Field label="Mật khẩu">
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            className={INPUT}
          />
        </Field>
        {error && (
          <p role="alert" className="text-sm text-rose-600">
            {error}
          </p>
        )}
        <Button variant="primary" type="submit" disabled={busy} className="w-full">
          {busy ? "Đang đăng nhập…" : "Đăng nhập"}
        </Button>
        <p className="text-center text-xs text-slate-500">Quên mật khẩu? Nhờ quản lý đặt lại giúp bạn.</p>
      </form>
    </div>
  );
}
