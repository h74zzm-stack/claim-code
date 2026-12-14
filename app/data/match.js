// محرّك مطابقة الأكواد: يبحث في نص التقرير عن تشخيصات وإجراءات من قاعدة الأكواد.
// القاعدة نفسها في codes.js — المنطق هنا لا يعرف شيئاً عن التخصص، فأي صف يُطابق مباشرة.

import { CODES } from "./codes";

// توحيد النص العربي للمطابقة: إزالة التشكيل وتوحيد الألف والياء والتاء المربوطة
export function normalize(s) {
  return String(s)
    .toLowerCase()
    .replace(/[\u064B-\u0652\u0640]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه");
}

// جذع الكلمة العربية: يزيل «ال» التعريف وحروف الجر/العطف الملتصقة بالبداية
// الحروف القصيرة لا تُقطع حتى لا يتحول «بطن» إلى «طن»
function stemAr(w) {
  let x = w;
  if (x.length >= 4 && (x[0] === "و" || x[0] === "ف")) x = x.slice(1);
  if (x.length > 4 && (x[0] === "ب" || x[0] === "ك" || x[0] === "ل")) x = x.slice(1);
  if (x.length > 3 && x.startsWith("ال")) x = x.slice(2);
  return x;
}

// تقطيع النص إلى كلمات كاملة — هذا ما يمنع مطابقة «ظهرت» بكلمة «الظهر»
function tokens(s) {
  return normalize(s)
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map(stemAr);
}

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// الكلمات الإنجليزية تبدأ عند حدود الكلمة (فيطابق wheezing لـ wheez)
function enRegex(key) {
  const k = key.toLowerCase();
  return new RegExp(`\\b${esc(k)}${k.length <= 3 ? "\\b" : ""}`);
}

// كلمات ربط يُسمح بمرورها بين كلمات العبارة («كسر في الفخذ» = «كسر الفخذ»)
const STOP = new Set(["في", "من", "الى", "علي", "مع", "عن", "بعد", "قبل", "بسبب", "منذ", "خلال", "لدي", "عند", "و", "او", "ثم", "كما"]);

// مطابقة عبارة كلمات كاملة مع السماح بعبور كلمتَي ربط كحد أقصى بين الكلمات
function hasPhrase(textTokens, phraseTokens) {
  if (!phraseTokens.length || phraseTokens.length > textTokens.length) return false;
  outer: for (let i = 0; i + phraseTokens.length <= textTokens.length; i++) {
    if (textTokens[i] !== phraseTokens[0]) continue;
    let pos = i + 1;
    for (let j = 1; j < phraseTokens.length; j++) {
      let skipped = 0;
      while (pos < textTokens.length && textTokens[pos] !== phraseTokens[j] && STOP.has(textTokens[pos]) && skipped < 2) {
        pos++;
        skipped++;
      }
      if (pos >= textTokens.length || textTokens[pos] !== phraseTokens[j]) continue outer;
      pos++;
    }
    return true;
  }
  return false;
}

// صفوف القاعدة تبقى كائنات بسيطة (تُمرَّر إلى مكوّنات العميل)،
// والبنية المجهّزة للمطابقة (تعبيرات نمطية) تُحفظ في خريطة منفصلة.
const PREP = new Map(
  CODES.map((row) => [
    row,
    {
      ar: (row.keys || []).map(tokens).filter((x) => x.length),
      en: (row.keysEn || []).map((k) => ({ key: k, re: enRegex(k) })),
      arNot: (row.unless || []).map(tokens).filter((x) => x.length),
      enNot: (row.unlessEn || []).map((k) => enRegex(k)),
    },
  ])
);

// كل أكواد التشخيص بصيغة الصفحات القديمة (name / nameEn / icd / cpt / price)
export const DIAGNOSES = CODES.filter((r) => r.type === "dx").map((r) => ({
  ...r,
  name: r.ar,
  nameEn: r.en,
  icd: r.code,
}));

// كل الأكواد (تشخيص + إجراء) لصفحة قاعدة الأكواد
export const ALL_CODES = CODES.map((r) => ({ ...r, name: r.ar, nameEn: r.en, icd: r.code }));

function evaluate(row, textTokens, textEn) {
  const prep = PREP.get(row);
  if (!prep) return 0;
  let score = 0;
  for (const phrase of prep.ar) {
    if (hasPhrase(textTokens, phrase)) score = Math.max(score, phrase.join(" ").length);
  }
  for (const { key, re } of prep.en) {
    if (re.test(textEn)) score = Math.max(score, key.length);
  }
  if (!score) return 0;
  for (const phrase of prep.arNot) if (hasPhrase(textTokens, phrase)) return 0;
  for (const re of prep.enNot) if (re.test(textEn)) return 0;
  return score;
}

const byScore = (a, b) => b.score - a.score || a.code.localeCompare(b.code);

/**
 * يطابق نص التقرير مع قاعدة الأكواد.
 * يعيد التشخيصات والإجراءات معاً، ويجمع الأسعار المتوفرة فقط.
 */
export function matchCodes(report) {
  const textTokens = tokens(report || "");
  const textEn = String(report || "").toLowerCase();
  const diagnoses = [];
  const procedures = [];

  for (const row of CODES) {
    const score = evaluate(row, textTokens, textEn);
    if (!score) continue;
    const item = { ...row, name: row.ar, nameEn: row.en, icd: row.code, score };
    (row.type === "proc" ? procedures : diagnoses).push(item);
  }

  diagnoses.sort(byScore);
  procedures.sort(byScore);

  const rows = [...diagnoses, ...procedures];
  const priced = rows.filter((r) => typeof r.price === "number");
  return {
    diagnoses,
    procedures,
    rows,
    total: priced.reduce((s, r) => s + r.price, 0),
    pricedCount: priced.length,
    unpricedCount: rows.length - priced.length,
  };
}

// توافق مع النداء القديم: تشخيصات فقط
export function matchDiagnoses(report) {
  return matchCodes(report).diagnoses;
}

export function searchCodes(query) {
  const q = normalize(query || "").trim();
  if (!q) return ALL_CODES;
  return ALL_CODES.filter(
    (r) =>
      normalize(r.code).includes(q) ||
      normalize(r.ar).includes(q) ||
      normalize(r.en).includes(q) ||
      (r.keys || []).some((k) => normalize(k).includes(q))
  );
}
