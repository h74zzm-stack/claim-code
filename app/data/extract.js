import { MEDICAL_PROCEDURES } from "./codes";

const KNOWN = new Set(MEDICAL_PROCEDURES.map((p) => p.code));

// يستخرج أكواد الإجراءات من رد الوكيل (صيغة: CPT: 93000)، بدون تكرار،
// ويتجاهل أي كود ليس في الكتالوج (لا نقبل كوداً اخترعه الوكيل).
export function extractProcedureCodes(text) {
  const out = [];
  for (const m of String(text || "").matchAll(/CPT\s*[:：]?\s*(\d{5})/gi)) {
    if (KNOWN.has(m[1]) && !out.includes(m[1])) out.push(m[1]);
  }
  return out;
}
