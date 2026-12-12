"use client";

import { EDUCATION, ENGLISH_LEVELS, FARM_TYPES, FIELD_LABEL, GENDERS, PARTNERS, SECTORS, SOURCES, VB2_SCHOOLS } from "@/lib/catalog";
import { staffNames } from "@/lib/staff";
import type { Customer, StrKey } from "@/lib/types";
import { Field, INPUT, Select } from "./ui";

const DATE_KEYS: StrKey[] = [
  "dob",
  "vb2Date",
  "englishDate",
  "programDate",
  "expectedReadyDate",
  "farmSearchDate",
  "farmDate",
  "contractDate",
  "visaStartDate",
  "visaEndDate",
  "departureDate",
];

function optionsFor(k: StrKey, c: Customer): string[] | null {
  switch (k) {
    case "sector":
      return SECTORS;
    case "staff":
      return staffNames();
    case "source":
      return SOURCES;
    case "englishLevel":
      return ENGLISH_LEVELS;
    case "gender":
      return GENDERS;
    case "education":
      return EDUCATION;
    case "vb2School":
      return VB2_SCHOOLS;
    case "partner":
      return PARTNERS;
    case "farmType":
      // only farm types that belong to the customer's sector
      return FARM_TYPES.filter((f) => f.sector === c.sector).map((f) => f.name);
    default:
      return null;
  }
}

const INPUT_MODE: Partial<Record<StrKey, { type?: string; inputMode?: "tel" | "numeric" | "email"; placeholder?: string }>> = {
  zalo: { type: "tel", inputMode: "tel", placeholder: "09xx xxx xxx" },
  email: { type: "email", inputMode: "email", placeholder: "ten@email.com" },
  cccd: { inputMode: "numeric", placeholder: "12 chữ số" },
};

// One input for one customer field: picks date / dropdown / text by field.
export default function CustomerField({
  k,
  c,
  onChange,
  required,
  error,
  hint,
  className,
}: {
  k: StrKey;
  c: Customer;
  onChange: (k: StrKey, value: string) => void;
  required?: boolean;
  error?: string;
  hint?: React.ReactNode;
  className?: string;
}) {
  const options = optionsFor(k, c);
  const value = c[k] as string;
  let input: React.ReactNode;

  if (options) {
    // sector always has a value; other dropdowns may be left empty
    input = (
      <Select
        value={value}
        onChange={(e) => onChange(k, e.target.value)}
        options={options}
        placeholder={k === "sector" ? undefined : "Chọn…"}
      />
    );
  } else if (DATE_KEYS.includes(k)) {
    input = <input type="date" value={value} onChange={(e) => onChange(k, e.target.value)} className={INPUT} />;
  } else if (k === "note" || k === "address") {
    input = <textarea value={value} onChange={(e) => onChange(k, e.target.value)} rows={k === "note" ? 3 : 2} className={INPUT} />;
  } else {
    input = <input type="text" {...INPUT_MODE[k]} value={value} onChange={(e) => onChange(k, e.target.value)} className={INPUT} />;
  }

  return (
    <Field label={FIELD_LABEL[k] ?? k} required={required} error={error} hint={hint} className={className}>
      {input}
    </Field>
  );
}
