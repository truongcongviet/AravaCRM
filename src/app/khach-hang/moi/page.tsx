"use client";

import CustomerForm from "@/components/CustomerForm";
import { Loading, PageHeader } from "@/components/ui";
import { todayISO } from "@/lib/dates";
import { blankCustomer } from "@/lib/logic";
import { useDb } from "@/lib/store";

export default function NewCustomerPage() {
  const db = useDb();
  if (!db) return <Loading />;
  return (
    <>
      <PageHeader title="Thêm khách hàng" subtitle="Chỉ cần các ô có dấu *. Phần còn lại bổ sung sau cũng được." />
      <CustomerForm initial={blankCustomer(db.currentStaff, todayISO())} customers={db.customers} me={db.currentStaff} />
    </>
  );
}
