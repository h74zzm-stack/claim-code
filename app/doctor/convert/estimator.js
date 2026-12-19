"use client";

import { useState } from "react";
import { useLang } from "../../lang-provider";
import { MEDICAL_PROCEDURES, SETTINGS, SECTIONS } from "../../data/codes";
import { ALL_CODES } from "../../data/match";
import { addLine, lineFromCatalog, lineFromRow, linesTotal } from "./lines";

const TXT = {
  ar: {
    title: "الإجراءات والتقدير المالي", proc: "الإجراء", qty: "الكمية", unit: "سعر الوحدة", sub: "الإجمالي",
    total: "الإجمالي التقديري", sar: "ر.س", empty: "لا توجد إجراءات. أضف من القائمة أدناه.",
    add: "إضافة إجراء", search: "ابحث بالكود أو الاسم", none: "لا توجد نتائج.", print: "طباعة التقدير المالي",
    remove: "حذف", inc: "زيادة الكمية", dec: "إنقاص الكمية", patient: "المريض", date: "التاريخ", code: "الكود",
    unpriced: "بعض الإجراءات بلا سعر تقديري ولا تدخل في الإجمالي.",
    note: "تقدير مبدئي للتوضيح فقط، وليس فاتورة ولا موافقة تأمينية.",
  },
  en: {
    title: "Procedures & cost estimate", proc: "Procedure", qty: "Qty", unit: "Unit price", sub: "Subtotal",
    total: "Estimated total", sar: "SAR", empty: "No procedures yet. Add from the list below.",
    add: "Add a procedure", search: "Search by code or name", none: "No matches.", print: "Print estimate",
    remove: "Remove", inc: "Increase quantity", dec: "Decrease quantity", patient: "Patient", date: "Date", code: "Code",
    unpriced: "Some procedures have no estimated price and are not included in the total.",
    note: "Preliminary estimate for illustration only. Not an invoice or an insurance approval.",
  },
};

// القائمة القابلة للإضافة: الكتالوج الجديد + إجراءات قاعدة الأكواد الموجودة
const CATALOG = MEDICAL_PROCEDURES.map(lineFromCatalog);
const EXTRA = (Array.isArray(ALL_CODES) ? ALL_CODES : [])
  .filter((c) => c.type === "proc" && c.ar && c.en)
  .map(lineFromRow)
  .filter((e) => !(e.cpt && CATALOG.some((c) => c.cpt === e.cpt)));
const ADDABLE = [...CATALOG, ...EXTRA];

const fmt = (n) => n.toLocaleString("en-US");
const clamp = (n) => Math.min(99, Math.max(1, n));

// lines = [{ id, ar, en, cpt, price, setting, section, qty }] تملكها الصفحة الأم
export default function Estimator({ lines, setLines, patientName }) {
  const { lang, t, pick } = useLang();
  const x = TXT[lang];
  const [q, setQ] = useState("");

  const total = linesTotal(lines);
  const hasUnpriced = lines.some((l) => l.price == null);
  const setQty = (id, d) => setLines((ls) => ls.map((l) => (l.id === id ? { ...l, qty: clamp(l.qty + d) } : l)));
  const remove = (id) => setLines((ls) => ls.filter((l) => l.id !== id));

  const needle = q.trim().toLowerCase();
  const matches = ADDABLE.filter(
    (p) => !needle || (p.cpt || "").includes(needle) || p.ar.includes(q.trim()) || p.en.toLowerCase().includes(needle)
  ).slice(0, 24);
  const btn = "grid h-9 w-9 place-items-center rounded-lg border border-brand-100 bg-brand-50 text-lg font-bold text-brand-700 transition hover:bg-brand-100 disabled:opacity-40";

  return (
    <section className="mt-8 rounded-2xl border border-brand-100 p-6">
      <style>{`@media print{body *{visibility:hidden!important}#estimate-print,#estimate-print *{visibility:visible!important}#estimate-print{position:absolute;left:0;right:0;top:0}}`}</style>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <h2 className="text-xl font-bold">{x.title}</h2>
        <button
          type="button"
          onClick={() => window.print()}
          disabled={lines.length === 0}
          className="rounded-xl border border-brand-100 bg-brand-50 px-5 py-3 font-medium text-brand-700 transition hover:bg-brand-100 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {x.print}
        </button>
      </div>

      <div id="estimate-print">
        <div className="mb-3 hidden print:block">
          <h2 className="text-xl font-bold">{x.title}</h2>
          <p className="mt-1 text-sm">{x.patient}: {patientName} · {x.date}: {new Date().toISOString().slice(0, 10)}</p>
        </div>

        {lines.length === 0 ? (
          <p className="rounded-xl bg-brand-50 p-4 text-brand-900/70">{x.empty}</p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-brand-100">
            <table className="w-full min-w-[44rem]">
              <thead className="bg-brand-50 text-brand-700">
                <tr>
                  <th className="px-4 py-3 text-start font-medium">{x.proc}</th>
                  <th className="px-4 py-3 text-start font-medium">{t("careSetting")}</th>
                  <th className="px-4 py-3 text-start font-medium">{x.code}</th>
                  <th className="px-4 py-3 text-start font-medium">{x.qty}</th>
                  <th className="px-4 py-3 text-start font-medium">{x.unit}</th>
                  <th className="px-4 py-3 text-start font-medium">{x.sub}</th>
                  <th className="px-4 py-3 print:hidden" />
                </tr>
              </thead>
              <tbody>
                {lines.map((l) => {
                  const setting = SETTINGS[l.setting] || SETTINGS.both;
                  const section = l.section ? SECTIONS[l.section] : null;
                  return (
                    <tr key={l.id} className="border-t border-brand-100 align-middle">
                      <td className="px-4 py-3">
                        <span>{l[lang]}</span>
                        <span className="mt-0.5 block text-sm text-brand-900/60">{l[lang === "ar" ? "en" : "ar"]}</span>
                      </td>
                      <td className="px-4 py-3">
                        <span>{pick(setting)}</span>
                        {section && <span className="mt-0.5 block text-sm text-brand-900/60">{pick(section)}</span>}
                      </td>
                      <td className="px-4 py-3">
                        {l.cpt ? (
                          <bdi dir="ltr" className="font-medium tabular-nums">{l.cpt}</bdi>
                        ) : (
                          <span className="rounded-full bg-amber-50 px-2 py-1 text-xs font-medium text-amber-700 ring-1 ring-amber-200">{t("needsSbs")}</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className="hidden tabular-nums print:inline">{l.qty}</span>
                        <div className="flex items-center gap-2 print:hidden">
                          <button type="button" className={btn} aria-label={x.dec} onClick={() => setQty(l.id, -1)} disabled={l.qty <= 1}>−</button>
                          <span className="w-6 text-center font-medium tabular-nums">{l.qty}</span>
                          <button type="button" className={btn} aria-label={x.inc} onClick={() => setQty(l.id, 1)} disabled={l.qty >= 99}>+</button>
                        </div>
                      </td>
                      <td className="px-4 py-3 tabular-nums">{l.price != null ? `${fmt(l.price)} ${x.sar}` : "—"}</td>
                      <td className="px-4 py-3 font-medium tabular-nums">{l.price != null ? `${fmt(l.price * l.qty)} ${x.sar}` : "—"}</td>
                      <td className="px-4 py-3 print:hidden">
                        <button type="button" onClick={() => remove(l.id)} className="text-sm text-red-600 hover:underline">{x.remove}</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t border-brand-100 bg-brand-50/60 font-bold">
                  <td className="px-4 py-3" colSpan={5}>{x.total}</td>
                  <td className="px-4 py-3 tabular-nums">{fmt(total)} {x.sar}</td>
                  <td className="print:hidden" />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
        {hasUnpriced && <p className="mt-3 text-sm text-brand-900/70">{x.unpriced}</p>}
        <p className="mt-3 text-sm text-brand-900/60">{x.note}</p>
        <p className="mt-1 text-sm text-brand-900/60">{t("demo")}</p>
      </div>

      <div className="mt-5 print:hidden">
        <label htmlFor="proc-search" className="mb-2 block text-sm font-medium">{x.add}</label>
        <input
          id="proc-search"
          type="search"
          dir="auto"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={x.search}
          className="w-full rounded-xl border border-brand-100 bg-white px-4 py-3 placeholder:text-brand-900/40 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
        />
        <div className="mt-3 flex flex-wrap gap-2">
          {matches.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setLines((ls) => addLine(ls, p))}
              className="rounded-full border border-brand-100 bg-brand-50 px-4 py-2 text-sm font-medium text-brand-700 transition hover:bg-brand-100"
            >
              {p.cpt && <><bdi dir="ltr" className="tabular-nums">{p.cpt}</bdi> · </>}{p[lang]}
            </button>
          ))}
          {matches.length === 0 && <p className="text-sm text-brand-900/70">{x.none}</p>}
        </div>
      </div>
    </section>
  );
}
