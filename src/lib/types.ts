export type Status = "preparing" | "sstf" | "awaiting_visa" | "visa" | "interning" | "finished" | "cancelled" | "visa_failed";

export type Sector = "Chăn nuôi" | "Trồng trọt";
export type TaskStatus = "todo" | "doing" | "done";

export interface SstfTask {
  assignee: string;
  status: TaskStatus;
  doneDate: string;
}

export interface Sstf {
  // several farm types, comma separated (e.g. "Heo, Bò")
  wantedFarmType: string;
  wantedDetail: string;
  // running notes while a farm is being looked for
  searchNote: string;
  classShift: string;
  classStart: string;
  tasks: SstfTask[];
}

export interface CareLog {
  id: string;
  date: string;
  method: string;
  content: string;
  staff: string;
  // 1–5 when the log completes a scheduled session, null for an extra contact
  session: number | null;
}

export interface Payment {
  id: string;
  date: string;
  amount: number;
  invoiceNo: string;
  invoiceDate: string;
  note: string;
  by: string;
}

// Debt follow-up state while the fee is not fully paid.
export type Collection = "" | "reminded" | "deferred";

export interface StatusChange {
  date: string;
  from: Status | null;
  to: Status;
  by: string;
  note: string;
}

// All dates are ISO strings (YYYY-MM-DD); "" means not entered yet.
export interface Customer {
  id: string;
  code: string;
  name: string;
  sector: Sector;
  staff: string;
  source: string;
  englishLevel: string;
  status: Status;
  gender: string;
  dob: string;
  zalo: string;
  email: string;
  address: string;
  cccd: string;
  education: string;
  major: string;
  vb2Date: string;
  vb2School: string;
  englishDate: string;
  programDate: string;
  expectedReadyDate: string;
  farmSearchDate: string;
  partner: string;
  farmDate: string;
  farmType: string;
  farmName: string;
  contractDate: string;
  contractNo: string;
  visaStartDate: string;
  // "" = visa start + 18 months
  visaEndDate: string;
  departureDate: string;
  note: string;
  sstf: Sstf;
  careLogs: CareLog[];
  // null = use the fee schedule
  feeOverride: number | null;
  collection: Collection;
  promisedDate: string;
  payments: Payment[];
  history: StatusChange[];
  createdAt: string;
}

export type StrKey = {
  [K in keyof Customer]: Customer[K] extends string ? K : never;
}[keyof Customer];

export interface Staff {
  id: string;
  // makes the care calls to customers who are interning in Denmark
  denmarkCare: boolean;
  name: string;
  email: string;
  phone: string;
  role: "manager" | "staff";
  active: boolean;
}

export interface Db {
  // only the customers the signed-in user is allowed to see
  customers: Customer[];
  // name of the signed-in user
  currentStaff: string;
  staff: Staff[];
}
