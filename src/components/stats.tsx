"use client";

import Link from "next/link";
import { Card, cx } from "./ui";

// Building blocks shared by the statistics pages: number tiles, count tables and simple charts.

export const percent = (n: number, total: number) => (total ? `${Math.round((n / total) * 100)}%` : "–");

export function Kpi({ label, value, href, tone }: { label: string; value: number | string; href?: string; tone?: "danger" }) {
  const body = (
    <Card className={cx("h-full p-4", href && "transition-shadow hover:shadow-md")}>
      <div className="text-sm text-slate-500">{label}</div>
      <div
        className={cx(
          "mt-1 text-3xl font-semibold tabular-nums",
          tone === "danger" && value !== 0 && value !== "–" ? "text-rose-600" : "text-slate-900",
        )}
      >
        {value}
      </div>
      {href && <div className="mt-1 text-xs text-brand-700">Xem danh sách →</div>}
    </Card>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

export function Bars({ title, note, rows }: { title: string; note?: string; rows: { label: string; value: number; color?: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <Card className="p-5">
      <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
      {note && <p className="mt-0.5 text-xs text-slate-500">{note}</p>}
      <ul className="mt-3 space-y-2">
        {rows.map((r) => (
          <li key={r.label} className="grid grid-cols-[8.5rem_1fr_2rem] items-center gap-2 text-sm">
            <span className="truncate text-slate-600" title={r.label}>
              {r.label}
            </span>
            <span className="h-2.5 overflow-hidden rounded-full bg-slate-100">
              <span className={cx("block h-full rounded-full", r.color ?? "bg-brand-500")} style={{ width: `${(r.value / max) * 100}%` }} />
            </span>
            <span className="text-right font-medium tabular-nums text-slate-900">{r.value}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export interface TableRow {
  label: string;
  values: (number | string)[];
  // totals row
  strong?: boolean;
}

// A plain table of counts. Zeros are shown as a dot so the real numbers stand out.
export function Table({
  title,
  note,
  corner,
  columns,
  rows,
  children,
}: {
  title: string;
  note?: string;
  corner: string;
  columns: string[];
  rows: TableRow[];
  children?: React.ReactNode;
}) {
  return (
    <Card className="overflow-hidden">
      <div className="px-5 pt-5">
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        {note && <p className="mt-0.5 text-xs text-slate-500">{note}</p>}
        {children && <div className="mt-3">{children}</div>}
      </div>
      <div className="overflow-x-auto">
        <table className="mt-2 w-full text-sm">
          <thead className="text-xs text-slate-500">
            <tr className="border-b border-slate-200">
              <th className="sticky left-0 bg-surface px-5 py-2 text-left font-medium">{corner}</th>
              {columns.map((c) => (
                <th key={c} className="px-2 py-2 text-right font-medium last:pr-5">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 tabular-nums">
            {rows.map((r) => (
              <tr key={r.label} className={r.strong ? "bg-slate-50 font-semibold text-slate-900" : undefined}>
                <td className={cx("sticky left-0 px-5 py-2 text-slate-900", r.strong ? "bg-slate-50" : "bg-surface")}>{r.label}</td>
                {r.values.map((v, i) => (
                  <td key={i} className={cx("px-2 py-2 text-right last:pr-5", v === 0 && !r.strong && "text-slate-300")}>
                    {v === 0 && !r.strong ? "·" : v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

// ---------- charts with several series ----------

// Series colours, always handed out in this order so a series keeps its colour.
// The values live in globals.css, one set per theme.
const SERIES = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)"];

function ChartCard({ title, note, series, children }: { title: string; note?: string; series: string[]; children: React.ReactNode }) {
  return (
    <Card className="p-5">
      <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
      {note && <p className="mt-0.5 text-xs text-slate-500">{note}</p>}
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
        {series.map((s, i) => (
          <li key={s} className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: SERIES[i] }} aria-hidden />
            {s}
          </li>
        ))}
      </ul>
      {children}
    </Card>
  );
}

interface ChartProps {
  title: string;
  note?: string;
  series: string[];
  // one entry per label, holding one number per series
  rows: { label: string; values: number[] }[];
}

const NO_DATA = <p className="mt-4 text-sm text-slate-400">Chưa có số liệu trong kỳ này.</p>;
const isEmpty = (rows: ChartProps["rows"]) => rows.every((r) => r.values.every((v) => v === 0));

// One thin bar per series under each label.
export function GroupedBars({ title, note, series, rows }: ChartProps) {
  const max = Math.max(1, ...rows.flatMap((r) => r.values));
  return (
    <ChartCard title={title} note={note} series={series}>
      {isEmpty(rows) ? (
        NO_DATA
      ) : (
        <ul className="mt-3 space-y-3">
          {rows.map((r) => (
            <li key={r.label} className="grid grid-cols-[6.5rem_1fr] items-center gap-2 text-sm">
              <span className="truncate text-slate-600" title={r.label}>
                {r.label}
              </span>
              <div className="space-y-0.5">
                {r.values.map((v, i) => (
                  <div key={i} className="grid grid-cols-[1fr_2rem] items-center gap-2" title={`${r.label} · ${series[i]}: ${v}`}>
                    <span className="h-2.5">
                      <span className="block h-full rounded-r" style={{ width: `${(v / max) * 100}%`, background: SERIES[i] }} />
                    </span>
                    <span className="text-right text-xs font-medium tabular-nums text-slate-900">{v}</span>
                  </div>
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}
    </ChartCard>
  );
}

// Side-by-side columns, for a few series over the months of a year.
export function Columns({ title, note, series, rows }: ChartProps) {
  const max = Math.max(1, ...rows.flatMap((r) => r.values));
  return (
    <ChartCard title={title} note={note} series={series}>
      {isEmpty(rows) ? (
        NO_DATA
      ) : (
        <div className="mt-4 flex h-44 gap-1 sm:gap-2">
          {rows.map((r) => (
            <div key={r.label} className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex min-h-0 flex-1 justify-center gap-0.5">
                {r.values.map((v, i) => (
                  <div
                    key={i}
                    className="flex h-full w-full max-w-4 flex-col items-center justify-end gap-0.5"
                    title={`${r.label} · ${series[i]}: ${v}`}
                  >
                    <span className="text-[10px] leading-none tabular-nums text-slate-600">{v || ""}</span>
                    <span className="w-full rounded-t" style={{ height: `${(v / max) * 85}%`, background: SERIES[i] }} />
                  </div>
                ))}
              </div>
              <span className="text-center text-xs text-slate-500">{r.label}</span>
            </div>
          ))}
        </div>
      )}
    </ChartCard>
  );
}

// Each label is one bar split into the series; the number on the right is the total.
export function StackedBars({ title, note, series, rows }: ChartProps) {
  const total = (r: ChartProps["rows"][number]) => r.values.reduce((sum, v) => sum + v, 0);
  const max = Math.max(1, ...rows.map(total));
  return (
    <ChartCard title={title} note={note} series={series}>
      {isEmpty(rows) ? (
        NO_DATA
      ) : (
        <ul className="mt-3 space-y-2.5">
          {rows.map((r) => (
            <li key={r.label} className="grid grid-cols-[6.5rem_1fr_2rem] items-center gap-2 text-sm">
              <span className="truncate text-slate-600" title={r.label}>
                {r.label}
              </span>
              <span className="flex h-3 gap-0.5">
                {r.values.map(
                  (v, i) =>
                    v > 0 && (
                      <span
                        key={i}
                        className="h-full last:rounded-r"
                        style={{ width: `${(v / max) * 100}%`, background: SERIES[i] }}
                        title={`${r.label} · ${series[i]}: ${v}`}
                      />
                    ),
                )}
              </span>
              <span className="text-right font-medium tabular-nums text-slate-900">{total(r)}</span>
            </li>
          ))}
        </ul>
      )}
    </ChartCard>
  );
}
