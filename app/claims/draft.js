// مسودة التحويل: نتيجة صفحة تحويل التقرير تُنقل إلى نموذج رفع المطالبة (على هذا المتصفح فقط)

const KEY = "kodak_convert_draft";

// الحقول التي نحتاجها في جدول المطالبة فقط (كبّرت البيانات؟ لا نحفظ كلمات المطابقة)
export function slimCode(r) {
  return {
    type: r.type,
    code: r.code || "",
    icd: r.icd || r.code || "",
    ar: r.ar || r.name || "",
    en: r.en || r.nameEn || "",
    name: r.ar || r.name || "",
    nameEn: r.en || r.nameEn || "",
    setting: r.setting || "both",
    section: r.section || "",
    cpt: r.cpt || "",
    price: typeof r.price === "number" ? r.price : null,
  };
}

export function saveConvertDraft(draft) {
  try {
    localStorage.setItem(KEY, JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}

export function loadConvertDraft() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "null");
    return v && Array.isArray(v.rows) ? v : null;
  } catch {
    return null;
  }
}

export function clearConvertDraft() {
  try {
    localStorage.removeItem(KEY);
  } catch {}
}
