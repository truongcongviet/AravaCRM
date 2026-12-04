// One-off setup: creates the first accounts so that a manager can sign in and
// manage the rest from the "Nhân viên" page. Safe to re-run: existing names are skipped.
// Usage: node scripts/create-accounts.mjs
import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const env = Object.fromEntries(
  readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split("\n")
    .filter((line) => /^[A-Z_]+=/.test(line))
    .map((line) => [line.slice(0, line.indexOf("=")), line.slice(line.indexOf("=") + 1).trim()]),
);
const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });

// Placeholder e-mails: a manager replaces them with real ones in the app.
const ACCOUNTS = [
  { name: "Sơn", email: "son@arava.test", role: "manager" },
  { name: "Trung", email: "trung@arava.test", role: "manager" },
  { name: "Duyên", email: "duyen@arava.test", role: "manager" },
  { name: "Thư", email: "thu@arava.test", role: "staff" },
  { name: "Nhựt", email: "nhut@arava.test", role: "staff" },
];

const { data: existing, error } = await db.from("profiles").select("name");
if (error) throw new Error(error.message);
const have = new Set(existing.map((p) => p.name));

for (const account of ACCOUNTS) {
  if (have.has(account.name)) {
    console.log(`${account.name}: đã có, bỏ qua`);
    continue;
  }
  const password = randomBytes(9).toString("base64url");
  const created = await db.auth.admin.createUser({ email: account.email, password, email_confirm: true });
  if (created.error) throw new Error(`${account.name}: ${created.error.message}`);
  const inserted = await db.from("profiles").insert({ id: created.data.user.id, ...account });
  if (inserted.error) throw new Error(`${account.name}: ${inserted.error.message}`);
  console.log(`${account.name} (${account.role}): ${account.email} / ${password}`);
}
