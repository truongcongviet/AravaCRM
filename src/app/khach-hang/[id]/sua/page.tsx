"use client";

import { useParams } from "next/navigation";
import CustomerForm from "@/components/CustomerForm";
import { Empty, LinkButton, Loading, NoAccess, PageHeader } from "@/components/ui";
import { canEdit } from "@/lib/logic";
import { useDb } from "@/lib/store";

export default function EditCustomerPage() {
  const { id } = useParams<{ id: string }>();
  const db = useDb();
  if (!db) return <Loading />;
  const customer = db.customers.find((c) => c.id === id);
  if (!customer) {
    return (
      <Empty title="Không tìm thấy khách hàng">
        <LinkButton href="/khach-hang" className="mt-3">
          Về danh sách
        </LinkButton>
      </Empty>
    );
  }
  if (!canEdit(customer, db.currentStaff)) return <NoAccess>Bạn chỉ sửa được khách do mình phụ trách.</NoAccess>;
  return (
    <>
      <PageHeader title="Sửa thông tin" subtitle={`${customer.name} · ${customer.code}`} />
      <CustomerForm initial={customer} customers={db.customers} me={db.currentStaff} />
    </>
  );
}
