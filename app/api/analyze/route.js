import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 60;

const BASE = process.env.DIFY_API_URL || "https://dify.ai";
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

  const prompt = lang === "en"
    ? `Reply in English. Extract ICD-10 diagnosis codes (format: ICD-10: <code>), NPHIES specialty code (e.g. 02.01 Cardiology, 01.00 General Practice), and recommended CPT procedure codes (format: CPT: <code> from: 93000 ECG, 93306 Echo, 93458 Cath, 71046 CXR, 84484 Troponin, 85025 CBC, 99213 Visit). Be concise.`
    : `أجب بالعربية باختصار. استخرج كود التشخيص (بصيغة ICD-10: <code>)، وكود التخصص الطبي بنفيس (مثل 02.01 أمراض القلب، أو 01.00 الطب العام)، وأكواد الإجراءات الموصى بها (بصيغة CPT: <code> من: 93000 تخطيط قلب، 93306 إيكو، 93458 قسطرة، 71046 أشعة صدر، 84484 تروبونين، 85025 صورة دم، 99213 كشف عيادة).`;

  try {
    const res = await fetch(`${BASE}/chat-messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        inputs: {},
        query: `${prompt}\n\nالتقرير:\n${note}`,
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
