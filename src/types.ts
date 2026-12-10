export type Lang = "en" | "zh";
export interface Mail {
  id: string;
  threadId: string;
  subject: string;
  from: string;
  date: string;
  text: string;
  source: string;
  labels?: string[];
}
export interface Source {
  id: string;
  name: string;
  kind: "file" | "gmail" | "demo";
  count: number;
  importedAt: string;
}
export interface CustomTopic {
  id: string;
  name: string;
  keywords: string[];
}
export interface Workspace {
  version: 1;
  mails: Mail[];
  sources: Source[];
  customTopics: CustomTopic[];
  reviews: Record<string, "confirmed" | "hidden">;
  name: string;
}
export interface Topic {
  id: string;
  name: string;
  zh: string;
  color: string;
  keywords: string[];
}
export interface Insight extends Topic {
  mails: Mail[];
  threads: number;
  active: number;
  score: number;
  signal: "strong" | "developing" | "early";
}
export interface EventItem {
  id: string;
  title: string;
  date: string;
  status: "registered" | "cancelled" | "invited";
  mail: Mail;
}
export const emptyWorkspace = (): Workspace => ({
  version: 1,
  mails: [],
  sources: [],
  customTopics: [],
  reviews: {},
  name: "",
});
