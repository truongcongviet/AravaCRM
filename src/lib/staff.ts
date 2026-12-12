import type { Staff } from "./types";

// The staff list comes from the database once the user is signed in. Business
// rules refer to people by name, so this keeps the name ↔ account lookup in one place.
let staff: Staff[] = [];

export const setStaff = (list: Staff[]) => {
  staff = list;
};

export const staffNames = () => staff.filter((s) => s.active).map((s) => s.name);
export const managerNames = () => staff.filter((s) => s.active && s.role === "manager").map((s) => s.name);
export const isManager = (name: string) => staff.some((s) => s.name === name && s.role === "manager");
export const staffId = (name: string) => staff.find((s) => s.name === name)?.id ?? null;
export const staffName = (id: string | null) => staff.find((s) => s.id === id)?.name ?? "";

// Name of the person who looks after customers in Denmark, if someone is set.
export const denmarkCarer = () => staff.find((s) => s.active && s.denmarkCare)?.name ?? null;
export const isActiveStaff = (name: string) => staff.some((s) => s.active && s.name === name);
