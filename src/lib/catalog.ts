import type { Collection, LeadStatus, Sector, Status, StrKey, TaskStatus } from "./types";

// SSTF tasks go to this person by default; when no such account exists they
// go to the staff member in charge of the customer.
export const DEFAULT_SSTF_ASSIGNEE = "Nhựt";
// What each account role is called on screen.
export const ROLE_LABEL = { manager: "Admin", staff: "Nhân viên" } as const;

export const SECTORS: Sector[] = ["Chăn nuôi", "Trồng trọt"];
export const GENDERS = ["Nam", "Nữ"];
export const SOURCES = ["Giới thiệu", "FB", "Tiktok", "Youtube", "Nhóm tư vấn online"];
export const ENGLISH_LEVELS = ["Mất gốc", "Căn bản", "Khá", "Tốt"];
export const EDUCATION = ["THPT", "Trung cấp", "Cao đẳng", "Đại học", "Thạc sĩ", "Khác"];
export const CARE_METHODS = ["Gọi điện", "Nhắn Zalo", "Gặp trực tiếp", "Email", "Khác"];
export const PARTNERS = ["Workadvice", "DUC", "OneSolution", "Agrosuccess", "Agrilix", "Ab Farm", "Spiras", "Direct Farmer"];
export const VB2_SCHOOLS = [
  "Trung cấp BKMN",
  "Đại học Cần Thơ",
  "Trung cấp Quốc tế Khôi Việt",
  "Trung cấp Nông Lâm Bình Dương",
  "Trung cấp Hồng Hà",
  "Trung cấp Y Dược và Công nghệ Sài Gòn",
  "Trường ĐH-CĐ Chính Quy",
  "Đại Học Đồng Tháp",
  "Cao đẳng Nông nghiệp Nam Bộ",
  "Đại Học Khác",
  "Cao Đẳng Khác",
];
export const FARM_TYPES: { name: string; sector: Sector }[] = [
  { name: "Heo", sector: "Chăn nuôi" },
  { name: "Bò", sector: "Chăn nuôi" },
  { name: "Gà", sector: "Chăn nuôi" },
  { name: "Hoa", sector: "Trồng trọt" },
];

// Service fee (VND) by the year in the customer code and by sector.
export const FEE_SCHEDULE: Record<number, Record<Sector, number>> = {
  2025: { "Chăn nuôi": 21_000_000, "Trồng trọt": 18_000_000 },
  2026: { "Chăn nuôi": 25_000_000, "Trồng trọt": 21_000_000 },
  2027: { "Chăn nuôi": 35_000_000, "Trồng trọt": 25_000_000 },
};

// The fee is due at the end of the month that falls this many days after departure.
export const PAYMENT_DUE_DAYS: Record<Sector, number> = { "Chăn nuôi": 90, "Trồng trọt": 180 };

export const COLLECTION_LABEL: Record<Collection, string> = {
  "": "Chưa nhắc",
  reminded: "Đã nhắc nợ",
  deferred: "Xin chậm trả",
};

export const VISA_MONTHS = 18;
export const MIN_AGE = 18;
export const MAX_AGE = 30; // exclusive

export interface StatusMeta {
  label: string;
  short: string;
  badge: string;
  dot: string;
}

export const STATUS: Record<Status, StatusMeta> = {
  preparing: {
    label: "Đang chuẩn bị hồ sơ",
    short: "Chuẩn bị hồ sơ",
    badge: "bg-amber-50 text-amber-800 ring-amber-200",
    dot: "bg-amber-500",
  },
  sstf: {
    label: "SSTF – Đang chờ trang trại",
    short: "Chờ trang trại",
    badge: "bg-sky-50 text-sky-800 ring-sky-200",
    dot: "bg-sky-500",
  },
  awaiting_visa: {
    label: "Đã có trang trại – chờ kết quả visa",
    short: "Chờ visa",
    badge: "bg-violet-50 text-violet-800 ring-violet-200",
    dot: "bg-violet-500",
  },
  visa: {
    label: "Đã có visa",
    short: "Đã có visa",
    badge: "bg-teal-50 text-teal-800 ring-teal-200",
    dot: "bg-teal-500",
  },
  interning: {
    label: "Đang thực tập tại Đan Mạch",
    short: "Đang thực tập",
    badge: "bg-emerald-50 text-emerald-800 ring-emerald-200",
    dot: "bg-emerald-500",
  },
  finished: {
    label: "Đã kết thúc thực tập",
    short: "Kết thúc",
    badge: "bg-slate-100 text-slate-700 ring-slate-200",
    dot: "bg-slate-400",
  },
  cancelled: {
    label: "Huỷ",
    short: "Huỷ",
    badge: "bg-rose-50 text-rose-800 ring-rose-200",
    dot: "bg-rose-500",
  },
  visa_failed: {
    label: "Rớt visa",
    short: "Rớt visa",
    badge: "bg-rose-50 text-rose-800 ring-rose-200",
    dot: "bg-rose-500",
  },
};

// The normal path a customer walks through, in order.
export const FLOW: Status[] = ["preparing", "sstf", "awaiting_visa", "visa", "interning", "finished"];
export const CLOSED: Status[] = ["cancelled", "visa_failed"];

export const TASK_STATUS: Record<TaskStatus, string> = {
  todo: "Chưa làm",
  doing: "Đang làm",
  done: "Hoàn thành",
};

export const SSTF_TASKS = ["Gửi khoá học tiếng Anh trang trại", "Gửi quy tắc ứng xử", "Sắp xếp lớp tiếng Anh trang trại"];

// Who makes a care call: the staff member in charge of the customer, the
// person looking after customers in Denmark, or the director.
export type CareOwner = "staff" | "denmark" | "director";

// Listed in the order they fall due. `n` is the number stored with the care
// log and must never change; the position in this list is what users see.
export const CARE_SESSIONS: { n: number; label: string; owner: CareOwner; prompt?: string }[] = [
  { n: 1, label: "Sau đăng ký 7 ngày", owner: "staff" },
  { n: 2, label: "Sau đăng ký 2 tháng", owner: "staff" },
  { n: 3, label: "Sau đăng ký 4 tháng", owner: "staff" },
  { n: 4, label: "Sau ký hợp đồng 1 ngày", owner: "staff" },
  { n: 6, label: "Sau xuất cảnh 1 ngày", owner: "denmark" },
  { n: 5, label: "Sau xuất cảnh 7 ngày", owner: "staff" },
  { n: 7, label: "Sau xuất cảnh 1 tháng", owner: "denmark" },
  { n: 8, label: "Sau xuất cảnh 2 tháng", owner: "denmark" },
  { n: 9, label: "Sau xuất cảnh 450 ngày", owner: "director", prompt: "Kế hoạch tương lai" },
];

// The 450-day call about future plans is made by this person.
export const DIRECTOR = "Sơn";

// ---------- consulting ----------

// The consulting sheet keeps its own lists; they differ from the customer ones.
export const LEAD_SOURCES = ["Tiktok", "Facebook", "Giới thiệu", "Youtube"];
export const LEAD_EDUCATION = ["Đại học", "Cao đẳng", "Trung cấp", "THPT"];
export const LEAD_ENGLISH = ["Tốt", "Trung bình", "Yếu", "Mất gốc"];
// The fields on offer depend on the programme.
export const PROGRAMS: Record<string, string[]> = {
  "Đan Mạch": ["Chăn nuôi", "Trồng trọt", "Nhà hàng - Khách sạn"],
  Đức: ["Thực phẩm", "Bán hàng", "Phụ bếp", "Chăn nuôi"],
};
export const LEAD_FIRST_YEAR = 2024;

export const LEAD_STATUS: Record<LeadStatus, { label: string; badge: string; dot: string }> = {
  follow_up: { label: "Cần follow up", badge: "bg-amber-50 text-amber-800 ring-amber-200", dot: "bg-amber-500" },
  won: { label: "Đã chốt", badge: "bg-emerald-50 text-emerald-800 ring-emerald-200", dot: "bg-emerald-500" },
  dropped: { label: "Drop", badge: "bg-slate-100 text-slate-700 ring-slate-200", dot: "bg-slate-400" },
};
export const LEAD_STATUSES: LeadStatus[] = ["follow_up", "won", "dropped"];

// ---------- English classes ----------

export type Stage = "wait_basic" | "basic" | "wait_ielts" | "ielts" | "wait_vn" | "vn" | "wait_foreign" | "foreign" | "done";

const WAITING = "bg-amber-50 text-amber-800 ring-amber-200";
const STUDYING = "bg-sky-50 text-sky-800 ring-sky-200";

// In the order a student goes through them.
export const STAGES: { value: Stage; label: string; short: string; badge: string }[] = [
  { value: "wait_basic", label: "Chờ lớp căn bản (mất gốc)", short: "Chờ căn bản", badge: WAITING },
  { value: "basic", label: "Đang học lớp căn bản", short: "Học căn bản", badge: STUDYING },
  { value: "wait_ielts", label: "Chờ lớp IELTS", short: "Chờ IELTS", badge: WAITING },
  { value: "ielts", label: "Đang học IELTS", short: "Học IELTS", badge: STUDYING },
  { value: "wait_vn", label: "Chờ lớp giao tiếp với GVVN", short: "Chờ GVVN", badge: WAITING },
  { value: "vn", label: "Đang học giao tiếp với GVVN", short: "Học GVVN", badge: STUDYING },
  { value: "wait_foreign", label: "Chờ lớp giao tiếp với GVNN", short: "Chờ GVNN", badge: WAITING },
  { value: "foreign", label: "Đang học với GVNN", short: "Học GVNN", badge: STUDYING },
  { value: "done", label: "Hoàn thành các lớp học", short: "Hoàn thành", badge: "bg-emerald-50 text-emerald-800 ring-emerald-200" },
];

// A student at this level starts with the basic class; everyone else starts with IELTS.
export const NEEDS_BASIC_LEVEL = "Mất gốc";

export const BASIC_TEACHERS = ["Thông"];
export const IELTS_TEACHERS = ["Thông", "Tuấn", "Toàn"];
export const VN_TEACHERS = ["Thư", "Trung", "Lam"];
export const FOREIGN_TEACHERS = ["Jean", "Clay", "Lizzie", "Cley", "Stella"];
export const TEACHERS = [...new Set([...BASIC_TEACHERS, ...IELTS_TEACHERS, ...VN_TEACHERS, ...FOREIGN_TEACHERS])];

export const BASIC_READY = "Sẵn sàng luyện thi IELTS";
export const BASIC_NOT_READY = "Chưa sẵn sàng";
export const BASIC_RESULTS = [BASIC_READY, BASIC_NOT_READY];
export const IELTS_RESULTS = ["Đạt", "Rớt"];
export const VN_CLASS_TYPES = ["Giao tiếp phản xạ", "Giao tiếp theo chủ đề"];

// Reminders: how long after the earlier step the next one is due.
export const IELTS_EXAM_MONTHS = 3; // sit the exam this long after the IELTS class starts
export const VN_AFTER_EXAM_DAYS = 21; // class with a Vietnamese teacher after the exam
export const FOREIGN_AFTER_VN_DAYS = 14; // class with a foreign teacher after the previous one ends

export const FIELD_LABEL: Partial<Record<StrKey, string>> = {
  code: "Mã khách hàng",
  name: "Họ và tên",
  sector: "Lĩnh vực",
  staff: "Nhân viên phụ trách",
  source: "Nguồn khách hàng",
  englishLevel: "English level ban đầu",
  gender: "Giới tính",
  dob: "Ngày sinh",
  zalo: "Số Zalo",
  email: "Email",
  address: "Địa chỉ thường trú",
  cccd: "Số CCCD",
  education: "Trình độ học vấn",
  major: "Chuyên ngành",
  vb2Date: "Ngày ĐK học Văn bằng 2",
  vb2School: "Trường học VB2",
  englishDate: "Ngày ĐK học tiếng Anh",
  programDate: "Ngày ĐK tham gia chương trình",
  expectedReadyDate: "Ngày dự kiến sẵn sàng hồ sơ",
  farmSearchDate: "Ngày đăng ký tìm trang trại",
  partner: "Đối tác tuyển dụng",
  farmDate: "Ngày có trang trại",
  farmType: "Loại trang trại trúng tuyển",
  farmName: "Tên trang trại thực tập",
  contractDate: "Ngày ký hợp đồng dịch vụ",
  contractNo: "Số hợp đồng dịch vụ",
  visaStartDate: "Ngày visa bắt đầu",
  visaEndDate: "Ngày visa kết thúc",
  departureDate: "Ngày xuất cảnh",
  note: "Ghi chú",
  promisedDate: "Hẹn trả ngày",
};
