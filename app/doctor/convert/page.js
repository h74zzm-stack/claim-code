"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getSession, clearSession } from "../../auth";
import { matchCodes } from "../../data/match";
import { saveConvertDraft, slimCode } from "../../claims/draft";
import { SETTINGS, SECTIONS } from "../../data/codes";

import { useLang } from "../../lang-provider";
import BiName from "../../bi-name";
import AgentAnswer from "../../agent-answer";
import Estimator from "./estimator";
import { buildLines, addAgentProcedures, linesTotal } from "./lines";

const inputCls =
  "w-full rounded-xl border border-brand-100 bg-white px-4 py-3 text-base placeholder:text-brand-900/40 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100";

const DASH = "—";
const hasExtractedDiagnosisCode = (text) => /\b[A-TV-Z]\d{2}(?:\.[A-Z0-9]{1,4})?\b/i.test(text || "");

// سطر من جدول الإجراءات بنفس شكل صفوف المطابِق، ليبقى نموذج رفع المطالبة يقرؤه كما كان
const lineToRow = (l) => ({
  type: "proc",
  ar: l.ar,
  en: l.en,
  cpt: l.cpt || undefined,
  price: l.price ?? undefined,
  setting: l.setting || undefined,
  section: l.section || undefined,
  qty: l.qty,
});

function TypeBadge({ type }) {
  const { t } = useLang();
  const dx = type !== "proc";
  return (
    <span className={`rounded-full px-3 py-1 text-xs font-bold ${dx ? "bg-brand-100 text-brand-700" : "bg-amber-50 text-amber-700 ring-1 ring-amber-200"}`}>
      {dx ? t("typeDx") : t("typeProc")}
    </span>
  );
}

function CodeCell({ row }) {
  const { t } = useLang();
  if (row.icd) return <bdi dir="ltr" className="font-medium tabular-nums">{row.icd}</bdi>;
  return (
    <span className="rounded-full bg-amber-50 px-2 py-1 text-xs font-medium text-amber-700 ring-1 ring-amber-200">
      {t("needsSbs")}
    </span>
  );
}

function SettingCell({ row }) {
  const { pick } = useLang();
  const setting = SETTINGS[row.setting] || SETTINGS.both;
  const section = row.section ? SECTIONS[row.section] : null;
  return (
    <>
      <span>{pick(setting)}</span>
      {section && <span className="mt-0.5 block text-sm text-brand-900/60">{pick(section)}</span>}
    </>
  );
}

export default function ConvertReport() {
  const { t, lang } = useLang();
  const router = useRouter();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!getSession()) router.replace("/doctor-login");
    else setReady(true);
  }, [router]);
  const [name, setName] = useState("");
  const [nid, setNid] = useState("");
  const [report, setReport] = useState("");
  const [errors, setErrors] = useState({});
  const [result, setResult] = useState(null);
  const [lines, setLines] = useState([]);
  const [practiceCode, setPracticeCode] = useState(null);
  const [agent, setAgent] = useState({ status: "idle", text: "" });
  const reqId = useRef(0);

  function convert() {
    const e = {};
    if (!name.trim()) e.name = "errName";
    if (!/^\d{10}$/.test(nid)) e.nid = "errNid";
    if (!report.trim()) e.report = "errReport";
    setErrors(e);
    if (Object.keys(e).length) {
      setAgent({ status: "idle", text: "" });
      setLines([]);
      setPracticeCode(null);
      return setResult(null);
    }
    const res = matchCodes(report);
    setResult(res);
    setLines(buildLines(res.rows)); // الإجراءات التي وجدها المطابِق المحلي
    setPracticeCode(null);
    analyze();
  }

  // ينقل نتيجة التحويل إلى نموذج رفع مطالبة جديدة بنفس الأكواد والبيانات
  function submitClaim() {
    if (!result || !result.rows.length) return;
    saveConvertDraft({
      name: name.trim(),
      nid,
      report,
      // التشخيصات + الإجراءات كما عدّلها الطبيب في جدول التقدير
      rows: [
        ...result.rows.filter((r) => r.type !== "proc").map(slimCode),
        ...lines.map((l) => slimCode(lineToRow(l))),
      ],
      procedures: lines,
      practiceCode,
      total: linesTotal(lines),
      createdAt: Date.now(),
    });
    router.push("/claims/new");
  }

  // يرسل الملاحظة + لغة الواجهة إلى مسار الخادم الداخلي (المفتاح لا يظهر في المتصفح)
   // يرسل الملاحظة + لغة الواجهة إلى مسار الخادم الداخلي (المفتاح لا يظهر في المتصفح)
  async function analyze() {
    const id = ++reqId.current;
    setAgent({ status: "loading", text: "" });
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note: report, lang }),
      });
      const data = await res.json().catch(() => ({}));
      if (id !== reqId.current) return;
      if (!res.ok) {
        setAgent({ status: "done", text: `خطأ من الخادم: ${res.status} - ${JSON.stringify(data)}` });
      } else {
        const text = data.answer || "";
        setAgent({ status: "done", text });
        // إجراءات الوكيل تُضاف الناقصة فقط، ولا تغيّر ما عدّله الطبيب
        setLines((ls) => addAgentProcedures(ls, text));
      }
    } catch (err) {
      if (id === reqId.current) setAgent({ status: "done", text: `خطأ في المتصفح: ${err?.message || err}` });
    }
  }


        
      } else {
        const text = data.answer || "";
        setAgent({ status: "done", text });
        // إجراءات الوكيل تُضاف الناقصة فقط، ولا تغيّر ما عدّله الطبيب
        setLines((ls) => addAgentProcedures(ls, text));
      }
    } } catch (err) {
  if (id === reqId.current) setAgent({ status: "done", text: `خطأ في المتصفح: ${err?.message || err}` });
}

      
    }
  }

  if (!ready) return null;

  const rows = result?.rows ?? [];
  const dxRows = rows.filter((r) => r.type !== "proc");

  return (
    <main className="mx-auto min-h-[calc(100vh-4rem)] max-w-4xl px-6 pb-10 pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-4">
          <Link href="/claims" className="text-sm text-brand-600 hover:underline">{t("claimsDash")}</Link>
          <Link href="/codes" className="text-sm text-brand-600 hover:underline">{t("codesBase")}</Link>
        </div>
        <button onClick={() => { clearSession(); router.push("/doctor-login"); }} className="text-sm text-brand-600 hover:underline">{t("logout")}</button>
      </div>
      <h1 className="mt-4 text-3xl font-bold">{t("convertReport")}</h1>
      <p className="mt-2 text-brand-900/70">{t("dlSub")}</p>

      <div className="mt-8 grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="name" className="mb-2 block font-medium">{t("patientName")}</label>
          <input id="name" className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder={t("phName")} />
          {errors.name && <p className="mt-1 text-sm text-red-600">{t(errors.name)}</p>}
        </div>
        <div>
          <label htmlFor="nid" className="mb-2 block font-medium">{t("nid")}</label>
          <input id="nid" dir="ltr" className={`${inputCls} text-start`} inputMode="numeric" maxLength={10} value={nid} onChange={(e) => setNid(e.target.value.replace(/\D/g, ""))} placeholder={t("phNid")} />
          {errors.nid && <p className="mt-1 text-sm text-red-600">{t(errors.nid)}</p>}
        </div>
      </div>

      <div className="mt-5">
        <label htmlFor="report" className="mb-2 block font-medium">{t("report")}</label>
        <textarea
          id="report"
          rows={10}
          dir="auto"
          className={`${inputCls} resize-y leading-8`}
          value={report}
          onChange={(e) => setReport(e.target.value)}
          placeholder={t("phReport")}
        />
        {errors.report && <p className="mt-1 text-sm text-red-600">{t(errors.report)}</p>}
      </div>

      <button
        onClick={convert}
        className="mt-6 w-full rounded-xl bg-brand-600 px-6 py-4 text-lg font-medium text-white transition hover:bg-brand-700 sm:w-auto"
      >
        {t("convert")}
      </button>

      {result && rows.length === 0 && !(agent.status === "done" && hasExtractedDiagnosisCode(agent.text)) && (
        <p className="mt-8 rounded-xl border border-brand-100 bg-brand-50 p-4 text-brand-900/80">{t("noMatch")}</p>
      )}

      {result && rows.length > 0 && (
        <section className="mt-8" aria-live="polite">
          <h2 className="mb-3 text-xl font-bold">{t("resultFor", { name })}</h2>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-brand-900/70">
              {t("matchSummary", { dx: result.diagnoses.length, proc: result.procedures.length })}
            </p>
            <button
              onClick={submitClaim}
              className="rounded-xl bg-brand-600 px-5 py-3 font-medium text-white transition hover:bg-brand-700"
            >
              {t("submitAsClaim")}
            </button>
          </div>
          {practiceCode && (
            <p className="mb-3 text-sm text-brand-900/70">
              {lang === "ar" ? "رمز الممارسة" : "Practice code"}: <bdi dir="ltr" className="font-medium tabular-nums">{practiceCode}</bdi>
            </p>
          )}
          {dxRows.length > 0 && (
            <div className="overflow-x-auto rounded-xl border border-brand-100">
              <table className="w-full min-w-[46rem] text-start">
                <thead className="bg-brand-50 text-brand-700">
                  <tr>
                    <th className="px-4 py-3 text-start font-medium">{t("diagnosis")}</th>
                    <th className="px-4 py-3 text-start font-medium">{t("type")}</th>
                    <th className="px-4 py-3 text-start font-medium">{t("careSetting")}</th>
                    <th className="px-4 py-3 text-start font-medium">{t("icd")}</th>
                    <th className="px-4 py-3 text-start font-medium">{t("cpt")}</th>
                    <th className="px-4 py-3 text-start font-medium">{t("price")}</th>
                  </tr>
                </thead>
                <tbody>
                  {dxRows.map((r) => (
                    <tr key={`${r.type}-${r.en}`} className="border-t border-brand-100 align-top">
                      <td className="px-4 py-3"><BiName ar={r.ar} en={r.en} /></td>
                      <td className="px-4 py-3"><TypeBadge type={r.type} /></td>
                      <td className="px-4 py-3"><SettingCell row={r} /></td>
                      <td className="px-4 py-3"><CodeCell row={r} /></td>
                      <td className="px-4 py-3 tabular-nums">
                        {r.cpt ? <bdi dir="ltr" className="font-medium">{r.cpt}</bdi> : <span className="text-brand-900/40">{DASH}</span>}
                      </td>
                      <td className="px-4 py-3 tabular-nums">
                        {typeof r.price === "number" ? `${r.price.toLocaleString("en-US")} ${t("sar")}` : <span className="text-brand-900/40">{DASH}</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {result && <Estimator lines={lines} setLines={setLines} patientName={name} />}

      {agent.status !== "idle" && (
        <section className="mt-8 rounded-2xl border border-brand-100 p-6" aria-live="polite">
          <div className="mb-3 flex items-center gap-3">
            <span className="rounded-full bg-brand-100 px-3 py-1 text-xs font-bold text-brand-700">AI</span>
            <h2 className="text-xl font-bold">{t("agentTitle")}</h2>
          </div>
          {agent.status === "loading" && (
            <div className="animate-pulse space-y-3" role="status">
              <span className="sr-only">{t("agentLoading")}</span>
              <div className="h-4 w-11/12 rounded bg-brand-100" />
              <div className="h-4 w-4/5 rounded bg-brand-100" />
              <div className="h-4 w-2/3 rounded bg-brand-100" />
            </div>
          )}
          {agent.status === "error" && <p className="rounded-xl bg-red-50 p-3 text-red-800">{t("agentError")}</p>}
          {agent.status === "notconfigured" && <p className="rounded-xl bg-amber-50 p-3 text-amber-800">{t("agentNotConfigured")}</p>}
          {agent.status === "done" && (
            <>
              {agent.text ? <AgentAnswer text={agent.text} /> : <p className="text-brand-900/70">{t("agentEmpty")}</p>}
              <p className="mt-4 rounded-xl bg-brand-50 p-3 text-sm text-brand-900/70">{t("agentReview")}</p>
            </>
          )}
        </section>
      )}
    </main>
  );
}
