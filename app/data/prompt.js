import { MEDICAL_PROCEDURES } from "./codes";

// نص يُضاف إلى تعليمات Dify لاستخراج الإجراءات والفحوصات بصيغة CPT: <code>
export function procedureInstruction() {
  const list = MEDICAL_PROCEDURES.map((p) => `${p.code} = ${p.en}`).join("; ");
  return [
    "Also list every procedure or test that is mentioned in the report or clearly recommended by it.",
    `Use ONLY codes from this list: ${list}.`,
    "Write each one on its own line in exactly this format: CPT: <code>.",
    "Never invent a code. If a procedure has no code in the list, describe it in words without a code. If there are none, write nothing.",
  ].join("\n");
}
