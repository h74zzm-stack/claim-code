// توافق خلفي: قاعدة الأكواد ومحرّك المطابقة انتقلا إلى app/data
// (codes.js للبيانات، match.js للمنطق). الصفحات القديمة تستورد من هنا كما كانت.
export { DIAGNOSES, ALL_CODES, matchCodes, matchDiagnoses, normalize, searchCodes } from "../data/match";
