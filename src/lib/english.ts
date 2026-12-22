import {
  BASIC_NOT_READY,
  BASIC_RESULTS,
  BASIC_TEACHERS,
  FOREIGN_AFTER_VN_DAYS,
  FOREIGN_TEACHERS,
  IELTS_EXAM_MONTHS,
  IELTS_RESULTS,
  IELTS_TEACHERS,
  NEEDS_BASIC_LEVEL,
  STAGES,
  VN_AFTER_EXAM_DAYS,
  VN_CLASS_TYPES,
  VN_TEACHERS,
  type Stage,
} from "./catalog";
import { addDays, addMonths, endOfMonth, fmt } from "./dates";
import { allAlerts, canEdit, canView, dueText, isClosed, levelFor, sortAlerts, visibleCustomers } from "./logic";
import type { Alert, AlertLevel } from "./logic";
import { isManager } from "./staff";
import type { Customer, Db, EnglishClass, EnglishKey, Student } from "./types";

export function blankEnglish(): EnglishClass {
  return {
    tuitionPaid: false,
    basicStart: "",
    basicEnd: "",
    basicTeacher: "",
    basicResult: "",
    basicReview: "",
    ieltsStart: "",
    ieltsEnd: "",
    ieltsClass: "",
    ieltsTeacher: "",
    ieltsReview: "",
    ieltsExamDate: "",
    ieltsScore: "",
    ieltsListening: "",
    ieltsSpeaking: "",
    ieltsReading: "",
    ieltsWriting: "",
    ieltsResult: "",
    vnStart: "",
    vnEnd: "",
    vnType: "",
    vnTeacher: "",
    vnReview: "",
    vnNote: "",
    foreignStart: "",
    foreignEnd: "",
    foreignTeacher: "",
    foreignReview: "",
    foreignNote: "",
  };
}

// ---------- the four classes ----------

export type ClassKind = "basic" | "ielts" | "vn" | "foreign";

export const CLASSES: { kind: ClassKind; title: string; start: EnglishKey; end: EnglishKey; teacher: EnglishKey }[] = [
  { kind: "basic", title: "Lớp căn bản", start: "basicStart", end: "basicEnd", teacher: "basicTeacher" },
  { kind: "ielts", title: "Lớp IELTS", start: "ieltsStart", end: "ieltsEnd", teacher: "ieltsTeacher" },
  { kind: "vn", title: "Lớp giao tiếp với GVVN", start: "vnStart", end: "vnEnd", teacher: "vnTeacher" },
  { kind: "foreign", title: "Lớp giao tiếp với GVNN", start: "foreignStart", end: "foreignEnd", teacher: "foreignTeacher" },
];

// What is filled in for each class. The IELTS class has a second part for the exam.
export interface EnglishField {
  key: EnglishKey;
  label: string;
  type: "date" | "select" | "text" | "textarea" | "score";
  options?: string[];
}

export interface EnglishSection {
  id: string;
  kind: ClassKind;
  // heading inside the card; "" when the card has one part only
  heading: string;
  dialog: string;
  fields: EnglishField[];
}

const REVIEW = "Đánh giá của giáo viên";

export const SECTIONS: EnglishSection[] = [
  {
    id: "basic",
    kind: "basic",
    heading: "",
    dialog: "Lớp căn bản",
    fields: [
      { key: "basicStart", label: "Ngày bắt đầu", type: "date" },
      { key: "basicEnd", label: "Ngày kết thúc", type: "date" },
      { key: "basicTeacher", label: "Giáo viên", type: "select", options: BASIC_TEACHERS },
      { key: "basicResult", label: "Đánh giá kết quả", type: "select", options: BASIC_RESULTS },
      { key: "basicReview", label: REVIEW, type: "textarea" },
    ],
  },
  {
    id: "ielts",
    kind: "ielts",
    heading: "Lớp học",
    dialog: "Lớp IELTS",
    fields: [
      { key: "ieltsStart", label: "Ngày bắt đầu", type: "date" },
      { key: "ieltsEnd", label: "Ngày kết thúc", type: "date" },
      { key: "ieltsClass", label: "Tên lớp", type: "text" },
      { key: "ieltsTeacher", label: "Giáo viên", type: "select", options: IELTS_TEACHERS },
    ],
  },
  {
    id: "exam",
    kind: "ielts",
    heading: "Thi IELTS",
    dialog: "Thi IELTS",
    fields: [
      { key: "ieltsExamDate", label: "Ngày thi", type: "date" },
      { key: "ieltsScore", label: "Điểm số IELTS", type: "score" },
      { key: "ieltsListening", label: "Nghe", type: "score" },
      { key: "ieltsSpeaking", label: "Nói", type: "score" },
      { key: "ieltsReading", label: "Đọc", type: "score" },
      { key: "ieltsWriting", label: "Viết", type: "score" },
      { key: "ieltsReview", label: REVIEW, type: "textarea" },
      { key: "ieltsResult", label: "Đánh giá kết quả", type: "select", options: IELTS_RESULTS },
    ],
  },
  {
    id: "vn",
    kind: "vn",
    heading: "",
    dialog: "Lớp giao tiếp với GVVN",
    fields: [
      { key: "vnStart", label: "Ngày bắt đầu", type: "date" },
      { key: "vnEnd", label: "Ngày kết thúc", type: "date" },
      { key: "vnType", label: "Loại lớp", type: "select", options: VN_CLASS_TYPES },
      { key: "vnTeacher", label: "Giáo viên", type: "select", options: VN_TEACHERS },
      { key: "vnReview", label: REVIEW, type: "textarea" },
      { key: "vnNote", label: "Ghi chú khác", type: "textarea" },
    ],
  },
  {
    id: "foreign",
    kind: "foreign",
    heading: "",
    dialog: "Lớp giao tiếp với GVNN",
    fields: [
      { key: "foreignStart", label: "Ngày bắt đầu", type: "date" },
      { key: "foreignEnd", label: "Ngày kết thúc", type: "date" },
      { key: "foreignTeacher", label: "Giáo viên", type: "select", options: FOREIGN_TEACHERS },
      { key: "foreignReview", label: REVIEW, type: "textarea" },
      { key: "foreignNote", label: "Ghi chú khác", type: "textarea" },
    ],
  },
];

export type ClassState = "none" | "planned" | "running" | "ended";

export const CLASS_STATE: Record<ClassState, { label: string; badge: string }> = {
  none: { label: "Chưa xếp lớp", badge: "bg-slate-100 text-slate-600 ring-slate-200" },
  planned: { label: "Sắp học", badge: "bg-amber-50 text-amber-800 ring-amber-200" },
  running: { label: "Đang học", badge: "bg-sky-50 text-sky-800 ring-sky-200" },
  ended: { label: "Đã kết thúc", badge: "bg-emerald-50 text-emerald-800 ring-emerald-200" },
};

export function classState(s: EnglishClass, kind: ClassKind, today: string): ClassState {
  const c = CLASSES.find((x) => x.kind === kind)!;
  const start = s[c.start];
  const end = s[c.end];
  if (!start) return "none";
  if (start > today) return "planned";
  return end && end < today ? "ended" : "running";
}

// ---------- stage ----------

const started = (date: string, today: string) => date !== "" && date <= today;
const over = (date: string, today: string) => date !== "" && date < today;

// The stage is never entered by hand: it follows from the class dates, looking
// at the furthest class first so a skipped class does not hold a student back.
export function stageOf(s: Student, today: string): Stage {
  if (over(s.foreignEnd, today)) return "done";
  if (started(s.foreignStart, today)) return "foreign";
  if (over(s.vnEnd, today)) return "wait_foreign";
  if (started(s.vnStart, today)) return "vn";
  // the communication classes come after the exam, not after the last lesson
  if (started(s.ieltsExamDate, today)) return "wait_vn";
  if (started(s.ieltsStart, today)) return "ielts";
  if (over(s.basicEnd, today)) return s.basicResult === BASIC_NOT_READY ? "wait_basic" : "wait_ielts";
  if (started(s.basicStart, today)) return "basic";
  return s.englishLevel === NEEDS_BASIC_LEVEL ? "wait_basic" : "wait_ielts";
}

export const stageMeta = (stage: Stage) => STAGES.find((x) => x.value === stage)!;

// Teacher of the class the student is in, or is about to join.
export function teacherOf(s: Student, stage: Stage): string {
  switch (stage) {
    case "wait_basic":
    case "basic":
      return s.basicTeacher;
    case "wait_ielts":
    case "ielts":
      return s.ieltsTeacher;
    case "wait_vn":
    case "vn":
      return s.vnTeacher;
    case "wait_foreign":
    case "foreign":
      return s.foreignTeacher;
    default:
      return "";
  }
}

export const teachersOf = (s: EnglishClass) => [...new Set(CLASSES.map((c) => s[c.teacher]).filter(Boolean))];

// ---------- reminders ----------

// Expected exam day: three months after the IELTS class starts.
export const ieltsExpected = (s: EnglishClass) => (s.ieltsStart ? addMonths(s.ieltsStart, IELTS_EXAM_MONTHS) : "");

// Has not sat the exam although the expected day has passed.
export const examOverdue = (s: EnglishClass, today: string) => {
  const expected = ieltsExpected(s);
  return expected !== "" && expected < today && !started(s.ieltsExamDate, today);
};

interface Reminder {
  key: string;
  title: string;
  due: string;
}

// Each reminder stays open until the step it asks for has been entered.
export function reminders(s: EnglishClass): Reminder[] {
  const out: Reminder[] = [];
  if (s.ieltsStart && !s.ieltsExamDate) out.push({ key: "exam", title: "Đăng ký thi IELTS", due: ieltsExpected(s) });
  if (s.ieltsExamDate && !s.vnStart) {
    out.push({ key: "vn", title: "Xếp lớp giao tiếp với GVVN", due: addDays(s.ieltsExamDate, VN_AFTER_EXAM_DAYS) });
  }
  if (s.vnEnd && !s.foreignStart) {
    out.push({ key: "foreign", title: "Xếp lớp giao tiếp với GVNN", due: addDays(s.vnEnd, FOREIGN_AFTER_VN_DAYS) });
  }
  return out.sort((a, b) => a.due.localeCompare(b.due));
}

// One line telling the user what comes next for this student.
export function nextStep(s: Student, today: string): { text: string; level: AlertLevel | "none" } {
  const stage = stageOf(s, today);
  const open = reminders(s);
  const plain = (text: string) => ({ text, level: "none" as const });
  if (stage === "done") return plain("Đã học xong các lớp");

  // a reminder that is late or due within a week comes before anything else
  const urgent = open[0] && levelFor(open[0].due, today);
  if (urgent) return { text: `${open[0].title} · ${dueText(open[0].due, today)}`, level: urgent };

  const ends = (title: string, end: string) => plain(end ? `${title} kết thúc ${fmt(end)}` : `${title}: chưa có ngày kết thúc`);
  // a class that is already arranged, otherwise the reminder asking to arrange it
  const waiting = (title: string, start: string, key: string) => {
    if (start) return plain(`${title} bắt đầu ${fmt(start)}`);
    const r = open.find((x) => x.key === key);
    return plain(r ? `${r.title} trước ${fmt(r.due)}` : `Xếp ${title.charAt(0).toLowerCase()}${title.slice(1)}`);
  };
  switch (stage) {
    case "wait_basic":
      return waiting("Lớp căn bản", s.basicStart > today ? s.basicStart : "", "");
    case "basic":
      return ends("Lớp căn bản", s.basicEnd);
    case "wait_ielts":
      if (s.basicEnd && !s.basicResult && !s.ieltsStart) return plain("Nhập đánh giá kết quả lớp căn bản");
      return waiting("Lớp IELTS", s.ieltsStart, "");
    case "ielts":
      return s.ieltsExamDate ? plain(`Thi IELTS ngày ${fmt(s.ieltsExamDate)}`) : plain(`Đăng ký thi IELTS trước ${fmt(ieltsExpected(s))}`);
    case "wait_vn":
      return waiting("Lớp giao tiếp GVVN", s.vnStart, "vn");
    case "vn":
      return ends("Lớp giao tiếp GVVN", s.vnEnd);
    case "wait_foreign":
      return waiting("Lớp giao tiếp GVNN", s.foreignStart, "foreign");
    default:
      return ends("Lớp giao tiếp GVNN", s.foreignEnd);
  }
}

// ---------- permissions ----------

// Everyone may look. Class details are filled in by managers, the staff member
// in charge of the customer, and the teachers named on the student's classes.
export const canEditStudent = (s: Student, me: string) => isManager(me) || s.staff === me || teachersOf(s).includes(me);

// Customers the signed-in user may register for English.
export const enrollable = (db: Db): Customer[] => db.customers.filter((c) => !c.englishDate && !isClosed(c) && canEdit(c, db.currentStaff));

// ---------- things to do ----------

// Reminders that are due within a week or late, for the staff member in charge.
export function englishAlerts(db: Db, today: string): Alert[] {
  const out: Alert[] = [];
  for (const s of db.students) {
    const customer = db.customers.find((c) => c.id === s.id);
    if (!customer || !canView(customer, db.currentStaff) || stageOf(s, today) === "done") continue;
    for (const r of reminders(s)) {
      const level = levelFor(r.due, today);
      if (!level) continue;
      out.push({
        id: `${s.id}-english-${r.key}`,
        customer,
        level,
        title: r.title,
        detail: dueText(r.due, today),
        due: r.due,
        action: "english",
        owners: [s.staff],
      });
    }
  }
  return out;
}

// Everything on the "Việc hôm nay" page: customer alerts plus English reminders.
export const todoAlerts = (db: Db, today: string): Alert[] =>
  sortAlerts([...allAlerts(visibleCustomers(db), today), ...englishAlerts(db, today)]);

// ---------- statistics ----------

// Students a teacher has in class at some point during the month ("2026-03").
// A class without an end date counts as running until today.
export function taughtIn(students: Student[], teacher: string, month: string, today: string): number {
  const first = `${month}-01`;
  const last = endOfMonth(first);
  return students.filter((s) =>
    CLASSES.some((c) => {
      const start = s[c.start];
      if (s[c.teacher] !== teacher || !start) return false;
      const end = s[c.end] || (start > today ? start : today);
      return start <= last && end >= first;
    }),
  ).length;
}
