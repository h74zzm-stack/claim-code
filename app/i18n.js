js
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 60;

// عنوان خدمة Dify (للسحابة: https://api.dify.ai/v1). يمكن تغييره بمتغير DIFY_API_URL
const BASE = process.env.DIFY_API_URL || "https://api.dify.ai/v1";
const MAX_NOTE = 8000;

export async function POST(req) {
  const key = process.env.DIFY_API_KEY;
  if (!key) return NextResponse.json({ error: "not_configured" }, { status: 500 });

  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }

  const note = String(body?.note ?? "").trim();
  const lang = body?.lang === "en" ? "en" : "ar";
  if (!note) return NextResponse.json({ error: "empty" }, { status: 400 });
  if (note.length > MAX_NOTE) return NextResponse.json({ error: "too_long" }, { status: 413 });

  // لغة الواجهة تُرسل مع الملاحظة ليرد الوكيل بنفس اللغة
  const instruction = lang === "en" ? "Reply in English." : "أجب باللغة العربية.";

  try {
    const res = await fetch(`${BASE}/chat-messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        inputs: {},
        query: `${instruction}\n\n${note}`,
        response_mode: "blocking",
        conversation_id: "",
        user: "claim-code-doctor",
      }),
      signal: AbortSignal.timeout(55000),
    });
    if (!res.ok) return NextResponse.json({ error: "upstream", status: res.status }, { status: 502 });
    const data = await res.json();
    return NextResponse.json({ answer: String(data?.answer ?? "") });
  } catch {
    return NextResponse.json({ error: "upstream" }, { status: 502 });
  }
}

2. ملف جديد: app/agent-answer.js

js
"use client";

function inline(text) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((p, i) =>
    p.length > 4 && p.startsWith("**") && p.endsWith("**") ? <strong key={i}>{p.slice(2, -2)}</strong> : p
  );
}

export default function AgentAnswer({ text }) {
  const out = [];
  let list = [];
  const flush = () => {
    if (!list.length) return;
    out.push(
      <ul key={`u${out.length}`} className="my-2 list-disc space-y-1 ps-6">
        {list.map((l, i) => <li key={i} dir="auto" className="leading-8">{inline(l)}</li>)}
      </ul>
    );
    list = [];
  };
  text.replace(/\r/g, "").split("\n").forEach((raw) => {
    const line = raw.trim();
    const item = line.match(/^[-*•]\s+(.*)/) || line.match(/^\d+[.)]\s+(.*)/);
    if (item) { list.push(item[1]); return; }
    flush();
    if (!line) return;
    const h = line.match(/^#{1,6}\s+(.*)/);
    out.push(
      h
        ? <h3 key={out.length} dir="auto" className="mt-4 text-lg font-bold">{inline(h[1])}</h3>
        : <p key={out.length} dir="auto" className="my-2 leading-8">{inline(line)}</p>
    );
  });
  flush();
  return <div>{out}</div>;
}

3. تعديل app/doctor/convert/page.js: افتحه، اضغط القلم، حدّد الكل بـ Ctrl+A، والصق هذا مكانه:

js
"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getSession, clearSession } from "../../auth";
import { matchDiagnoses } from "../../doctor-login/data";
import { useLang } from "../../lang-provider";
import BiName from "../../bi-name";
import AgentAnswer from "../../agent-answer";

const inputCls =
  "w-full rounded-xl border border-brand-100 bg-white px-4 py-3 text-base placeholder:text-brand-900/40 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100";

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
  const [rows, setRows] = useState(null);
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
      return setRows(null);
    }
    setRows(matchDiagnoses(report));
    analyze();
  }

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
      if (!res.ok) setAgent({ status: data.error === "not_configured" ? "notconfigured" : "error", text: "" });
      else setAgent({ status: "done", text: data.answer || "" });
    } catch {
      if (id === reqId.current) setAgent({ status: "error", text: "" });
    }
  }

  const total = rows ? rows.reduce((s, r) => s + r.price, 0) : 0;

  if (!ready) return null;

  return (
    <main className="mx-auto min-h-[calc(100vh-4rem)] max-w-3xl px-6 pb-10 pt-4">
      <div className="flex items-center justify-between">
        <Link href="/claims" className="text-sm text-brand-600 hover:underline">{t("claimsDash")}</Link>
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

      {rows && rows.length === 0 && (
        <p className="mt-8 rounded-xl border border-brand-100 bg-brand-50 p-4 text-brand-900/80">{t("noMatch")}</p>
      )}

      {rows && rows.length > 0 && (
        <section className="mt-8" aria-live="polite">
          <h2 className="mb-3 text-xl font-bold">{t("resultFor", { name })}</h2>
          <div className="overflow-x-auto rounded-xl border border-brand-100">
            <table className="w-full min-w-[34rem] text-start">
              <thead className="bg-brand-50 text-brand-700">
                <tr>
                  <th className="px-4 py-3 text-start font-medium">{t("diagnosis")}</th>
                  <th className="px-4 py-3 text-start font-medium">{t("icd")}</th>
                  <th className="px-4 py-3 text-start font-medium">{t("cpt")}</th>
                  <th className="px-4 py-3 text-start font-medium">{t("price")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.icd} className="border-t border-brand-100">
                    <td className="px-4 py-3"><BiName ar={r.name} en={r.nameEn} /></td>
                    <td className="px-4 py-3 font-medium tabular-nums"><bdi dir="ltr">{r.icd}</bdi></td>
                    <td className="px-4 py-3 font-medium tabular-nums"><bdi dir="ltr">{r.cpt}</bdi></td>
                    <td className="px-4 py-3 tabular-nums">{r.price.toLocaleString("en-US")} {t("sar")}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-brand-100 bg-brand-50/60 font-bold">
                  <td className="px-4 py-3" colSpan={3}>{t("estTotal")}</td>
                  <td className="px-4 py-3 tabular-nums">{total.toLocaleString("en-US")} {t("sar")}</td>
                </tr>
              </tfoot>
            </table>
          </div>
          <p className="mt-3 text-sm text-brand-900/60">{t("demo")}</p>
        </section>
      )}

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
