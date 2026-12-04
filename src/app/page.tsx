"use client";

import { useState } from "react";
import AlertRow from "@/components/AlertRow";
import CareDialog from "@/components/CareDialog";
import { Card, Empty, LEVEL_STYLE, LinkButton, Loading, PageHeader, Segmented, cx } from "@/components/ui";
import { fmt, todayISO } from "@/lib/dates";
import { allAlerts, isManager, visibleCustomers, type Alert, type AlertLevel } from "@/lib/logic";
import { useDb } from "@/lib/store";

const GROUPS: { level: AlertLevel; title: string }[] = [
  { level: "overdue", title: "Quá hạn – làm trước" },
  { level: "today", title: "Hôm nay" },
  { level: "soon", title: "Trong 7 ngày tới" },
  { level: "info", title: "Hồ sơ cần bổ sung" },
];

export default function TodayPage() {
  const db = useDb();
  const [scope, setScope] = useState<"mine" | "all">("mine");
  const [care, setCare] = useState<{ customerId: string; session?: number } | null>(null);

  if (!db) return <Loading />;

  const today = todayISO();
  const manager = isManager(db.currentStaff);
  const showAll = manager && scope === "all";
  const alerts = allAlerts(visibleCustomers(db), today).filter(
    // money is the managers' business only
    (a) => (showAll || a.owners.includes(db.currentStaff)) && (manager || a.action !== "payment"),
  );
  const careCustomer = care && db.customers.find((c) => c.id === care.customerId);
  const openCare = (a: Alert) => setCare({ customerId: a.customer.id, session: a.session });

  return (
    <>
      <PageHeader title="Việc hôm nay" subtitle={`Ngày ${fmt(today)} · ${alerts.length} việc cần xử lý`}>
        {manager && (
          <Segmented
            value={scope}
            onChange={setScope}
            options={[
              { value: "mine", label: `Của tôi (${db.currentStaff})` },
              { value: "all", label: "Cả công ty" },
            ]}
          />
        )}
        <LinkButton href="/khach-hang/moi" variant="primary">
          + Thêm khách hàng
        </LinkButton>
      </PageHeader>

      {alerts.length === 0 ? (
        <Empty title="Không còn việc nào cần xử lý">
          {manager && scope === "mine" ? "Chuyển sang «Cả công ty» để xem việc của các bạn khác." : "Mọi khách hàng đều đang đúng tiến độ."}
        </Empty>
      ) : (
        <div className="space-y-5">
          {GROUPS.map((g) => {
            const items = alerts.filter((a) => a.level === g.level);
            if (!items.length) return null;
            return (
              <section key={g.level}>
                <h2 className={cx("mb-2 flex items-center gap-2 text-sm font-semibold", LEVEL_STYLE[g.level].text)}>
                  {g.title}
                  <span className={cx("rounded-full px-2 py-0.5 text-xs ring-1 ring-inset", LEVEL_STYLE[g.level].bg)}>{items.length}</span>
                </h2>
                <Card>
                  <ul className="divide-y divide-slate-100">
                    {items.map((a) => (
                      <AlertRow key={a.id} alert={a} showOwner={showAll} onCare={openCare} />
                    ))}
                  </ul>
                </Card>
              </section>
            );
          })}
        </div>
      )}

      {careCustomer && <CareDialog customer={careCustomer} session={care?.session} onClose={() => setCare(null)} />}
    </>
  );
}
