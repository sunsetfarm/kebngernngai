/**
 * แปลงจำนวนเงิน (สตางค์) เป็นคำอ่านภาษาไทย แบบเดียวกับฟังก์ชัน BAHTTEXT
 * 125050 -> "หนึ่งพันสองร้อยห้าสิบบาทห้าสิบสตางค์"
 */
const DIGITS = ["ศูนย์", "หนึ่ง", "สอง", "สาม", "สี่", "ห้า", "หก", "เจ็ด", "แปด", "เก้า"];
const PLACES = ["", "สิบ", "ร้อย", "พัน", "หมื่น", "แสน"];

/** อ่านเลข 0..999999 (กลุ่มละ 6 หลัก) */
function readGroup(n: number, hasHigher: boolean): string {
  if (n === 0) return "";
  const s = String(n);
  let out = "";
  for (let i = 0; i < s.length; i++) {
    const d = Number(s[i]);
    const place = s.length - i - 1;
    if (d === 0) continue;
    if (place === 1) {
      out += d === 1 ? "สิบ" : d === 2 ? "ยี่สิบ" : `${DIGITS[d]}สิบ`;
    } else if (place === 0) {
      out += d === 1 && (s.length > 1 || hasHigher) ? "เอ็ด" : DIGITS[d];
    } else {
      out += DIGITS[d] + PLACES[place];
    }
  }
  return out;
}

function readNumber(n: number): string {
  if (n === 0) return DIGITS[0];
  const groups: number[] = [];
  let rest = n;
  while (rest > 0) {
    groups.unshift(rest % 1_000_000);
    rest = Math.floor(rest / 1_000_000);
  }
  let out = "";
  groups.forEach((g, idx) => {
    const isLast = idx === groups.length - 1;
    out += readGroup(g, idx > 0);
    if (!isLast) out += "ล้าน";
  });
  return out;
}

export function bahtText(satang: number): string {
  if (!Number.isSafeInteger(satang)) throw new TypeError("ต้องเป็นสตางค์แบบจำนวนเต็ม");
  const negative = satang < 0;
  const abs = Math.abs(satang);
  const baht = Math.floor(abs / 100);
  const st = abs % 100;
  let out = "";
  if (baht > 0 || st === 0) out += `${readNumber(baht)}บาท`;
  out += st === 0 ? "ถ้วน" : `${readNumber(st)}สตางค์`;
  return negative ? `ลบ${out}` : out;
}
