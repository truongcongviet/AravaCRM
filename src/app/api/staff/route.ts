import { admin, normalizePhone, requireManager } from "@/lib/server";

interface Input {
  id?: string;
  name?: string;
  email?: string;
  phone?: string;
  role?: string;
  active?: boolean;
  denmarkCare?: boolean;
  password?: string;
}

const fail = (error: string, status = 400) => Response.json({ error }, { status });
const MIN_PASSWORD = 8;

function clean(body: Input) {
  return {
    name: body.name?.trim(),
    email: body.email?.trim().toLowerCase(),
    phone: body.phone === undefined ? undefined : normalizePhone(body.phone) || null,
    role: body.role === "manager" || body.role === "staff" ? body.role : undefined,
  };
}

// Postgres unique violation → which field clashed
function conflict(message: string) {
  if (message.includes("profiles_name_key")) return "Tên này đã có người dùng";
  if (message.includes("profiles_phone_key")) return "Số điện thoại này đã có người dùng";
  if (message.includes("email") || message.includes("already")) return "Email này đã có người dùng";
  return null;
}

// Create an account (managers only).
export async function POST(request: Request) {
  if (!(await requireManager(request))) return fail("forbidden", 403);
  const body = (await request.json().catch(() => ({}))) as Input;
  const { name, email, phone, role } = clean(body);
  if (!name || !email || !role) return fail("Thiếu tên, email hoặc vai trò");
  if ((body.password ?? "").length < MIN_PASSWORD) return fail(`Mật khẩu cần ít nhất ${MIN_PASSWORD} ký tự`);

  const db = admin();
  const created = await db.auth.admin.createUser({ email, password: body.password, email_confirm: true });
  if (created.error || !created.data.user) return fail(conflict(created.error?.message ?? "") ?? "Không tạo được tài khoản");

  const denmark_care = body.denmarkCare === true;
  if (denmark_care) await db.from("profiles").update({ denmark_care: false }).eq("denmark_care", true);
  const { error } = await db.from("profiles").insert({ id: created.data.user.id, name, email, phone, role, denmark_care });
  if (error) {
    // do not leave a login behind without a profile
    await db.auth.admin.deleteUser(created.data.user.id);
    return fail(conflict(error.message) ?? "Không tạo được tài khoản");
  }
  return Response.json({ id: created.data.user.id });
}

// Change an account: details, role, password, or lock / unlock it (managers only).
export async function PATCH(request: Request) {
  const caller = await requireManager(request);
  if (!caller) return fail("forbidden", 403);
  const body = (await request.json().catch(() => ({}))) as Input;
  if (!body.id) return fail("Thiếu tài khoản");
  const { name, email, phone, role } = clean(body);

  // a manager cannot lock themself out
  if (body.id === caller.id && (body.active === false || role === "staff")) {
    return fail("Bạn không thể tự khoá hoặc tự hạ quyền tài khoản của mình");
  }
  if (body.password !== undefined && body.password.length < MIN_PASSWORD) {
    return fail(`Mật khẩu cần ít nhất ${MIN_PASSWORD} ký tự`);
  }

  const db = admin();
  const login: { email?: string; password?: string; ban_duration?: string } = {};
  if (email) login.email = email;
  if (body.password) login.password = body.password;
  if (body.active !== undefined) login.ban_duration = body.active ? "none" : "876000h";
  if (Object.keys(login).length) {
    const { error } = await db.auth.admin.updateUserById(body.id, { ...login, email_confirm: true });
    if (error) return fail(conflict(error.message) ?? "Không cập nhật được tài khoản");
  }

  const profile: Record<string, unknown> = {};
  if (name) profile.name = name;
  if (email) profile.email = email;
  if (phone !== undefined) profile.phone = phone;
  if (role) profile.role = role;
  if (body.active !== undefined) profile.active = body.active;
  if (body.denmarkCare !== undefined) {
    profile.denmark_care = body.denmarkCare;
    // only one person holds this role
    if (body.denmarkCare) await db.from("profiles").update({ denmark_care: false }).eq("denmark_care", true).neq("id", body.id);
  }
  if (Object.keys(profile).length) {
    const { error } = await db.from("profiles").update(profile).eq("id", body.id);
    if (error) return fail(conflict(error.message) ?? "Không cập nhật được tài khoản");
  }
  return Response.json({ ok: true });
}
