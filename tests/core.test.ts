import test from "node:test";
import assert from "node:assert/strict";
import {
  analyze,
  mergeMails,
  normalizeSubject,
  events,
  eventStatus,
  activity,
  threadCount,
} from "../src/analysis";
import {
  parseFile,
  parseEml,
  csvRows,
  normalizeMail,
  plainText,
  MAX_FILE_BYTES,
} from "../src/importer";
import { demoWorkspace } from "../src/demo";
import type { Mail } from "../src/types";
const file = (name: string, text: string) => ({
  name,
  size: new TextEncoder().encode(text).length,
  text: async () => text,
});
const mail = (o: Partial<Mail> = {}): Mail => ({
  id: "1",
  threadId: "t1",
  subject: "AI meetup invitation",
  text: "An AI meetup for developers.",
  from: "Luma <calendar@lu.ma>",
  date: "2026-11-10T00:00:00.000Z",
  source: "fixture",
  ...o,
});
test("invitations never count as registration confirmations", () => {
  assert.equal(
    eventStatus(
      mail({ text: "Click here: You are registered after signing up." }),
    ),
    "invited",
  );
  assert.equal(events([mail()])[0].status, "invited");
});
test("registration and cancellation are distinct from attendance", () => {
  assert.equal(
    eventStatus(mail({ subject: "Registration confirmed: AI meetup" })),
    "registered",
  );
  assert.equal(
    eventStatus(mail({ subject: "Cancelled: AI meetup" })),
    "cancelled",
  );
});
test("latest cancellation overrides a prior registration in the same thread", () => {
  const e = events([
    mail({ id: "a", subject: "Registration confirmed: AI meetup" }),
    mail({
      id: "b",
      subject: "Cancelled: AI meetup",
      date: "2026-11-11T00:00:00.000Z",
    }),
  ]);
  assert.equal(e.length, 1);
  assert.equal(e[0].status, "cancelled");
});
test("topic scoring counts distinct threads, not repeated messages", () => {
  const list = [mail(), mail({ id: "2" }), mail({ id: "3" })];
  const i = analyze(list).find((i) => i.id === "ai")!;
  assert.equal(i.threads, 1);
  assert.equal(i.active, 0);
  assert.equal(i.signal, "early");
});
test("engagement signal requires repeated independent threads", () => {
  const list = Array.from({ length: 4 }, (_, i) =>
    mail({
      id: String(i),
      threadId: String(i),
      subject:
        i < 2 ? "Registration confirmed: AI meetup" : "AI meetup invitation",
    }),
  );
  assert.equal(analyze(list).find((i) => i.id === "ai")?.signal, "strong");
});
test("bilingual custom topic matching", () => {
  const list = [mail({ subject: "报名成功：摄影讲座", text: "本周摄影展览" })];
  assert.equal(analyze(list).find((i) => i.id === "culture")?.threads, 1);
  assert.equal(
    analyze(list, [{ id: "photo", name: "摄影", keywords: ["摄影"] }]).find(
      (i) => i.id === "photo",
    )?.threads,
    1,
  );
});
test("deduplication preserves existing source ownership", () => {
  const merged = mergeMails(
    [mail()],
    [mail({ source: "new" }), mail({ id: "2" })],
  );
  assert.equal(merged.length, 2);
  assert.equal(merged.find((m) => m.id === "1")?.source, "fixture");
});
test("normalizes reply subjects", () =>
  assert.equal(normalizeSubject("Re: Fwd:  Design News "), "design news"));
test("MIME subject, quoted printable body, date and references decode", async () => {
  const raw =
    "From: Builder <hello@example.com>\r\nSubject: =?UTF-8?B?5oql5ZCN5oiQ5Yqf77yaQUkg5rS75Yqo?=\r\nDate: Tue, 08 Dec 2026 10:00:00 +0000\r\nMessage-ID: <two@example.com>\r\nReferences: <one@example.com>\r\nContent-Type: text/plain; charset=utf-8\r\nContent-Transfer-Encoding: quoted-printable\r\n\r\nA useful =41I workshop.";
  const result = await parseEml(raw, "test");
  assert.ok(result);
  assert.equal(result.threadId, "<one@example.com>");
  assert.match(result.subject, /报名成功/);
  assert.match(result.text, /AI workshop/);
  assert.equal(result.date, "2026-12-08T10:00:00.000Z");
});
test("MBOX parses multiple messages with envelope lines and escaped From", async () => {
  const raw =
    "From one@example.com Tue Dec 8 10:00:00 2026\nFrom: one@example.com\nSubject: AI workshop\nMessage-ID: <1>\n\nHello\n>From inside body\n\nFrom two@example.com Wed Dec 9 10:00:00 2026\nFrom: two@example.com\nSubject: Design meetup\nMessage-ID: <2>\n\nDesign systems";
  const r = await parseFile(file("mail.mbox", raw), "test");
  assert.equal(r.mails.length, 2);
  assert.ok(r.mails.some((m) => m.text.includes("From inside body")));
});
test("multipart HTML renders as plain text without remote content", async () => {
  const raw =
    'From: a@example.com\nSubject: HTML only\nMIME-Version: 1.0\nContent-Type: multipart/alternative; boundary="abc"\n\n--abc\nContent-Type: text/html; charset=utf-8\n\n<style>.a{color:red}</style><p>Hello &amp; welcome</p><img src="https://tracker.example.com/pixel"><script>alert(1)</script>\n--abc--';
  const r = await parseEml(raw, "test");
  assert.ok(r?.text.includes("Hello & welcome"));
  assert.ok(!r?.text.includes("alert"));
  assert.ok(!r?.text.includes("tracker"));
});
test("CSV supports quoted multiline text and escaped quotes", async () => {
  const raw =
    'subject,from,date,text\r\n"AI, design",a@example.com,2026-12-08,"One\nTwo ""quoted"""';
  const r = await parseFile(file("mail.csv", raw), "test");
  assert.equal(r.mails[0].subject, "AI, design");
  assert.equal(r.mails[0].text, 'One\nTwo "quoted"');
  assert.throws(() => csvRows('subject\n"oops'));
});
test("JSON validates rows and ignores object-valued fields", async () => {
  const r = await parseFile(
    file(
      "mail.json",
      JSON.stringify([
        null,
        { subject: "An idea", from: { email: "nope" }, text: "hello" },
        {},
      ]),
    ),
    "test",
  );
  assert.equal(r.mails.length, 1);
  assert.equal(r.skipped, 2);
  assert.equal(r.mails[0].from, "(Unknown sender)");
});
test("JSON backup round trips email identity and text", async () => {
  const original = demoWorkspace();
  const r = await parseFile(
    file("backup.json", JSON.stringify({ version: 1, mails: original.mails })),
    "restore",
  );
  assert.equal(r.mails.length, original.mails.length);
  assert.equal(
    mergeMails(original.mails, r.mails).length,
    original.mails.length,
  );
  assert.ok(r.mails.every((m) => m.source === "restore"));
});
test("unsupported and oversized files fail without partial import", async () => {
  await assert.rejects(
    () => parseFile(file("mail.zip", "abc"), "test"),
    /Unzip/,
  );
  await assert.rejects(
    () =>
      parseFile(
        { name: "a.mbox", size: MAX_FILE_BYTES + 1, text: async () => "" },
        "test",
      ),
    /80 MB/,
  );
  await assert.rejects(
    () => parseFile(file("empty.eml", "garbage"), "test"),
    /No readable/,
  );
  await assert.rejects(
    () => parseFile(file("bad.json", "{}"), "test"),
    /array/,
  );
});
test("invalid dates are unknown rather than invented", () =>
  assert.equal(
    normalizeMail({ subject: "mail", date: "not a date" }, "test")?.date,
    "",
  ));
test("activity uses actual latest email month and includes zero months", () => {
  const a = activity([mail({ date: "2026-01-01T00:00:00.000Z" })]);
  assert.equal(a.length, 6);
  assert.equal(a[5].key, "2026-01");
  assert.equal(a[5].count, 1);
  assert.equal(a[0].count, 0);
});
test("sample inbox is explicit fiction and exercises all main views", () => {
  const w = demoWorkspace();
  assert.equal(w.sources[0].kind, "demo");
  assert.ok(analyze(w.mails).length >= 5);
  assert.ok(events(w.mails).some((e) => e.status === "registered"));
  assert.ok(threadCount(w.mails) < w.mails.length);
});
test("HTML stripping removes executable text", () =>
  assert.equal(plainText("<script>alert(1)</script><p>Good</p>"), "Good"));
test("custom sources can be matched by sender domain", () => {
  const i = analyze(
    [mail({ subject: "An invitation", text: "See you soon." })],
    [{ id: "luma", name: "Luma", keywords: ["lu.ma"] }],
  );
  assert.equal(i.find((i) => i.id === "luma")?.threads, 1);
});
