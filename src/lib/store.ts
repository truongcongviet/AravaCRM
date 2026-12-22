"use client";

import { useSyncExternalStore } from "react";
import { DEFAULT_SSTF_ASSIGNEE } from "./catalog";
import { todayISO } from "./dates";
import { setStaff, staffId, staffName } from "./staff";
import { supabase } from "./supabase";
import type {
  CareLog,
  Collection,
  Customer,
  Db,
  EnglishClass,
  EnglishKey,
  Lead,
  LeadStatus,
  Payment,
  Sstf,
  SstfTask,
  Staff,
  Status,
  StrKey,
  Student,
} from "./types";

// Data layer. Everything the signed-in user may see is loaded once and kept in
// memory; each action updates that copy immediately and then writes to
// Supabase. If a write fails the copy is reloaded so the screen never shows
// something the database did not accept.

export type Phase = "loading" | "signed_out" | "blocked" | "ready";

interface State {
  phase: Phase;
  db: Db | null;
  error: string;
}

let state: State = { phase: "loading", db: null, error: "" };
const SERVER_STATE: State = state;
const listeners = new Set<() => void>();
let started = false;

function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!started) {
    started = true;
    supabase.auth.onAuthStateChange((event, session) => {
      if (!session) set({ phase: "signed_out", db: null });
      // token refreshes fire this too; only (re)load when someone signs in
      else if (event === "INITIAL_SESSION" || event === "SIGNED_IN") {
        if (state.phase !== "ready") set({ phase: "loading" });
        // the auth callback must not await other Supabase calls
        setTimeout(() => void load(session.user.id), 0);
      }
    });
  }
  return () => {
    listeners.delete(listener);
  };
}

export function useAuth(): { phase: Phase; error: string } {
  const s = useSyncExternalStore(
    subscribe,
    () => state,
    () => SERVER_STATE,
  );
  return { phase: s.phase, error: s.error };
}

// null until the user is signed in and the data has arrived
export function useDb(): Db | null {
  return useSyncExternalStore(
    subscribe,
    () => state.db,
    () => null,
  );
}

// ---------- rows ↔ app objects ----------

type Row = Record<string, unknown>;

const TEXT: [StrKey, string][] = [
  ["code", "code"],
  ["name", "name"],
  ["sector", "sector"],
  ["status", "status"],
  ["source", "source"],
  ["englishLevel", "english_level"],
  ["gender", "gender"],
  ["zalo", "zalo"],
  ["email", "email"],
  ["address", "address"],
  ["cccd", "cccd"],
  ["education", "education"],
  ["major", "major"],
  ["vb2School", "vb2_school"],
  ["partner", "partner"],
  ["farmType", "farm_type"],
  ["farmName", "farm_name"],
  ["contractNo", "contract_no"],
  ["note", "note"],
];

const DATES: [StrKey, string][] = [
  ["dob", "dob"],
  ["vb2Date", "vb2_date"],
  ["englishDate", "english_date"],
  ["programDate", "program_date"],
  ["expectedReadyDate", "expected_ready_date"],
  ["farmSearchDate", "farm_search_date"],
  ["farmDate", "farm_date"],
  ["contractDate", "contract_date"],
  ["visaStartDate", "visa_start_date"],
  ["visaEndDate", "visa_end_date"],
  ["departureDate", "departure_date"],
];

const str = (v: unknown) => (v == null ? "" : String(v));
const dateOrNull = (v: string | undefined) => v || null;

// Only the fields present in `c` are written, so this serves inserts and partial updates.
function toRow(c: Partial<Customer>): Row {
  const row: Row = {};
  for (const [k, col] of TEXT) if (c[k] !== undefined) row[col] = c[k];
  for (const [k, col] of DATES) if (c[k] !== undefined) row[col] = dateOrNull(c[k]);
  if (c.staff !== undefined) row.staff_id = staffId(c.staff);
  if (c.sstf) {
    row.wanted_farm_type = c.sstf.wantedFarmType;
    row.wanted_detail = c.sstf.wantedDetail;
    row.farm_search_note = c.sstf.searchNote;
  }
  return row;
}

function fromRow(r: Row): Customer {
  const tasks = [...((r.sstf_tasks as Row[]) ?? [])].sort((a, b) => Number(a.idx) - Number(b.idx));
  // a to-one embed arrives as an object, older PostgREST versions send a list
  const fee = (Array.isArray(r.customer_fees) ? r.customer_fees[0] : r.customer_fees) as Row | null | undefined;
  const c = {
    id: str(r.id),
    staff: staffName(str(r.staff_id)),
    createdAt: str(r.created_at).slice(0, 10),
    sstf: {
      wantedFarmType: str(r.wanted_farm_type),
      wantedDetail: str(r.wanted_detail),
      searchNote: str(r.farm_search_note),
      classShift: str(tasks[2]?.class_shift),
      classStart: str(tasks[2]?.class_start),
      tasks: [0, 1, 2].map((i): SstfTask => {
        const t = tasks.find((x) => Number(x.idx) === i);
        return {
          assignee: staffName(str(t?.assignee_id)),
          status: (t?.status as SstfTask["status"]) ?? "todo",
          doneDate: str(t?.done_date),
        };
      }),
    },
    careLogs: ((r.care_logs as Row[]) ?? []).map((l): CareLog => ({
      id: str(l.id),
      date: str(l.date),
      method: str(l.method),
      content: str(l.content),
      staff: staffName(str(l.staff_id)),
      session: l.session == null ? null : Number(l.session),
    })),
    history: [...((r.status_history as Row[]) ?? [])]
      .sort((a, b) => str(a.created_at).localeCompare(str(b.created_at)))
      .map((h) => ({
        date: str(h.date),
        from: (h.from_status as Status | null) ?? null,
        to: h.to_status as Status,
        by: staffName(str(h.by_id)),
        note: str(h.note),
      })),
    feeOverride: fee?.fee_override == null ? null : Number(fee.fee_override),
    collection: (str(fee?.collection) as Collection) || "",
    promisedDate: str(fee?.promised_date),
    payments: ((r.payments as Row[]) ?? []).map((p): Payment => ({
      id: str(p.id),
      date: str(p.date),
      amount: Number(p.amount),
      invoiceNo: str(p.invoice_no),
      invoiceDate: str(p.invoice_date),
      note: str(p.note),
      by: staffName(str(p.by_id)),
    })),
  } as Customer;
  for (const [k, col] of [...TEXT, ...DATES]) (c as unknown as Row)[k] = str(r[col]);
  return c;
}

function leadFromRow(r: Row): Lead {
  return {
    id: str(r.id),
    staff: staffName(str(r.staff_id)),
    date: str(r.consulted_on),
    name: str(r.name),
    phone: str(r.phone),
    gender: str(r.gender),
    source: str(r.source),
    education: str(r.education),
    englishLevel: str(r.english_level),
    program: str(r.program),
    field: str(r.field),
    status: (r.status as LeadStatus) ?? "follow_up",
    note: str(r.note),
    followUp: str(r.follow_up),
  };
}

function leadToRow(l: Omit<Lead, "id">): Row {
  return {
    staff_id: staffId(l.staff),
    consulted_on: l.date,
    name: l.name,
    phone: l.phone,
    gender: l.gender,
    source: l.source,
    education: l.education,
    english_level: l.englishLevel,
    program: l.program,
    field: l.field,
    status: l.status,
    note: l.note,
    follow_up: l.followUp,
  };
}

const ENGLISH_DATES: EnglishKey[] = [
  "basicStart",
  "basicEnd",
  "ieltsStart",
  "ieltsEnd",
  "ieltsExamDate",
  "vnStart",
  "vnEnd",
  "foreignStart",
  "foreignEnd",
];
const ENGLISH_SCORES: EnglishKey[] = ["ieltsScore", "ieltsListening", "ieltsSpeaking", "ieltsReading", "ieltsWriting"];
const ENGLISH_TEXT: EnglishKey[] = [
  "basicTeacher",
  "basicResult",
  "basicReview",
  "ieltsClass",
  "ieltsTeacher",
  "ieltsReview",
  "ieltsResult",
  "vnType",
  "vnTeacher",
  "vnReview",
  "vnNote",
  "foreignTeacher",
  "foreignReview",
  "foreignNote",
];
const ENGLISH_KEYS = [...ENGLISH_DATES, ...ENGLISH_SCORES, ...ENGLISH_TEXT];
// basicStart → basic_start
const column = (k: string) => k.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`);

function englishToRow(patch: Partial<EnglishClass>): Row {
  const row: Row = {};
  if (patch.tuitionPaid !== undefined) row.tuition_paid = patch.tuitionPaid;
  for (const k of ENGLISH_DATES) if (patch[k] !== undefined) row[column(k)] = dateOrNull(patch[k]);
  for (const k of ENGLISH_SCORES) if (patch[k] !== undefined) row[column(k)] = patch[k] === "" ? null : Number(patch[k]);
  for (const k of ENGLISH_TEXT) if (patch[k] !== undefined) row[column(k)] = patch[k];
  return row;
}

// The roster says who studies English; the class row (if any) holds the details.
function studentsFrom(roster: Row[], classes: Row[]): Student[] {
  const byCustomer = new Map(classes.map((r) => [str(r.customer_id), r]));
  return roster
    .map((r) => {
      const e = byCustomer.get(str(r.id));
      const s = {
        id: str(r.id),
        code: str(r.code),
        name: str(r.name),
        sector: str(r.sector),
        staff: staffName(str(r.staff_id)),
        englishDate: str(r.english_date),
        englishLevel: str(r.english_level),
        tuitionPaid: Boolean(e?.tuition_paid),
      } as Student;
      for (const k of ENGLISH_KEYS) s[k] = str(e?.[column(k)]);
      return s;
    })
    .sort((a, b) => a.name.localeCompare(b.name, "vi"));
}

const fetchEnglish = () => Promise.all([supabase.rpc("english_roster"), supabase.from("english_classes").select("*")]);

// The roster follows the customers: call this after a change that may add or remove a student.
async function refreshStudents() {
  const [roster, classes] = await fetchEnglish();
  if (roster.error || classes.error || !state.db) return;
  set({ db: { ...state.db, students: studentsFrom(roster.data as Row[], classes.data as Row[]) } });
}

async function load(userId: string) {
  const [profiles, customers, leads, [roster, classes]] = await Promise.all([
    supabase.from("profiles").select("id, name, email, phone, role, active, denmark_care").order("created_at"),
    supabase
      .from("customers")
      .select("*, sstf_tasks(*), care_logs(*), status_history(*), customer_fees(*), payments(*)")
      .order("created_at"),
    supabase.from("leads").select("*").order("consulted_on", { ascending: false }).order("created_at", { ascending: false }),
    fetchEnglish(),
  ]);
  if (profiles.error || customers.error || leads.error || roster.error || classes.error) {
    set({ error: "Không tải được dữ liệu. Kiểm tra mạng rồi tải lại trang." });
    return;
  }
  const staff = (profiles.data as Row[]).map((p): Staff => ({
    id: str(p.id),
    name: str(p.name),
    email: str(p.email),
    phone: str(p.phone),
    role: p.role === "manager" ? "manager" : "staff",
    active: Boolean(p.active),
    denmarkCare: Boolean(p.denmark_care),
  }));
  const me = staff.find((s) => s.id === userId && s.active);
  // signed in but no usable account: nothing is readable, show a message instead
  if (!me) {
    set({ phase: "blocked", db: null });
    return;
  }
  setStaff(staff);
  set({
    phase: "ready",
    db: {
      customers: (customers.data as Row[]).map(fromRow),
      leads: (leads.data as Row[]).map(leadFromRow),
      students: studentsFrom(roster.data as Row[], classes.data as Row[]),
      currentStaff: me.name,
      staff,
    },
  });
}

async function reload() {
  const { data } = await supabase.auth.getSession();
  if (data.session) await load(data.session.user.id);
}

// ---------- writing ----------

type Result = PromiseLike<{ error: { message: string; code?: string } | null }>;

function patchLocal(id: string, fn: (c: Customer) => Customer) {
  if (!state.db) return;
  set({ db: { ...state.db, customers: state.db.customers.map((c) => (c.id === id ? fn(c) : c)) } });
}

// Runs the database writes behind a change that is already on screen.
async function commit(...writes: Result[]) {
  const results = await Promise.all(writes);
  if (results.some((r) => r.error)) {
    await reload();
    set({ error: "Không lưu được thay đổi vừa rồi. Dữ liệu đã được tải lại, bạn thử lại nhé." });
  }
}

const me = () => state.db?.currentStaff ?? "";
const DUPLICATE = "23505";

export type SaveResult = { id: string } | { error: "duplicate" | "failed" };

export const actions = {
  clearError() {
    set({ error: "" });
  },

  reload,

  async signOut() {
    await supabase.auth.signOut();
  },

  // Asks the database for the next free code (it can see every customer, the user may not).
  async nextCode(sector: string, date: string): Promise<string> {
    const { data } = await supabase.rpc("next_customer_code", { p_sector: sector, p_date: date });
    return typeof data === "string" ? data : "";
  },

  async addCustomer(c: Customer): Promise<SaveResult> {
    const id = crypto.randomUUID();
    const { error } = await supabase.from("customers").insert({ ...toRow(c), id });
    if (error) return { error: error.code === DUPLICATE ? "duplicate" : "failed" };

    const assignee = staffId(DEFAULT_SSTF_ASSIGNEE) ?? staffId(c.staff);
    await commit(
      supabase.from("sstf_tasks").insert([0, 1, 2].map((idx) => ({ customer_id: id, idx, assignee_id: assignee }))),
      supabase
        .from("status_history")
        .insert({ customer_id: id, date: todayISO(), from_status: null, to_status: c.status, by_id: staffId(me()), note: "Tạo hồ sơ" }),
    );
    await reload();
    return { id };
  },

  async saveCustomer(c: Customer): Promise<SaveResult> {
    const { error } = await supabase.from("customers").update(toRow(c)).eq("id", c.id);
    if (error) return { error: error.code === DUPLICATE ? "duplicate" : "failed" };
    patchLocal(c.id, () => c);
    void refreshStudents();
    return { id: c.id };
  },

  removeCustomer(id: string) {
    if (state.db) {
      set({
        db: {
          ...state.db,
          customers: state.db.customers.filter((c) => c.id !== id),
          students: state.db.students.filter((s) => s.id !== id),
        },
      });
    }
    void commit(supabase.from("customers").delete().eq("id", id));
  },

  changeStatus(id: string, to: Status, patch: Partial<Customer>, note: string) {
    const from = state.db?.customers.find((c) => c.id === id)?.status ?? null;
    const date = todayISO();
    patchLocal(id, (c) => ({ ...c, ...patch, status: to, history: [...c.history, { date, from, to, by: me(), note }] }));
    // a cancelled customer leaves the English roster, a reopened one returns to it
    void commit(
      supabase
        .from("customers")
        .update({ ...toRow(patch), status: to })
        .eq("id", id),
      supabase.from("status_history").insert({ customer_id: id, date, from_status: from, to_status: to, by_id: staffId(me()), note }),
    ).then(refreshStudents);
  },

  addCareLog(id: string, log: Omit<CareLog, "id">) {
    const logId = crypto.randomUUID();
    patchLocal(id, (c) => ({ ...c, careLogs: [...c.careLogs, { ...log, id: logId }] }));
    void commit(
      supabase.from("care_logs").insert({
        id: logId,
        customer_id: id,
        date: log.date,
        method: log.method,
        content: log.content,
        staff_id: staffId(log.staff),
        session: log.session,
      }),
    );
  },

  removeCareLog(id: string, logId: string) {
    patchLocal(id, (c) => ({ ...c, careLogs: c.careLogs.filter((l) => l.id !== logId) }));
    void commit(supabase.from("care_logs").delete().eq("id", logId));
  },

  patchSstf(id: string, patch: Partial<Sstf>) {
    patchLocal(id, (c) => ({ ...c, sstf: { ...c.sstf, ...patch } }));
    const writes: Result[] = [];
    const wishes: Row = {};
    if (patch.wantedFarmType !== undefined) wishes.wanted_farm_type = patch.wantedFarmType;
    if (patch.wantedDetail !== undefined) wishes.wanted_detail = patch.wantedDetail;
    if (patch.searchNote !== undefined) wishes.farm_search_note = patch.searchNote;
    if (Object.keys(wishes).length) writes.push(supabase.from("customers").update(wishes).eq("id", id));
    // class details belong to the third task, so its assignee can fill them in
    const lesson: Row = {};
    if (patch.classShift !== undefined) lesson.class_shift = patch.classShift;
    if (patch.classStart !== undefined) lesson.class_start = dateOrNull(patch.classStart);
    if (Object.keys(lesson).length) writes.push(supabase.from("sstf_tasks").update(lesson).eq("customer_id", id).eq("idx", 2));
    void commit(...writes);
  },

  setTask(id: string, index: number, patch: Partial<SstfTask>) {
    patchLocal(id, (c) => ({
      ...c,
      sstf: { ...c.sstf, tasks: c.sstf.tasks.map((t, i) => (i === index ? { ...t, ...patch } : t)) },
    }));
    const row: Row = {};
    if (patch.assignee !== undefined) row.assignee_id = staffId(patch.assignee);
    if (patch.status !== undefined) row.status = patch.status;
    if (patch.doneDate !== undefined) row.done_date = dateOrNull(patch.doneDate);
    void commit(supabase.from("sstf_tasks").update(row).eq("customer_id", id).eq("idx", index));
  },

  addPayment(id: string, payment: Omit<Payment, "id" | "by">) {
    const paymentId = crypto.randomUUID();
    patchLocal(id, (c) => ({ ...c, payments: [...c.payments, { ...payment, id: paymentId, by: me() }] }));
    void commit(
      supabase.from("payments").insert({
        id: paymentId,
        customer_id: id,
        date: payment.date,
        amount: payment.amount,
        invoice_no: payment.invoiceNo,
        invoice_date: dateOrNull(payment.invoiceDate),
        note: payment.note,
        by_id: staffId(me()),
      }),
    );
  },

  updatePayment(id: string, paymentId: string, patch: Omit<Payment, "id" | "by">) {
    patchLocal(id, (c) => ({ ...c, payments: c.payments.map((p) => (p.id === paymentId ? { ...p, ...patch } : p)) }));
    void commit(
      supabase
        .from("payments")
        .update({
          date: patch.date,
          amount: patch.amount,
          invoice_no: patch.invoiceNo,
          invoice_date: dateOrNull(patch.invoiceDate),
          note: patch.note,
        })
        .eq("id", paymentId),
    );
  },

  removePayment(id: string, paymentId: string) {
    patchLocal(id, (c) => ({ ...c, payments: c.payments.filter((p) => p.id !== paymentId) }));
    void commit(supabase.from("payments").delete().eq("id", paymentId));
  },

  setCollection(id: string, collection: Collection, promisedDate: string) {
    patchLocal(id, (c) => ({ ...c, collection, promisedDate }));
    void commit(supabase.from("customer_fees").upsert({ customer_id: id, collection, promised_date: dateOrNull(promisedDate) }));
  },

  setFeeOverride(id: string, feeOverride: number | null) {
    patchLocal(id, (c) => ({ ...c, feeOverride }));
    void commit(supabase.from("customer_fees").upsert({ customer_id: id, fee_override: feeOverride }));
  },

  // ---------- consulting ----------

  addLead(lead: Omit<Lead, "id">) {
    if (!state.db) return;
    const id = crypto.randomUUID();
    set({ db: { ...state.db, leads: [{ ...lead, id }, ...state.db.leads] } });
    void commit(supabase.from("leads").insert({ ...leadToRow(lead), id }));
  },

  saveLead(lead: Lead) {
    if (!state.db) return;
    set({ db: { ...state.db, leads: state.db.leads.map((l) => (l.id === lead.id ? lead : l)) } });
    void commit(supabase.from("leads").update(leadToRow(lead)).eq("id", lead.id));
  },

  removeLead(id: string) {
    if (!state.db) return;
    set({ db: { ...state.db, leads: state.db.leads.filter((l) => l.id !== id) } });
    void commit(supabase.from("leads").delete().eq("id", id));
  },

  // ---------- English classes ----------

  // Registering for English is a fact about the customer; the roster is rebuilt from it.
  async enrollEnglish(id: string, englishDate: string, englishLevel: string) {
    patchLocal(id, (c) => ({ ...c, englishDate, englishLevel }));
    await commit(supabase.from("customers").update(toRow({ englishDate, englishLevel })).eq("id", id));
    await refreshStudents();
  },

  saveEnglish(id: string, patch: Partial<EnglishClass>) {
    if (!state.db) return;
    set({ db: { ...state.db, students: state.db.students.map((s) => (s.id === id ? { ...s, ...patch } : s)) } });
    const row = { ...englishToRow(patch), updated_at: new Date().toISOString() };
    // A teacher may update a student's row but not create it, so an upsert
    // (which needs the right to insert) is not an option here.
    const write = async () => {
      const updated = await supabase.from("english_classes").update(row).eq("customer_id", id).select("customer_id");
      if (updated.error || updated.data.length) return updated;
      return supabase.from("english_classes").insert({ ...row, customer_id: id });
    };
    void commit(write());
  },
};
