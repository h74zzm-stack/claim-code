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

  const instructions = lang === "en"
    ? `Reply in English. Extract:
1. ICD-10 diagnosis code (format: ICD-10: <code>).
2. NPHIES Practice Code (e.g., 02.01 Cardiology, 01.00 General Practice).
3. Recommended procedures/tests with CPT codes (format: CPT: <code> from: 93000 ECG, 93306 Echocardiography, 93458 Cardiac Catheterization, 33405 AVR Valve Replacement, 33361 TAVI, 71046 Chest X-Ray, 84484 Troponin, 85025 CBC, 99213 Office Visit).
4. Clinical justification & missing info for NPHIES claim approval.`
    : `أجب باللغة العربية بشكل منظم ومختصر. استخرج من التقرير:
1. كود التشخيص الطبي (بصيغة صريحة: ICD-10: <code>).
2. كود التخصص الطبي بنفيس (مثل: 02.01 أمراض القلب، أو 01.00 الطب العام).
3. الإجراءات والفحوصات الموصى بها بأكواد CPT (بصيغة صريحة: CPT: <code> من القائمة: 93000 تخطيط قلب، 93306 تخطيط صدى القلب إيكو، 93458 قسطرة قلبية، 33405 استبدال الصمام الأبهري جراحياً، 33361 زراعة صمام بالقسطرة، 71046 أشعة صدر، 84484 تروبونين، 85025 صورة دم، 99213 كشف عيادة).
4. المبرر الطبي والنواقص المطلوبة لقبول المطالبة في نفيس.`;

  try {
    const res = await fetch(`${BASE}/chat-messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        inputs: {},
        query: `${instructions}\n\nالتقرير الطبي:\n${note}`,
        response_mode: "blocking",
        conversation_id: "",
        user: "claim-code-doctor",
      }),
      signal: AbortSignal.timeout(55000),
    });

    if (!res.ok) {
  const detail = await res.text().catch(() => "");
  console.error("Dify error", res.status, detail.slice(0, 500));
  return NextResponse.json({ error: "upstream", status: res.status }, { status: 502 });
}

    }

    const data = await res.json();
    return NextResponse.json({ answer: String(data?.answer ?? "") });
  } catch (err) {
  console.error("Dify fetch failed", err);

    return NextResponse.json({ error: "upstream" }, { status: 502 });
  }
}
