import {
  CARE_SESSIONS,
  CLOSED,
  DEFAULT_SSTF_ASSIGNEE,
  DIRECTOR,
  FEE_SCHEDULE,
  FIELD_LABEL,
  FLOW,
  MAX_AGE,
  MIN_AGE,
  PAYMENT_DUE_DAYS,
  STATUS,
  VISA_MONTHS,
} from "./catalog";
import { addDays, addMonths, diffDays, endOfMonth, fmt, fullYears } from "./dates";
import { denmarkCarer, isActiveStaff, isManager, managerNames } from "./staff";
import type { CareLog, Customer, Db, Status, StrKey } from "./types";

export function blankCustomer(staff: string, today: string): Customer {
  return {
    id: "",
    code: "",
    name: "",
    sector: "Chăn nuôi",
    staff,
    source: "",
    englishLevel: "",
    status: "preparing",
    gender: "",
    dob: "",
    zalo: "",
    email: "",
    address: "",
    cccd: "",
    education: "",
    major: "",
    vb2Date: "",
    vb2School: "",
    englishDate: "",
    programDate: today,
    expectedReadyDate: addMonths(today, 4),
    farmSearchDate: "",
    partner: "",
    farmDate: "",
    farmType: "",
    farmName: "",
    contractDate: "",
    contractNo: "",
    visaStartDate: "",
    visaEndDate: "",
    departureDate: "",
    note: "",
    sstf: {
      wantedFarmType: "",
      wantedDetail: "",
      searchNote: "",
      classShift: "",
      classStart: "",
      tasks: [0, 1, 2].map(() => ({
        assignee: DEFAULT_SSTF_ASSIGNEE,
        status: "todo" as const,
        doneDate: "",
      })),
    },
    careLogs: [],
    feeOverride: null,
    collection: "",
    promisedDate: "",
    payments: [],
    history: [],
    createdAt: today,
  };
}

// ---------- derived values ----------

export function ageAtRegistration(c: Customer): number | null {
  if (!c.dob || !c.programDate || c.dob > c.programDate) return null;
  return fullYears(c.dob, c.programDate);
}

export function ageOutOfRange(c: Customer): boolean {
  const age = ageAtRegistration(c);
  return age !== null && (age < MIN_AGE || age >= MAX_AGE);
}

export const autoVisaEnd = (c: Customer) => (c.visaStartDate ? addMonths(c.visaStartDate, VISA_MONTHS) : "");

// 18 months after the visa starts, unless a different date was entered.
export const visaEnd = (c: Customer) => c.visaEndDate || autoVisaEnd(c);

export const wantedFarmTypes = (c: Customer) =>
  c.sstf.wantedFarmType
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

export const isClosed = (c: Customer) => CLOSED.includes(c.status);

// Position on the normal path. A cancelled / visa-failed customer keeps the
// step they had reached before leaving it.
export function stepOf(c: Customer): number {
  const idx = FLOW.indexOf(c.status);
  if (idx >= 0) return idx;
  const last = [...c.history].reverse().find((h) => h.to === c.status);
  return last?.from ? Math.max(FLOW.indexOf(last.from), 0) : 0;
}

// ---------- status rules ----------

// Fields that must be filled when a customer ENTERS a status.
const STEP_REQUIRED: Partial<Record<Status, StrKey[]>> = {
  sstf: ["farmSearchDate"],
  awaiting_visa: ["partner", "farmDate", "farmType"],
  visa: ["visaStartDate"],
  interning: ["departureDate"],
};

// Optional fields offered in the same dialog because they usually become
// known at that moment.
const STEP_OPTIONAL: Partial<Record<Status, StrKey[]>> = {
  awaiting_visa: ["farmName", "contractDate", "contractNo"],
  visa: ["visaEndDate"],
};

export function requiredUpTo(status: Status): StrKey[] {
  const idx = FLOW.indexOf(status);
  if (idx < 0) return [];
  return FLOW.slice(0, idx + 1).flatMap((s) => STEP_REQUIRED[s] ?? []);
}

export function fieldsForMove(c: Customer, to: Status): { required: StrKey[]; optional: StrKey[] } {
  const own = STEP_REQUIRED[to] ?? [];
  const missingEarlier = requiredUpTo(to).filter((k) => !own.includes(k) && !c[k]);
  return { required: [...missingEarlier, ...own], optional: STEP_OPTIONAL[to] ?? [] };
}

export function nextStatus(c: Customer): Status | null {
  const idx = FLOW.indexOf(c.status);
  return idx >= 0 && idx < FLOW.length - 1 ? FLOW[idx + 1] : null;
}

export function previousStatus(c: Customer): Status | null {
  const idx = FLOW.indexOf(c.status);
  return idx > 0 ? FLOW[idx - 1] : null;
}

// Status to return to when a cancelled / visa-failed file is reopened.
export function reopenStatus(c: Customer): Status | null {
  return isClosed(c) ? FLOW[stepOf(c)] : null;
}

// ---------- customer care ----------

export interface CareSession {
  // number stored with the log
  n: number;
  // number shown to users (position in the schedule)
  no: number;
  label: string;
  // name of the person who makes this call
  owner: string;
  prompt?: string;
  due: string;
  log: CareLog | undefined;
}

const DENMARK_SESSIONS = [6, 7, 8];

export function careSchedule(c: Customer): CareSession[] {
  const dep = c.departureDate;
  const due: Record<number, string> = {
    1: c.programDate ? addDays(c.programDate, 7) : "",
    2: c.programDate ? addMonths(c.programDate, 2) : "",
    3: c.programDate ? addMonths(c.programDate, 4) : "",
    4: c.contractDate ? addDays(c.contractDate, 1) : "",
    5: dep ? addDays(dep, 7) : "",
    6: dep ? addDays(dep, 1) : "",
    7: dep ? addMonths(dep, 1) : "",
    8: dep ? addMonths(dep, 2) : "",
    9: dep ? addDays(dep, 450) : "",
  };
  // falls back to the staff member in charge when the special role is vacant
  const owner = {
    staff: c.staff,
    denmark: denmarkCarer() ?? c.staff,
    director: isActiveStaff(DIRECTOR) ? DIRECTOR : c.staff,
  };
  return CARE_SESSIONS.map((s, i) => ({
    n: s.n,
    no: i + 1,
    label: s.label,
    prompt: s.prompt,
    owner: owner[s.owner],
    due: due[s.n],
    log: c.careLogs.find((l) => l.session === s.n),
  }));
}

// Position of a stored session number in the schedule, as shown to users.
export const careNo = (n: number) => CARE_SESSIONS.findIndex((s) => s.n === n) + 1;

export const careDoneCount = (c: Customer) => careSchedule(c).filter((s) => s.log).length;

// Care reminders stop once the customer has left the programme.
export const careStopped = (c: Customer) => isClosed(c) || c.status === "finished";

export function nextCare(c: Customer): CareSession | null {
  const open = careSchedule(c).filter((s) => !s.log && s.due);
  if (!open.length) return null;
  return open.reduce((a, b) => (b.due < a.due ? b : a));
}

export const lastCare = (c: Customer): CareLog | null =>
  c.careLogs.length ? c.careLogs.reduce((a, b) => (b.date > a.date ? b : a)) : null;

export const sstfDoneCount = (c: Customer) => c.sstf.tasks.filter((t) => t.status === "done").length;

// ---------- alerts ("việc cần làm") ----------

export type AlertLevel = "overdue" | "today" | "soon" | "info";

export interface Alert {
  id: string;
  customer: Customer;
  level: AlertLevel;
  title: string;
  detail: string;
  due: string;
  action: "care" | "sstf" | "payment" | "english" | "edit" | "open";
  session?: number;
  owners: string[];
}

const SOON_DAYS = 7;
const VISA_END_NOTICE_DAYS = 30;

export function levelFor(due: string, today: string): AlertLevel | null {
  const d = diffDays(due, today);
  if (d < 0) return "overdue";
  if (d === 0) return "today";
  if (d <= SOON_DAYS) return "soon";
  return null;
}

export function dueText(due: string, today: string): string {
  const d = diffDays(due, today);
  if (d < 0) return `Quá hạn ${-d} ngày (hẹn ${fmt(due)})`;
  if (d === 0) return "Đến hạn hôm nay";
  return `Còn ${d} ngày (hẹn ${fmt(due)})`;
}

export function customerAlerts(c: Customer, today: string): Alert[] {
  const out: Alert[] = [];
  const base = { customer: c, owners: [c.staff] };

  if (!careStopped(c)) {
    // one reminder per person: the earliest call each of them still owes this customer
    const first = new Map<string, CareSession>();
    for (const s of careSchedule(c)) {
      if (s.log || !s.due) continue;
      const current = first.get(s.owner);
      if (!current || s.due < current.due) first.set(s.owner, s);
    }
    for (const s of first.values()) {
      const level = levelFor(s.due, today);
      if (!level) continue;
      out.push({
        ...base,
        id: `${c.id}-care-${s.n}`,
        level,
        title: `Chăm sóc lần ${s.no}: ${s.label.toLowerCase()}`,
        detail: dueText(s.due, today),
        due: s.due,
        action: "care",
        session: s.n,
        owners: [s.owner],
      });
    }
  }

  if (c.status === "preparing" && !c.farmSearchDate && c.expectedReadyDate && c.expectedReadyDate < today) {
    out.push({
      ...base,
      id: `${c.id}-profile`,
      level: "overdue",
      title: "Hồ sơ quá hạn sẵn sàng",
      detail: `Dự kiến sẵn sàng ${fmt(c.expectedReadyDate)}, đã trễ ${diffDays(today, c.expectedReadyDate)} ngày`,
      due: c.expectedReadyDate,
      action: "open",
    });
  }

  if (c.status === "sstf" && c.farmSearchDate && sstfDoneCount(c) < 3) {
    const due = addDays(c.farmSearchDate, 7);
    const open = c.sstf.tasks.filter((t) => t.status !== "done");
    out.push({
      ...base,
      id: `${c.id}-sstf`,
      level: levelFor(due, today) ?? "soon",
      title: `Task SSTF còn ${open.length}/3 việc chưa xong`,
      detail: dueText(due, today),
      due,
      action: "sstf",
      owners: [...new Set([c.staff, ...open.map((t) => t.assignee || c.staff)])],
    });
  }

  if (c.status === "interning") {
    const end = visaEnd(c);
    if (end && diffDays(end, today) <= VISA_END_NOTICE_DAYS) {
      const left = diffDays(end, today);
      out.push({
        ...base,
        id: `${c.id}-visa-end`,
        level: left < 0 ? "overdue" : "soon",
        title: left < 0 ? "Visa đã hết hạn – cập nhật trạng thái" : "Sắp kết thúc thực tập",
        detail: left < 0 ? `Visa kết thúc ${fmt(end)}` : `Visa kết thúc ${fmt(end)}, còn ${left} ngày`,
        due: end,
        action: "open",
      });
    }
  }

  if (hasFee(c)) {
    const due = paymentDue(c);
    const left = remainingOf(c);
    if (!feeOf(c)) {
      out.push({
        ...base,
        id: `${c.id}-nofee`,
        level: "info",
        title: "Chưa có mức phí dịch vụ",
        detail: `Bảng phí chưa có năm ${codeYear(c) ?? "?"} – nhập số tiền cho khách này`,
        due: "",
        action: "payment",
        owners: managerNames(),
      });
    } else if (left > 0 && due && levelFor(due, today)) {
      out.push({
        ...base,
        id: `${c.id}-payment`,
        level: levelFor(due, today) ?? "soon",
        title: `Thu phí dịch vụ: còn ${money(left)}`,
        detail: dueText(due, today),
        due,
        action: "payment",
        owners: managerNames(),
      });
    }
  }

  if (!careStopped(c) || hasFee(c)) {
    const wanted: StrKey[] = careStopped(c) ? [] : ["programDate", "dob", "zalo"];
    if (FLOW.indexOf(c.status) >= FLOW.indexOf("awaiting_visa")) wanted.push("contractDate");
    // needed on the invoice
    if (hasFee(c) && remainingOf(c) > 0) wanted.push("cccd");
    const missing = wanted.filter((k) => !c[k]);
    if (missing.length) {
      out.push({
        ...base,
        id: `${c.id}-missing`,
        level: "info",
        title: "Hồ sơ thiếu thông tin",
        detail: "Chưa có: " + missing.map((k) => FIELD_LABEL[k]).join(", "),
        due: "",
        action: "edit",
      });
    }
  }

  return out;
}

const LEVEL_ORDER: Record<AlertLevel, number> = { overdue: 0, today: 1, soon: 2, info: 3 };

export function sortAlerts(alerts: Alert[]): Alert[] {
  return [...alerts].sort((a, b) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level] || a.due.localeCompare(b.due));
}

export function allAlerts(customers: Customer[], today: string): Alert[] {
  return sortAlerts(customers.flatMap((c) => customerAlerts(c, today)));
}

export const isProfileOverdue = (c: Customer, today: string) => customerAlerts(c, today).some((a) => a.id.endsWith("-profile"));

// One line telling the user what comes next for this customer.
export function nextHint(c: Customer, today: string): { text: string; level: AlertLevel | "none" } {
  const top = sortAlerts(customerAlerts(c, today))[0];
  if (top && top.level !== "info") return { text: `${top.title} · ${top.detail}`, level: top.level };
  switch (c.status) {
    case "preparing":
      return {
        text: c.expectedReadyDate ? `Dự kiến sẵn sàng hồ sơ ${fmt(c.expectedReadyDate)}` : "Chưa có ngày dự kiến sẵn sàng",
        level: "none",
      };
    case "sstf":
      return { text: `Chờ trang trại từ ${fmt(c.farmSearchDate)}`, level: "none" };
    case "awaiting_visa":
      return { text: `Có trại ${fmt(c.farmDate)}, đang chờ visa`, level: "none" };
    case "visa":
      return { text: `Visa từ ${fmt(c.visaStartDate)}, chờ xuất cảnh`, level: "none" };
    case "interning":
      return { text: `Thực tập đến ${fmt(visaEnd(c))}`, level: "none" };
    default:
      return { text: top ? top.detail : STATUS[c.status].label, level: "none" };
  }
}

// ---------- validation ----------

const MILESTONE_ORDER: StrKey[] = ["programDate", "farmSearchDate", "farmDate", "visaStartDate", "departureDate"];

// A milestone date may not be earlier than the milestone before it.
export function chronologyErrors(c: Customer): Partial<Record<StrKey, string>> {
  const errors: Partial<Record<StrKey, string>> = {};
  let prev: StrKey | null = null;
  for (const k of MILESTONE_ORDER) {
    if (!c[k]) continue;
    if (prev && c[k] < c[prev]) {
      errors[k] = `Không thể trước ${FIELD_LABEL[prev]?.toLowerCase()} (${fmt(c[prev])})`;
    }
    prev = k;
  }
  if (c.visaEndDate && c.visaStartDate && c.visaEndDate <= c.visaStartDate) {
    errors.visaEndDate = `Phải sau ngày visa bắt đầu (${fmt(c.visaStartDate)})`;
  }
  return errors;
}

// ---------- permissions ----------

export { isManager };

// Staff see their own customers, plus customers waiting for a farm on whom
// they have an SSTF task to do.
export const canView = (c: Customer, me: string) =>
  isManager(me) ||
  c.staff === me ||
  (c.status === "sstf" && c.sstf.tasks.some((t) => t.assignee === me)) ||
  (c.status === "interning" && denmarkCarer() === me);

export const canEdit = (c: Customer, me: string) => isManager(me) || c.staff === me;
export const canDelete = (_c: Customer, me: string) => isManager(me);

// The Denmark carer may record their own three calls on customers they cannot otherwise edit.
export const canLogCare = (c: Customer, me: string, session: number | null) =>
  canEdit(c, me) || (session !== null && DENMARK_SESSIONS.includes(session) && c.status === "interning" && denmarkCarer() === me);
export const visibleCustomers = (db: Db) => db.customers.filter((c) => canView(c, db.currentStaff));

// ---------- service fee ----------

export const HAS_VISA: Status[] = ["visa", "interning", "finished"];

export const money = (n: number) => `${n.toLocaleString("vi-VN")} đ`;

// A fee is tracked from the moment the customer has a visa.
export const hasFee = (c: Customer) => HAS_VISA.includes(c.status) || c.payments.length > 0;

export function codeYear(c: Customer): number | null {
  if (/^[CT]\d{7}$/i.test(c.code)) return 2000 + Number(c.code.slice(3, 5));
  return c.programDate ? Number(c.programDate.slice(0, 4)) : null;
}

export function scheduleFee(c: Customer): number | null {
  const year = codeYear(c);
  return year !== null && FEE_SCHEDULE[year] ? FEE_SCHEDULE[year][c.sector] : null;
}

export const feeOf = (c: Customer) => c.feeOverride ?? scheduleFee(c) ?? 0;
export const paidOf = (c: Customer) => c.payments.reduce((sum, p) => sum + p.amount, 0);
export const remainingOf = (c: Customer) => Math.max(feeOf(c) - paidOf(c), 0);

export const standardDue = (c: Customer) => (c.departureDate ? endOfMonth(addDays(c.departureDate, PAYMENT_DUE_DAYS[c.sector])) : "");

// A customer who asked to pay later is chased on the date they promised.
export const paymentDue = (c: Customer) => (c.collection === "deferred" && c.promisedDate ? c.promisedDate : standardDue(c));

export const isPaymentOverdue = (c: Customer, today: string) => {
  const due = paymentDue(c);
  return hasFee(c) && remainingOf(c) > 0 && due !== "" && due < today;
};

export type PayState = "nofee" | "paid" | "deferred" | "reminded" | "partial" | "unpaid";

export function payState(c: Customer): PayState {
  if (!feeOf(c)) return "nofee";
  if (remainingOf(c) === 0) return "paid";
  if (c.collection) return c.collection;
  return paidOf(c) > 0 ? "partial" : "unpaid";
}

export const PAY_STATE: Record<PayState, { label: string; badge: string }> = {
  nofee: { label: "Chưa có mức phí", badge: "bg-slate-100 text-slate-700 ring-slate-200" },
  paid: { label: "Đã thu đủ", badge: "bg-emerald-50 text-emerald-800 ring-emerald-200" },
  deferred: { label: "Xin chậm trả", badge: "bg-violet-50 text-violet-800 ring-violet-200" },
  reminded: { label: "Đã nhắc nợ", badge: "bg-sky-50 text-sky-800 ring-sky-200" },
  partial: { label: "Đã thu một phần", badge: "bg-amber-50 text-amber-800 ring-amber-200" },
  unpaid: { label: "Chưa thanh toán", badge: "bg-amber-50 text-amber-800 ring-amber-200" },
};

export function invoiceText(c: Customer): string {
  return [
    `Họ và tên: ${c.name}`,
    `Địa chỉ: ${c.address}`,
    `Số CCCD: ${c.cccd}`,
    `Số tiền: ${feeOf(c).toLocaleString("vi-VN")} đồng`,
    `Nội dung: Phí dịch vụ visa Đan Mạch theo hợp đồng số ${c.contractNo} ngày ${c.contractDate ? fmt(c.contractDate) : ""}`,
    "Hình thức: Chuyển khoản",
  ].join("\n");
}
