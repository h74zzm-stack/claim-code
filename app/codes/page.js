"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { searchCodes } from "../data/match";
import { SETTINGS, SECTIONS } from "../data/codes";
import { useLang } from "../lang-provider";
import BiName from "../bi-name";

const DASH = "—";

const TYPES = [
  { key: "all", label: "filterAll" },
  { key: "dx", label: "typeDx" },
  { key: "proc", label: "typeProc" },
];

const SETTING_FILTERS = ["all", "inpatient", "outpatient", "both"];

export default function CodesPage() {
  const { t, pick } = useLang();
  const [query, setQuery] = useState("");
  const [type, setType] = useState("all");
  const [setting, setSetting] = useState("all");

  const rows = useMemo(() => {
    let list = searchCodes(query);
    if (type !== "all") list = list.filter((r) => r.type === type);
    if (setting !== "all") list = list.filter((r) => r.setting === setting || r.setting === "both");
    return list;
  }, [query, type, setting]);

  const dxCount = rows.filter((r) => r.type !== "proc").length;
  const procCount = rows.length - dxCount;

  return (
    <main className="mx-auto min-h-[calc(100vh-4rem)] max-w-5xl px-6 pb-10 pt-4">
      <div className="flex flex-wrap gap-4">
        <Link href="/" className="text-sm text-brand-600 hover:underline">{t("home")}</Link>
        <Link href="/claims" className="text-sm text-brand-600 hover:underline">{t("claimsDash")}</Link>
        <Link href="/doctor/convert" className="text-sm text-brand-600 hover:underline">{t("convertReport")}</Link>
      </div>
      <h1 className="mt-4 text-3xl font-bold">{t("codesBase")}</h1>
      <p className="mt-2 text-brand-900/70">{t("codesSub")}</p>

      <div className="mt-6 flex flex-wrap items-end gap-3">
        <div className="min-w-[16rem] flex-1">
          <label htmlFor="codeSearch" className="mb-2 block text-sm font-medium">{t("codesSearch")}</label>
          <input
            id="codeSearch"
            type="search"
            dir="auto"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full rounded-xl border border-brand-100 bg-white px-4 py-3 placeholder:text-brand-900/40 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
          />
        </div>
      </div>

      <div className="mt-5 space-y-2">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t("codesFilterType")}>
          {TYPES.map((x) => (
            <button
              key={x.key}
              onClick={() => setType(x.key)}
              aria-pressed={type === x.key}
              className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                type === x.key ? "bg-brand-600 text-white" : "bg-brand-50 text-brand-700 hover:bg-brand-100"
              }`}
            >
              {t(x.label)}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t("codesFilterSetting")}>
          {SETTING_FILTERS.map((key) => (
            <button
              key={key}
              onClick={() => setSetting(key)}
              aria-pressed={setting === key}
              className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                setting === key ? "bg-brand-600 text-white" : "bg-brand-50 text-brand-700 hover:bg-brand-100"
              }`}
            >
              {key === "all" ? t("filterAll") : pick(SETTINGS[key])}
            </button>
          ))}
        </div>
      </div>

      <p className="mt-4 text-sm text-brand-900/70">
        {t("codesCount", { n: rows.length })} · {t("typeDx")}: {dxCount} · {t("typeProc")}: {procCount}
      </p>

      <div className="mt-4 overflow-x-auto rounded-xl border border-brand-100">
        <table className="w-full min-w-[46rem] text-start">
          <thead className="bg-brand-50 text-brand-700">
            <tr>
              <th className="px-4 py-3 text-start font-medium">{t("icd")}</th>
              <th className="px-4 py-3 text-start font-medium">{t("diagnosis")}</th>
              <th className="px-4 py-3 text-start font-medium">{t("type")}</th>
              <th className="px-4 py-3 text-start font-medium">{t("careSetting")}</th>
              <th className="px-4 py-3 text-start font-medium">{t("price")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={`${r.type}-${r.code || r.en}`} className="border-t border-brand-100 align-top">
                <td className="px-4 py-3 font-medium tabular-nums">
                  {r.code ? <bdi dir="ltr">{r.code}</bdi> : (
                    <span className="rounded-full bg-amber-50 px-2 py-1 text-xs font-medium text-amber-700 ring-1 ring-amber-200">
                      {t("needsSbs")}
                    </span>
                  )}
                </td>
                <td className="px-4 py-3"><BiName ar={r.ar} en={r.en} /></td>
                <td className="px-4 py-3 text-sm">
                  {r.type === "proc" ? t("typeProc") : t("typeDx")}
                  {r.section && <span className="mt-0.5 block text-brand-900/60">{pick(SECTIONS[r.section])}</span>}
                </td>
                <td className="px-4 py-3">{pick(SETTINGS[r.setting] || SETTINGS.both)}</td>
                <td className="px-4 py-3 tabular-nums">
                  {typeof r.price === "number" ? `${r.price.toLocaleString("en-US")} ${t("sar")}` : DASH}
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-brand-900/70">{t("emptyCodes")}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <p className="mt-4 text-sm text-brand-900/70">{t("codesNote")}</p>
      <p className="mt-2 text-sm text-brand-900/60">{t("demo")}</p>
    </main>
  );
}
