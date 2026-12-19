import { MEDICAL_PROCEDURES } from "../../data/codes";
import { extractProcedureCodes } from "../../data/extract";

const BY_CODE = Object.fromEntries(MEDICAL_PROCEDURES.map((p) => [p.code, p]));

// سطر الإجراء: { id, ar, en, cpt, price, setting, section, qty }
export const lineFromRow = (r) => ({
  id: `row-${r.en}`,
  ar: r.ar,
  en: r.en,
  cpt: r.cpt ?? null,
  price: typeof r.price === "number" ? r.price : null,
  setting: r.setting ?? null,
  section: r.section ?? null,
  qty: 1,
});

export const lineFromCatalog = (p) => ({
  id: `cpt-${p.code}`,
  ar: p.ar,
  en: p.en,
  cpt: p.code,
  price: p.price,
  setting: p.setting ?? null,
  section: null,
  qty: 1,
});

// الإجراءات التي وجدها المطابق المحلي في التقرير
export const buildLines = (rows) => rows.filter((r) => r.type === "proc").map(lineFromRow);

// إضافة يدوية: إذا الإجراء موجود تزيد كميته بدل تكراره
export function addLine(lines, line) {
  const i = lines.findIndex((l) => (line.cpt && l.cpt === line.cpt) || l.id === line.id);
  if (i === -1) return [...lines, line];
  return lines.map((l, j) => (j === i ? { ...l, qty: Math.min(99, l.qty + 1) } : l));
}

// إجراءات الوكيل: تُضاف الناقصة فقط ولا تغيّر كميات الطبيب
export function addAgentProcedures(lines, text) {
  let out = lines;
  for (const code of extractProcedureCodes(text)) {
    if (out.some((l) => l.cpt === code)) continue;
    out = [...out, lineFromCatalog(BY_CODE[code])];
  }
  return out;
}

export const linesTotal = (lines) => lines.reduce((s, l) => s + (l.price ?? 0) * l.qty, 0);
