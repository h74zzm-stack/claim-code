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
