import { admin, anonymous, normalizePhone } from "@/lib/server";

// Sign-in by phone number. Accounts are stored by e-mail, so the phone is
// looked up here on the server; the browser never learns which e-mail belongs
// to a phone number, and a wrong phone or password gives the same answer.
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const phone = normalizePhone(String(body?.phone ?? ""));
  const password = String(body?.password ?? "");
  const denied = Response.json({ error: "invalid" }, { status: 401 });
  if (!phone || !password) return denied;

  const { data: profile } = await admin().from("profiles").select("email").eq("phone", phone).eq("active", true).maybeSingle();
  if (!profile) return denied;

  const { data } = await anonymous().auth.signInWithPassword({ email: profile.email, password });
  if (!data.session) return denied;
  return Response.json({ access_token: data.session.access_token, refresh_token: data.session.refresh_token });
}
