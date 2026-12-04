import "server-only";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const noSession = { auth: { persistSession: false, autoRefreshToken: false } };

// Full access, bypasses row level security. Never import this from client code.
export const admin = () => createClient(url, process.env.SUPABASE_SECRET_KEY!, noSession);

// Same rights as a visitor who is not signed in; used to check a password.
export const anonymous = () => createClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, noSession);

export const normalizePhone = (s: string) => s.replace(/\D/g, "");

// Resolves the caller from the bearer token and makes sure they are an active manager.
export async function requireManager(request: Request): Promise<{ id: string } | null> {
  const token = request.headers.get("authorization")?.replace(/^Bearer /i, "");
  if (!token) return null;
  const db = admin();
  const { data } = await db.auth.getUser(token);
  if (!data.user) return null;
  const { data: profile } = await db.from("profiles").select("role, active").eq("id", data.user.id).maybeSingle();
  return profile?.active && profile.role === "manager" ? { id: data.user.id } : null;
}
