import type { Mail, Topic, Insight, CustomTopic, EventItem } from "./types";
export const TOPICS: Topic[] = [
  {
    id: "ai",
    name: "AI & building",
    zh: "AI 与开发",
    color: "green",
    keywords: [
      "artificial intelligence",
      "machine learning",
      "llm",
      "ai agents",
      "generative ai",
      "ai builder",
      "ai meetup",
      " ai ",
      "人工智能",
      "大模型",
      "智能体",
      "hackathon",
      "open source",
      "developer",
      "coding",
      "开发者",
      "编程",
      "黑客松",
    ],
  },
  {
    id: "design",
    name: "Design & creativity",
    zh: "设计与创意",
    color: "purple",
    keywords: [
      "design",
      "figma",
      "typography",
      "creative",
      "illustration",
      "ux ",
      "设计",
      "创意",
      "插画",
    ],
  },
  {
    id: "founders",
    name: "Startups & founders",
    zh: "创业与创始人",
    color: "orange",
    keywords: [
      "founder",
      "startup",
      "venture",
      "entrepreneur",
      "pitch night",
      "demo day",
      "创业",
      "创始人",
      "融资",
    ],
  },
  {
    id: "outdoors",
    name: "Outdoors & movement",
    zh: "户外与运动",
    color: "blue",
    keywords: [
      "hiking",
      "trail",
      "running club",
      "cycling",
      "outdoor",
      "climbing",
      "marathon",
      "徒步",
      "跑步",
      "骑行",
      "户外",
      "攀岩",
    ],
  },
  {
    id: "culture",
    name: "Arts & culture",
    zh: "艺术与文化",
    color: "pink",
    keywords: [
      "gallery",
      "exhibition",
      "museum",
      "concert",
      "jazz",
      "film festival",
      "photography",
      "艺术",
      "展览",
      "音乐",
      "摄影",
      "电影节",
    ],
  },
  {
    id: "food",
    name: "Food & gathering",
    zh: "美食与聚会",
    color: "yellow",
    keywords: [
      "supper club",
      "dinner",
      "tasting",
      "coffee",
      "cooking",
      "restaurant",
      "food",
      "晚餐",
      "咖啡",
      "美食",
      "烹饪",
    ],
  },
  {
    id: "learning",
    name: "Learning & ideas",
    zh: "学习与思考",
    color: "blue",
    keywords: [
      "workshop",
      "course",
      "book club",
      "reading",
      "lecture",
      "seminar",
      "学习",
      "读书",
      "课程",
      "讲座",
    ],
  },
  {
    id: "travel",
    name: "Travel & places",
    zh: "旅行与目的地",
    color: "orange",
    keywords: [
      "itinerary",
      "flight",
      "hotel",
      "travel",
      "boarding pass",
      "旅行",
      "航班",
      "酒店",
      "行程",
    ],
  },
];
export const normalizeSubject = (s: string) =>
  s
    .replace(/^(?:(?:re|fw|fwd|回复|转发):\s*)+/gi, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
export function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}
export function threadCount(mails: Mail[]) {
  return new Set(mails.map((m) => m.threadId || normalizeSubject(m.subject)))
    .size;
}
export function eventStatus(m: Mail): EventItem["status"] {
  const s = m.subject.toLowerCase();
  const body = m.text.slice(0, 1600).toLowerCase();
  if (/cancelled|canceled|cancellation|已取消|活动取消/.test(s))
    return "cancelled";
  if (
    /you(?:'|’)re (?:in|going|registered)|registration confirmed|rsvp confirmed|ticket confirmation|your ticket|you are registered|报名成功|报名确认|注册成功/.test(
      s,
    )
  )
    return "registered";
  if (
    /^(confirmation|confirmed):/.test(s) &&
    /event|luma|lu\.ma|ticket|活动/.test(m.from + " " + body)
  )
    return "registered";
  return "invited";
}
export function isEvent(m: Mail) {
  return (
    /(?:^|[.@<])(?:lu\.ma|luma\.com)|eventbrite/i.test(m.from) ||
    /meetup|rsvp|your ticket|registration confirmed|活动邀请|报名成功|报名确认|活动取消/i.test(
      m.subject,
    )
  );
}
export function evidenceStrength(m: Mail) {
  return eventStatus(m) === "registered"
    ? 3
    : /^re:|^回复:/i.test(m.subject)
      ? 2
      : 1;
}
export function analyze(mails: Mail[], custom: CustomTopic[] = []): Insight[] {
  const defs = [
    ...TOPICS,
    ...custom.map((t) => ({ ...t, zh: t.name, color: "green" })),
  ];
  return defs
    .map((t) => {
      const matching = mails.filter((m) => {
        const hay =
          ` ${m.subject} ${m.from} ${m.text.slice(0, 12000)} `.toLowerCase();
        return t.keywords.some((k) => hay.includes(k.toLowerCase()));
      });
      const threads = threadCount(matching);
      const active = new Set(
        matching.filter((m) => evidenceStrength(m) > 1).map((m) => m.threadId),
      ).size;
      const score = threads + active * 2;
      return {
        ...t,
        mails: matching,
        threads,
        active,
        score,
        signal:
          threads >= 4 && active >= 2
            ? "strong"
            : threads >= 3 || active > 0
              ? "developing"
              : "early",
      } as Insight;
    })
    .filter((t) => t.mails.length)
    .sort((a, b) => b.score - a.score || b.threads - a.threads);
}
export function events(mails: Mail[]): EventItem[] {
  const groups = new Map<string, Mail[]>();
  for (const m of mails.filter(isEvent)) {
    const key = m.threadId || normalizeSubject(m.subject);
    groups.set(key, [...(groups.get(key) || []), m]);
  }
  return [...groups.values()]
    .map((ms) => {
      const sorted = ms.sort((a, b) => b.date.localeCompare(a.date));
      const latest = sorted[0];
      const chosen =
        eventStatus(latest) === "cancelled"
          ? latest
          : sorted.find((m) => eventStatus(m) === "registered") || latest;
      return {
        id: chosen.id,
        title: chosen.subject.replace(
          /^(?:you(?:'|’)re (?:in|going)|registration confirmed|rsvp confirmed|your ticket|invitation|confirmed|报名成功|报名确认)[:!\s–-]*/i,
          "",
        ),
        date: chosen.date,
        status: eventStatus(chosen),
        mail: chosen,
      };
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}
export function mergeMails(existing: Mail[], incoming: Mail[]) {
  const result = new Map(existing.map((m) => [m.id, m]));
  for (const m of incoming) if (!result.has(m.id)) result.set(m.id, m);
  return [...result.values()].sort((a, b) => b.date.localeCompare(a.date));
}
export function topSenders(mails: Mail[]) {
  const out = new Map<string, number>();
  mails.forEach((m) => out.set(m.from, (out.get(m.from) || 0) + 1));
  return [...out.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
}
export function discoveredTerms(mails: Mail[]) {
  const stop = new Set(
    "your with from this that about have join news update invitation confirmed registration reminder thank thanks hello weekly daily monthly the and for you our are new now see get how all more can will what into its".split(
      " ",
    ),
  );
  const counts = new Map<string, Set<string>>();
  mails.forEach((m) => {
    const words = normalizeSubject(m.subject).match(/[a-z][a-z-]{3,24}/g) || [];
    for (const word of new Set(words)) {
      if (stop.has(word)) continue;
      const ids = counts.get(word) || new Set();
      ids.add(m.threadId);
      counts.set(word, ids);
    }
  });
  return [...counts]
    .filter(([, ids]) => ids.size >= 2)
    .sort((a, b) => b[1].size - a[1].size)
    .slice(0, 12)
    .map(([word, ids]) => ({ word, count: ids.size }));
}
export function activity(mails: Mail[]) {
  const dated = mails.filter((m) => m.date && !isNaN(Date.parse(m.date)));
  const last = dated.length
    ? new Date(Math.max(...dated.map((m) => Date.parse(m.date))))
    : new Date();
  return Array.from({ length: 6 }, (_, i) => {
    const d = new Date(
      Date.UTC(last.getUTCFullYear(), last.getUTCMonth() - 5 + i, 1),
    );
    const key = d.toISOString().slice(0, 7);
    return {
      key,
      date: d,
      count: dated.filter((m) => m.date.startsWith(key)).length,
    };
  });
}
