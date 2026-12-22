"use client";

import Link from "next/link";
import type { Alert } from "@/lib/logic";
import { Button, LEVEL_STYLE, LinkButton, StatusBadge, cx } from "./ui";

// One thing to do, with exactly one action button.
export default function AlertRow({
  alert,
  showCustomer = true,
  showOwner = false,
  onCare,
  onTab,
}: {
  alert: Alert;
  showCustomer?: boolean;
  showOwner?: boolean;
  onCare: (alert: Alert) => void;
  // on the customer page itself: switch tab instead of navigating
  onTab?: (tab: "sstf" | "payment") => void;
}) {
  const c = alert.customer;
  const style = LEVEL_STYLE[alert.level];
  const href = `/khach-hang/${c.id}`;

  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <span className={cx("h-2 w-2 shrink-0 rounded-full", style.dot)} aria-hidden />
      <div className="min-w-0 flex-1">
        {showCustomer && (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Link href={href} className="truncate text-sm font-semibold text-slate-900 hover:underline">
              {c.name}
            </Link>
            <StatusBadge status={c.status} short />
            {showOwner && <span className="text-xs text-slate-500">NV: {alert.owners.join(", ")}</span>}
          </div>
        )}
        <div className={cx("text-sm text-slate-700", showCustomer && "mt-0.5")}>{alert.title}</div>
        <div className={cx("text-xs", style.text)}>{alert.detail}</div>
      </div>
      {alert.action === "care" && (
        <Button variant="primary" onClick={() => onCare(alert)}>
          Ghi nhận
        </Button>
      )}
      {(alert.action === "sstf" || alert.action === "payment") &&
        (onTab ? (
          <Button onClick={() => onTab(alert.action as "sstf" | "payment")}>{alert.action === "sstf" ? "Xem task" : "Xem công nợ"}</Button>
        ) : (
          <LinkButton href={`${href}?tab=${alert.action}`}>{alert.action === "sstf" ? "Xem task" : "Xem công nợ"}</LinkButton>
        ))}
      {alert.action === "english" && <LinkButton href={`/tieng-anh/${c.id}`}>Xem lớp học</LinkButton>}
      {alert.action === "edit" && <LinkButton href={`${href}/sua`}>Bổ sung</LinkButton>}
      {alert.action === "open" && showCustomer && <LinkButton href={href}>Mở hồ sơ</LinkButton>}
    </li>
  );
}
