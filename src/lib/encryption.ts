import CryptoJS from "crypto-js";
import type { MonthTotals, ReportEntry } from "./types";

/**
 * Field-level encryption for the numbers in daily logs and sent reports.
 *
 * Each sensitive field is stored as an AES ciphertext string, keyed by the user's UID. Everything the app
 * queries or sorts on (`userId`, `date`, `month`) stays in plain text. Logs saved before encryption are
 * still read as they are, field by field, so old and new data can sit side by side.
 */

type FieldKind = "number" | "boolean" | "string" | "object";

/** The fields of a daily log that are encrypted, and what each one decrypts to. */
const REPORT_FIELDS = {
  attendance: "boolean",
  hours: "number",
  returnVisits: "number",
  bibleStudies: "number",
  publications: "number",
  attendanceCount: "number",
  attendanceDates: "string",
  studentStudyCounts: "object",
} as const satisfies Partial<Record<keyof ReportEntry, FieldKind>>;

/** CryptoJS passphrase output is base64 of "Salted__…", so it always starts with this. */
const CIPHERTEXT_PREFIX = "U2FsdGVkX1";

const fallback = (kind: FieldKind) =>
  kind === "number" ? 0 : kind === "boolean" ? false : kind === "object" ? {} : "";

/** Encrypts one value: objects as JSON, everything else as its string form. */
export function encryptValue(value: unknown, key: string): string {
  const plain = typeof value === "object" ? JSON.stringify(value) : String(value);
  return CryptoJS.AES.encrypt(plain, key).toString();
}

/** Decrypts one value back to its kind. Anything unreadable comes back as an empty value of that kind. */
export function decryptValue(ciphertext: string, key: string, kind: FieldKind): unknown {
  if (!ciphertext) return fallback(kind);
  try {
    const text = CryptoJS.AES.decrypt(ciphertext, key).toString(CryptoJS.enc.Utf8);
    if (!text) return fallback(kind);
    if (kind === "number") {
      const n = Number(text);
      return Number.isNaN(n) ? 0 : n;
    }
    if (kind === "boolean") return text === "true";
    if (kind === "object") {
      try {
        return JSON.parse(text);
      } catch {
        return {};
      }
    }
    return text;
  } catch (err) {
    console.error("Could not decrypt a stored value:", err);
    return fallback(kind);
  }
}

/** Reads one stored field: plain values (from before encryption) pass through unchanged. */
function readField(value: unknown, kind: FieldKind, key: string): unknown {
  if (typeof value !== "string") return value;
  // A plain-text string field is only treated as encrypted if it looks like ciphertext.
  if (kind === "string" && !value.startsWith(CIPHERTEXT_PREFIX)) return value;
  return decryptValue(value, key, kind);
}

/**
 * Encrypts the sensitive fields present in a log, or in a partial update to one. Other fields, and
 * fields left undefined, are passed through untouched, so this is safe for `addDoc` and `updateDoc` alike.
 */
export function encryptReportFields<T extends Partial<ReportEntry>>(data: T, key: string): Record<string, unknown> {
  const out: Record<string, unknown> = { ...data };
  for (const field of Object.keys(REPORT_FIELDS) as (keyof typeof REPORT_FIELDS)[]) {
    const value = data[field];
    if (value !== undefined && value !== null) out[field] = encryptValue(value, key);
  }
  return out;
}

/** Turns a stored log (encrypted, plain, or a mix of both) back into a `ReportEntry`. */
export function decryptReport(stored: Record<string, unknown>, key: string): ReportEntry {
  const out: Record<string, unknown> = { ...stored };
  for (const [field, kind] of Object.entries(REPORT_FIELDS)) {
    if (stored[field] !== undefined) out[field] = readField(stored[field], kind, key);
  }
  return out as unknown as ReportEntry;
}

/** A sent report's totals are stored as one ciphertext string. */
export function encryptTotals(totals: MonthTotals | Partial<MonthTotals>, key: string): string {
  return encryptValue(totals, key);
}

/** Reads a sent report's totals: plain objects (from before encryption) pass through unchanged. */
export function decryptTotals(stored: unknown, key: string): Partial<MonthTotals> | undefined {
  if (stored === undefined || stored === null || stored === "") return undefined;
  if (typeof stored !== "string") return stored as Partial<MonthTotals>;
  return decryptValue(stored, key, "object") as Partial<MonthTotals>;
}
