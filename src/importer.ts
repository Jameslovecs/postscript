import PostalMime from "postal-mime";
import { hash, normalizeSubject, mergeMails } from "./analysis";
import type { Mail } from "./types";
export const MAX_FILE_BYTES = 80 * 1024 * 1024;
export const MAX_MAILS = 15000;
export function plainText(html: string) {
  return html
    .replace(/<(script|style|head)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>|<\/p>|<\/div>/gi, "\n")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, " ")
    .trim();
}
function isoDate(value: unknown) {
  if (typeof value !== "string" && typeof value !== "number") return "";
  const d = new Date(value);
  return isNaN(d.valueOf()) ? "" : d.toISOString();
}
export function normalizeMail(value: unknown, source: string): Mail | null {
  if (!value || typeof value !== "object") return null;
  const r = value as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  const subject = str(r.subject).slice(0, 1000);
  const text = str(r.text || r.body || r.snippet).slice(0, 50000);
  const from = str(r.from || r.sender).slice(0, 1000);
  if (!subject && !text) return null;
  const date = isoDate(r.date);
  const id =
    str(r.id || r.messageId) || hash(`${from}|${date}|${subject}|${text}`);
  return {
    id,
    threadId: str(r.threadId) || normalizeSubject(subject) || id,
    subject: subject || "(No subject)",
    from: from || "(Unknown sender)",
    date,
    text,
    source,
    labels: Array.isArray(r.labels)
      ? r.labels.filter((x): x is string => typeof x === "string")
      : [],
  };
}
export async function parseEml(
  raw: string,
  source: string,
): Promise<Mail | null> {
  if (
    !/^(?:from|subject|date|mime-version|content-type|message-id):/im.test(raw)
  )
    return null;
  const p = await PostalMime.parse(raw, { attachmentEncoding: "base64" });
  const from = p.from
    ? `${p.from.name ? p.from.name + " " : ""}<${p.from.address || ""}>`
    : "";
  const refs = p.references?.match(/<[^>]+>/g);
  const mail = normalizeMail(
    {
      subject: p.subject,
      from,
      date: p.date,
      text: p.text || plainText(p.html || ""),
      messageId: p.messageId,
      threadId: refs?.[0] || p.inReplyTo || p.messageId,
    },
    source,
  );
  return mail;
}
export function splitMbox(raw: string) {
  return raw
    .replace(/\r\n/g, "\n")
    .split(/(?:^|\n)From [^\n]+\n(?=[A-Za-z][A-Za-z-]*:)/)
    .filter((x) => x.trim())
    .map((x) => x.replace(/^>From /gm, "From "));
}
export function csvRows(text: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quote = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (quote && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else quote = !quote;
    } else if (c === "," && !quote) {
      row.push(cell);
      cell = "";
    } else if ((c === "\n" || c === "\r") && !quote) {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      if (row.some(Boolean)) rows.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  if (quote) throw new Error("CSV contains an unclosed quoted field.");
  row.push(cell);
  if (row.some(Boolean)) rows.push(row);
  return rows;
}
export interface ImportResult {
  mails: Mail[];
  skipped: number;
  warnings: string[];
}
export async function parseFile(
  file: { name: string; size: number; text: () => Promise<string> },
  source: string,
  onProgress?: (n: number) => void,
): Promise<ImportResult> {
  if (file.size > MAX_FILE_BYTES)
    throw new Error(
      "File exceeds 80 MB. Export a smaller date range or Gmail label.",
    );
  const ext = file.name.split(".").pop()?.toLowerCase();
  if (!["eml", "mbox", "json", "csv"].includes(ext || ""))
    throw new Error(
      "Choose an .mbox, .eml, .json, or .csv file. Unzip Google Takeout first.",
    );
  const raw = await file.text();
  const mails: Mail[] = [];
  let skipped = 0;
  const warnings: string[] = [];
  if (ext === "json") {
    const data = JSON.parse(raw);
    const rows = Array.isArray(data) ? data : data.mails || data.messages;
    if (!Array.isArray(rows))
      throw new Error(
        "JSON must be an array of emails, or an object with a mails/messages array.",
      );
    if (rows.length > MAX_MAILS)
      throw new Error(
        "This file has more than 15,000 messages. Split it into smaller files.",
      );
    for (const row of rows) {
      const m = normalizeMail(row, source);
      if (m) mails.push(m);
      else skipped++;
    }
  } else if (ext === "csv") {
    const rows = csvRows(raw.replace(/^\uFEFF/, ""));
    const headers = (rows.shift() || []).map((s) => s.trim().toLowerCase());
    if (
      !headers.includes("subject") &&
      !headers.includes("text") &&
      !headers.includes("body")
    )
      throw new Error("CSV needs a subject, text, or body column.");
    if (rows.length > MAX_MAILS)
      throw new Error("CSV exceeds 15,000 messages.");
    for (const row of rows) {
      const m = normalizeMail(
        Object.fromEntries(headers.map((h, i) => [h, row[i] || ""])),
        source,
      );
      if (m) mails.push(m);
      else skipped++;
    }
  } else {
    const chunks = ext === "mbox" ? splitMbox(raw) : [raw];
    if (chunks.length > MAX_MAILS)
      throw new Error(
        "Mailbox exceeds 15,000 messages. Export a smaller label.",
      );
    for (let i = 0; i < chunks.length; i++) {
      try {
        const m = await parseEml(chunks[i], source);
        if (m) mails.push(m);
        else skipped++;
      } catch {
        skipped++;
      }
      if (i % 25 === 0)
        onProgress?.(Math.round(((i + 1) / chunks.length) * 100));
    }
  }
  if (!mails.length)
    throw new Error(
      "No readable email messages found. Check the file format and try another export.",
    );
  const unique = mergeMails([], mails);
  if (skipped) warnings.push(`${skipped} unreadable messages skipped.`);
  if (unique.length < mails.length)
    warnings.push(
      `${mails.length - unique.length} duplicate messages removed.`,
    );
  return { mails: unique, skipped, warnings };
}
