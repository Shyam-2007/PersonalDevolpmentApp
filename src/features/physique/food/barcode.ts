/** The last digit of a product barcode is worked out from the others, which catches most typing mistakes. */
function lastDigitFits(digits: string): boolean {
  const sum = [...digits].reverse().slice(1).reduce((all, d, i) => all + Number(d) * (i % 2 ? 1 : 3), 0);
  return (10 - (sum % 10)) % 10 === Number(digits.at(-1));
}

/** Small US packages carry a short 8-digit code (UPC-E) that stands for a 12-digit one. */
function expandShort(code: string): string | null {
  if (!/^[01]\d{7}$/.test(code)) return null;
  const [system, a, b, c, d, e, last, check] = code;
  const middle =
    last <= "2" ? `${a}${b}${last}0000${c}${d}${e}`
    : last === "3" ? `${a}${b}${c}00000${d}${e}`
    : last === "4" ? `${a}${b}${c}${d}00000${e}`
    : `${a}${b}${c}${d}${e}0000${last}`;
  const full = `${system}${middle}${check}`;
  return lastDigitFits(full) ? full : null;
}

/**
 * Reads a typed or scanned barcode. Returns 8, 13 or 14 digits, or null if it cannot be a real one.
 * 12-digit US codes get a 0 in front, so the same product always has the same number.
 */
export function parseBarcode(text: unknown, { shortUs = false } = {}): string | null {
  if (typeof text !== "string" || text.length > 40) return null;
  const digits = text.replace(/[\s-]/g, "");
  if (!/^(\d{8}|\d{12,14})$/.test(digits)) return null;
  let code: string | null = lastDigitFits(digits) ? digits : null;
  if (digits.length === 8 && (shortUs || !code)) code = expandShort(digits) ?? code;
  if (!code || /^0+$/.test(code)) return null;
  if (code.length === 12) return `0${code}`;
  return code.length === 14 && code.startsWith("0") ? code.slice(1) : code;
}
