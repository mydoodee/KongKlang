export function formatCurrency(amount: string | number, currency = "THB"): string {
  const numeric = typeof amount === "number" ? amount : Number(amount || 0);
  if (!Number.isFinite(numeric)) {
    return `0.00 ${currency}`;
  }
  return new Intl.NumberFormat("th-TH", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(numeric);
}

export function formatDateTimeTH(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat("th-TH", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export const ORG_TYPE_LABELS: Record<string, string> = {
  PERSONAL_GROUP: "กลุ่มส่วนตัว / ครอบครัว",
  ACTIVITY_GROUP: "กลุ่มกิจกรรม / ทริป",
  ORGANIZATION: "องค์กร / บริษัท",
};

export const FUND_TYPE_LABELS: Record<string, string> = {
  TRIP: "ทริปท่องเที่ยว",
  FAMILY: "ครอบครัว",
  ACTIVITY: "กิจกรรม / งานเลี้ยง",
  DEPARTMENT: "แผนก",
  PROJECT: "โครงการ",
  GENERAL: "ทั่วไป",
};

export const FUND_MODE_LABELS: Record<string, string> = {
  SHARED_FUND: "เงินกองกลาง",
  SHARED_EXPENSE: "หารค่าใช้จ่าย",
  HYBRID: "ผสม (กองกลาง + หารร่วม)",
};

export const FUND_STATUS_LABELS: Record<string, string> = {
  DRAFT: "ฉบับร่าง",
  ACTIVE: "เปิดใช้งาน",
  FROZEN: "ระงับชั่วคราว",
  CLOSED: "ปิดกองทุนแล้ว",
  ARCHIVED: "เก็บถาวร",
};

export const APPROVAL_MODE_LABELS: Record<string, string> = {
  NONE: "ไม่ต้องอนุมัติ",
  THRESHOLD: "อนุมัติตามวงเงิน",
  ALL: "ต้องอนุมัติทุกรายการ",
};
