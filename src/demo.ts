import type { Workspace, Mail } from "./types";
const entries: [string, string, string, string, string?][] = [
  [
    "2026-12-08",
    "You’re in: Small teams, big ideas",
    "Luma <calendar@lu.ma>",
    "Your registration is confirmed for Small teams, big ideas. Join 30 founders building thoughtful AI products. A relaxed dinner and honest conversations in San Francisco.",
  ],
  [
    "2026-12-06",
    "AI builders: an evening of experiments",
    "Luma <calendar@lu.ma>",
    "Join our AI meetup for demos of open source tools, LLM experiments, and small useful projects. RSVP to attend.",
  ],
  [
    "2026-12-02",
    "Registration confirmed: Weekend AI hackathon",
    "Luma <calendar@lu.ma>",
    "Your registration is confirmed. Bring an idea and build with local developers. An AI agents hackathon in San Francisco.",
  ],
  [
    "2026-11-28",
    "Re: Weekend AI hackathon",
    "Maya <maya@example.com>",
    "Looking forward to the hackathon. Our team is building an open source AI agent for independent bookstores.",
    "demo-2",
  ],
  [
    "2026-11-22",
    "Designing tools that feel human",
    "Fieldnotes <notes@example.com>",
    "This week: design that gets out of the way. A conversation about typography, interaction design, and quiet software.",
  ],
  [
    "2026-11-18",
    "You’re going: Independent founders supper",
    "Luma <calendar@lu.ma>",
    "Registration confirmed for our founders dinner. A small supper club for startup founders, designers, and independent makers.",
  ],
  [
    "2026-11-12",
    "New perspectives in product design",
    "Design Dispatch <hello@design.example.com>",
    "Three thoughtful design projects and a look at everyday typography. Explore the process behind a new creative tool.",
  ],
  [
    "2026-11-04",
    "Registration confirmed: Build an AI assistant",
    "Luma <calendar@lu.ma>",
    "You are registered for our hands-on AI workshop. Build useful tools with LLM APIs and meet fellow developers.",
  ],
  [
    "2026-10-27",
    "A Saturday on the trail",
    "Trail Club <walk@trail.example.com>",
    "Our next hiking trip explores a gentle coastal trail. Join the outdoor group for fresh air and a long walk.",
  ],
  [
    "2026-10-20",
    "You’re in: Design systems, in practice",
    "Luma <calendar@lu.ma>",
    "Your registration is confirmed for our design workshop. Practical Figma techniques, typography, and a small group critique.",
  ],
  [
    "2026-10-12",
    "The independent maker’s notebook",
    "Fieldnotes <notes@example.com>",
    "A collection of founder stories and useful tools. How small startup teams stay focused on what matters.",
  ],
  [
    "2026-10-04",
    "Registration confirmed: AI demo night",
    "Luma <calendar@lu.ma>",
    "You are registered for AI demo night. Watch founders show their latest AI agents and open source projects.",
  ],
  [
    "2026-09-24",
    "An invitation to the autumn gallery walk",
    "Gallery Weekend <art@gallery.example.com>",
    "Our new photography exhibition opens this weekend. Visit three local galleries and meet the artists.",
  ],
  [
    "2026-09-17",
    "Better questions, better products",
    "Design Dispatch <hello@design.example.com>",
    "This issue explores research, design, and the importance of staying curious. A reading list for creative people.",
  ],
  [
    "2026-09-05",
    "You’re going: Builders coffee morning",
    "Luma <calendar@lu.ma>",
    "Your registration is confirmed. Coffee and conversation with AI builders and startup founders.",
  ],
  [
    "2026-08-23",
    "Summer reading: the art of noticing",
    "Fieldnotes <notes@example.com>",
    "A reading list for a slower summer. Join our book club discussion on creativity, attention, and everyday design.",
  ],
  [
    "2026-08-11",
    "Your next trail starts here",
    "Trail Club <walk@trail.example.com>",
    "A guide to hiking in the Bay Area. Three outdoor trails for your next weekend escape.",
  ],
  [
    "2026-07-28",
    "You’re in: A night for independent makers",
    "Luma <calendar@lu.ma>",
    "Your registration is confirmed for our founder meetup. Meet startup builders working on thoughtful software.",
  ],
  [
    "2026-07-14",
    "What makes a good interface?",
    "Design Dispatch <hello@design.example.com>",
    "Design observations from everyday life. Thoughtful typography and small details that make software feel personal.",
  ],
  [
    "2026-12-01",
    "Your December account statement",
    "Example Bank <notice@bank.example.com>",
    "Your monthly statement is ready. Log in to view your balance.",
  ],
  [
    "2026-11-01",
    "Your November account statement",
    "Example Bank <notice@bank.example.com>",
    "Your monthly statement is ready. Log in to view your balance.",
  ],
  [
    "2026-10-09",
    "Cancelled: Evening gallery conversation",
    "Gallery Weekend <art@gallery.example.com>",
    "The gallery event has been cancelled. We hope to see you at our next exhibition.",
  ],
];
export function demoWorkspace(): Workspace {
  const mails: Mail[] = entries.map((e, i) => ({
    id: `demo-${i}`,
    threadId: e[4] || `demo-${i}`,
    subject: e[1],
    from: e[2],
    date: `${e[0]}T18:00:00.000Z`,
    text: e[3],
    source: "demo",
  }));
  return {
    version: 1,
    mails,
    sources: [
      {
        id: "demo",
        name: "A curious builder’s inbox",
        kind: "demo",
        count: mails.length,
        importedAt: new Date().toISOString(),
      },
    ],
    customTopics: [],
    reviews: {},
    name: "",
  };
}
