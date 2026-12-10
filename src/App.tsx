import { useEffect, useMemo, useRef, useState } from "react";
import { get, set, del } from "idb-keyval";
import {
  BookOpen,
  Compass,
  Layers,
  Mail,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Upload,
  X,
  Check,
  ChevronRight,
  Download,
  ExternalLink,
  Globe,
  CalendarDays,
  SlidersHorizontal,
  Trash2,
  FileText,
  Info,
  LoaderCircle,
  Menu,
  Leaf,
  Command,
  RotateCcw,
  CheckCircle2,
  Link2,
  Inbox,
  Bookmark,
  EyeOff,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { Workspace, Lang, Insight, Mail as MailType } from "./types";
import { emptyWorkspace } from "./types";
import {
  analyze,
  activity,
  discoveredTerms,
  events,
  mergeMails,
  threadCount,
  topSenders,
  eventStatus,
} from "./analysis";
import { demoWorkspace } from "./demo";
import type { ImportResult } from "./importer";
import {
  authorize,
  configuredClientId,
  disconnectGoogle,
  importGmail,
  loadGoogle,
} from "./gmail";
type Page = "overview" | "interests" | "events" | "library" | "sources";
type Modal =
  "source" | "guide" | "privacy" | "settings" | "topic" | "clear" | null;
const STORAGE = "postscript-workspace-v1";
function saveDownload(
  name: string,
  content: string,
  type = "application/json",
) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function Mark() {
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path
        d="M8 26V6h11c11 0 11 14 0 14H8m0-7h17"
        stroke="currentColor"
        strokeWidth="2.4"
      />
    </svg>
  );
}
function App() {
  const [lang, setLang] = useState<Lang>(() =>
    localStorage.getItem("postscript-language") === "zh" ? "zh" : "en",
  );
  const t = (en: string, zh: string) => (lang === "zh" ? zh : en);
  const [workspace, setWorkspace] = useState<Workspace>(emptyWorkspace);
  const [ready, setReady] = useState(false);
  const [page, setPage] = useState<Page>("overview");
  const [modal, setModal] = useState<Modal>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [mail, setMail] = useState<MailType | null>(null);
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");
  const [mobile, setMobile] = useState(false);
  const [query, setQuery] = useState("");
  const [period, setPeriod] = useState("all");
  const [eventFilter, setEventFilter] = useState("all");
  const [libraryTopic, setLibraryTopic] = useState("all");
  const [libraryPage, setLibraryPage] = useState(1);
  const [busy, setBusy] = useState("");
  const [percent, setPercent] = useState(0);
  const [clientId, setClientId] = useState(configuredClientId);
  const [googleReady, setGoogleReady] = useState(false);
  const [gmailQuery, setGmailQuery] = useState(
    "newer_than:1y -in:spam -in:trash",
  );
  const [gmailLimit, setGmailLimit] = useState("500");
  const [editingTopic, setEditingTopic] = useState<string | null>(null);
  const [topicName, setTopicName] = useState("");
  const [topicKeywords, setTopicKeywords] = useState("");
  const [drag, setDrag] = useState(false);
  const gmailAttempt = useRef(0);
  const fileInput = useRef<HTMLInputElement>(null);
  const worker = useRef<Worker | null>(null);
  const abort = useRef<AbortController | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const saveQueue = useRef(Promise.resolve());
  const modalRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    get<Workspace>(STORAGE)
      .then((w) => {
        if (w?.version === 1 && Array.isArray(w.mails)) setWorkspace(w);
      })
      .catch(() =>
        setError(
          t(
            "Device storage is unavailable. Changes may not survive a refresh.",
            "设备存储不可用，刷新后数据可能丢失。",
          ),
        ),
      )
      .finally(() => setReady(true));
    return () => {
      worker.current?.terminate();
      abort.current?.abort();
    };
  }, []);
  useEffect(() => {
    if (!ready) return;
    saveQueue.current = saveQueue.current
      .then(() => set(STORAGE, workspace))
      .catch(() =>
        setError(
          t(
            "Could not save on this device. Export a backup before leaving.",
            "无法保存到此设备。离开前请导出备份。",
          ),
        ),
      );
  }, [workspace, ready]);
  useEffect(() => {
    document.documentElement.lang = lang;
    localStorage.setItem("postscript-language", lang);
  }, [lang]);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(""), 5500);
    return () => clearTimeout(id);
  }, [toast]);
  useEffect(() => {
    setLibraryPage(1);
  }, [query, period, libraryTopic]);
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (mail) setMail(null);
        else if (selected) setSelected(null);
        else if (!busy) setModal(null);
        setMobile(false);
      }
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setPage("library");
        setTimeout(() => searchRef.current?.focus(), 0);
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [busy, mail, selected]);
  useEffect(() => {
    if (!modal && !selected && !mail) return;
    const prev = document.activeElement as HTMLElement;
    const root = modalRef.current;
    const focusable = () =>
      root?.querySelectorAll<HTMLElement>(
        'button:not([disabled]),a[href],input,select,textarea,summary,[tabindex="0"]',
      );
    focusable()?.[0]?.focus();
    const trap = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const els = focusable();
      if (!els?.length) return;
      const first = els[0],
        last = els[els.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", trap);
    const prior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", trap);
      document.body.style.overflow = prior;
      prev?.focus();
    };
  }, [modal, selected, mail]);
  const isDemo = workspace.sources.some((s) => s.kind === "demo");
  const hasData = workspace.mails.length > 0;
  const scoped = useMemo(() => {
    if (period === "all") return workspace.mails;
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - Number(period));
    return workspace.mails.filter(
      (m) => m.date && Date.parse(m.date) >= cutoff.valueOf(),
    );
  }, [workspace.mails, period]);
  const allInsights = useMemo(
    () => analyze(scoped, workspace.customTopics),
    [scoped, workspace.customTopics],
  );
  const insights = allInsights.filter(
    (i) => workspace.reviews[i.id] !== "hidden",
  );
  const selectedInsight = allInsights.find((i) => i.id === selected);
  const eventList = useMemo(() => events(scoped), [scoped]);
  const chart = useMemo(() => activity(scoped), [scoped]);
  const terms = useMemo(() => discoveredTerms(scoped), [scoped]);
  const senders = useMemo(() => topSenders(scoped), [scoped]);
  const visibleMails = useMemo(() => {
    let list =
      libraryTopic === "all"
        ? scoped
        : allInsights.find((i) => i.id === libraryTopic)?.mails || [];
    if (query.trim()) {
      const q = query.toLowerCase();
      list = list.filter((m) =>
        (m.subject + " " + m.from + " " + m.text).toLowerCase().includes(q),
      );
    }
    return [...list].sort((a, b) => b.date.localeCompare(a.date));
  }, [scoped, query, libraryTopic, allInsights]);
  const niceDate = (s: string) =>
    s
      ? new Date(s).toLocaleDateString(lang === "zh" ? "zh-CN" : "en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        })
      : t("Date unknown", "日期未知");
  const label = (i: Insight) => (lang === "zh" ? i.zh : i.name);
  const sig = (s: string) =>
    s === "strong"
      ? t("Repeated engagement", "重复参与信号")
      : s === "developing"
        ? t("Emerging pattern", "逐渐形成的模式")
        : t("Early signal", "初步信号");
  const notify = (s: string) => setToast(s);
  function go(p: Page) {
    setPage(p);
    setMobile(false);
    setQuery("");
    window.scrollTo({ top: 0 });
  }
  function startDemo() {
    if (hasData && !isDemo) {
      notify(
        t(
          "Your own mail is already loaded. Clear the workspace in Settings to try the example.",
          "已有你的邮件，请先在设置中清空工作区再体验示例。",
        ),
      );
      return;
    }
    setWorkspace(demoWorkspace());
    setPeriod("all");
    setPage("overview");
    setModal(null);
    notify(
      t(
        "Example inbox opened. Every message here is fictional.",
        "已打开示例邮箱，所有邮件均为虚构。",
      ),
    );
  }
  function addImport(
    mails: MailType[],
    source: { id: string; name: string; kind: "file" | "gmail" },
    warnings: string[] = [],
  ) {
    setWorkspace((w) => {
      const base = isDemo ? emptyWorkspace() : w;
      const merged = mergeMails(base.mails, mails);
      const added = merged.length - base.mails.length;
      if (!added) {
        notify(
          t(
            "No new emails. These messages are already in your library.",
            "没有新邮件，这些邮件已在资料库中。",
          ),
        );
        return base;
      }
      notify(
        t(
          `${added} emails added.${warnings.length ? " " + warnings.join(" ") : ""}`,
          `已添加 ${added} 封邮件。${warnings.length ? " 部分记录跳过，详情见导入提示。" : ""}`,
        ),
      );
      return {
        ...base,
        mails: merged,
        sources: [
          ...base.sources,
          { ...source, count: added, importedAt: new Date().toISOString() },
        ],
      };
    });
    setPage("overview");
    setPeriod("all");
    setModal(null);
    setBusy("");
    setPercent(0);
  }
  function importFiles(files: File[]) {
    if (!files.length || busy) return;
    if (files.length > 30) {
      setError(
        t("Import up to 30 files at a time.", "每次最多导入 30 个文件。"),
      );
      return;
    }
    if (files.reduce((n, f) => n + f.size, 0) > 100 * 1024 * 1024) {
      setError(
        t(
          "Choose files totaling less than 100 MB.",
          "所选文件总大小需小于 100 MB。",
        ),
      );
      return;
    }
    setError("");
    const id = crypto.randomUUID();
    setBusy(t("Reading your mail on this device…", "正在本设备读取邮件…"));
    setPercent(0);
    const w = new Worker(new URL("./import.worker.ts", import.meta.url), {
      type: "module",
    });
    worker.current = w;
    w.onmessage = (e) => {
      if (e.data.type === "progress") {
        setBusy(t(`Reading ${e.data.file}`, `正在读取 ${e.data.file}`));
        setPercent(e.data.percent);
      }
      if (e.data.type === "error") {
        setError(e.data.message);
        setBusy("");
        w.terminate();
        worker.current = null;
      }
      if (e.data.type === "done") {
        const results = e.data.results as ImportResult[];
        const mails = results.flatMap((r) => r.mails);
        if (mails.length + (!isDemo ? workspace.mails.length : 0) > 30000) {
          setError(
            t(
              "The workspace limit is 30,000 messages. Use a smaller export.",
              "工作区最多容纳 30,000 封邮件，请选择更小的导出文件。",
            ),
          );
          setBusy("");
        } else
          addImport(
            mails,
            {
              id,
              name:
                files.length === 1
                  ? files[0].name
                  : `${files.length} mail files`,
              kind: "file",
            },
            results.flatMap((r) => r.warnings),
          );
        w.terminate();
        worker.current = null;
      }
    };
    w.onerror = () => {
      setError(
        t(
          "Import stopped unexpectedly. Try a smaller file.",
          "导入意外停止，请尝试更小的文件。",
        ),
      );
      setBusy("");
      w.terminate();
      worker.current = null;
    };
    w.postMessage({ files, source: id });
  }
  function cancelImport() {
    gmailAttempt.current++;
    worker.current?.terminate();
    worker.current = null;
    abort.current?.abort();
    abort.current = null;
    setBusy("");
    setPercent(0);
    notify(
      t(
        "Import cancelled. Your existing library is unchanged.",
        "已取消导入，现有资料库未改变。",
      ),
    );
  }
  async function connectGmail() {
    const attempt = ++gmailAttempt.current;
    setError("");
    setBusy(t("Waiting for Google authorization…", "等待 Google 授权…"));
    try {
      await authorize(clientId.trim());
      if (attempt !== gmailAttempt.current) {
        disconnectGoogle();
        return;
      }
      const control = new AbortController();
      abort.current = control;
      const id = crypto.randomUUID();
      const mails = await importGmail(
        gmailQuery,
        Number(gmailLimit),
        id,
        control.signal,
        (n, total) => {
          setBusy(
            t(
              `Reading Gmail · ${n} of ${total}`,
              `正在读取 Gmail · ${n} / ${total}`,
            ),
          );
          setPercent(total ? Math.round((n / total) * 100) : 0);
        },
      );
      if (!mails.length) {
        setBusy("");
        notify(
          t(
            "No emails matched this query. Try a wider date range.",
            "没有匹配的邮件，请扩大日期范围。",
          ),
        );
        return;
      }
      if (workspace.mails.length + mails.length > 30000)
        throw new Error("The workspace limit is 30,000 messages.");
      addImport(mails, { id, name: "Gmail", kind: "gmail" });
    } catch (e) {
      if (attempt !== gmailAttempt.current) return;
      if (!(e instanceof DOMException && e.name === "AbortError"))
        setError(e instanceof Error ? e.message : "Gmail import failed.");
      setBusy("");
    } finally {
      abort.current = null;
    }
  }
  function exportProfile() {
    const content = [
      `# ${workspace.name || "My"} Postscript profile`,
      isDemo
        ? "Fictional example data"
        : "Based on mail imported on this device",
      `Generated ${new Date().toISOString()}`,
      `\n${scoped.length} messages · ${threadCount(scoped)} threads\n`,
      "These are email patterns, not facts about personality. Receiving mail does not prove interest.\n",
      ...insights.map(
        (i) =>
          `## ${label(i)}\n${i.threads} threads; ${i.active} threads contain registration confirmations or replies. ${workspace.reviews[i.id] === "confirmed" ? "Confirmed by you." : ""}\n${i.mails
            .slice(0, 20)
            .map((m) => `- ${m.subject} — ${m.from} (${niceDate(m.date)})`)
            .join("\n")}`,
      ),
    ].join("\n");
    saveDownload("postscript-profile.md", content, "text/markdown");
    notify(
      t(
        "Profile exported. It includes subjects and sender names.",
        "画像已导出，包含邮件标题和发件人。",
      ),
    );
  }
  function removeSource(id: string) {
    setWorkspace((w) => ({
      ...w,
      mails: w.mails.filter((m) => m.source !== id),
      sources: w.sources.filter((s) => s.id !== id),
    }));
    notify(
      t(
        "Source and its imported messages removed from this device.",
        "已从本设备删除数据源及其邮件。",
      ),
    );
  }
  const nav: [Page, string, string, LucideIcon][] = [
    ["overview", "Overview", "概览", Compass],
    ["interests", "Your interests", "你的兴趣", Bookmark],
    ["events", "Events", "活动", CalendarDays],
    ["library", "Email library", "邮件资料库", Mail],
    ["sources", "Data sources", "数据源", Layers],
  ];
  const title = nav.find((n) => n[0] === page);
  const top = insights.slice(0, 3);
  return (
    <div className="app">
      <aside className={`sidebar ${mobile ? "open" : ""}`}>
        <a
          href="#"
          className="brand"
          onClick={(e) => {
            e.preventDefault();
            go("overview");
          }}
        >
          <span className="brand-mark">
            <Mark />
          </span>
          postscript<span className="brand-period">.</span>
        </a>
        <div className="workspace-tag">
          <span className="avatar">
            <Leaf size={15} />
          </span>
          <div>
            {t("Personal space", "个人空间")}
            <small>{t("A little more like you", "更了解你一点")}</small>
          </div>
        </div>
        <div className="nav-label">{t("YOUR ATLAS", "你的图谱")}</div>
        <nav>
          {nav.map(([id, en, zh, Icon]) => (
            <button
              key={id}
              onClick={() => go(id)}
              className={page === id ? "active" : ""}
            >
              <Icon size={19} />
              <span>{t(en, zh)}</span>
              {id === "sources" && hasData && (
                <span className="nav-count">{workspace.sources.length}</span>
              )}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="privacy-note">
            <ShieldCheck size={19} />
            <p>
              {t("Your inbox. Your business.", "你的邮箱，由你掌控。")}
              <small>
                {t("Mail stays on this device.", "邮件保留在此设备。")}
              </small>
            </p>
          </div>
          <button className="nav-quiet" onClick={() => setModal("guide")}>
            <BookOpen size={18} />
            {t("A quick field guide", "快速使用指南")}
          </button>
          <button className="nav-quiet" onClick={() => setModal("settings")}>
            <Settings size={18} />
            {t("Settings & privacy", "设置与隐私")}
          </button>
          <a
            className="source-link"
            href="https://github.com/Jameslovecs/postscript"
            target="_blank"
            rel="noreferrer"
          >
            {t("Made to be yours · Open source", "为你而做 · 开源")}
          </a>
        </div>
      </aside>
      {mobile && (
        <button
          className="mobile-scrim"
          aria-label="Close menu"
          onClick={() => setMobile(false)}
        />
      )}
      <div className="shell">
        <header className="topbar">
          <div className="breadcrumb">
            <button
              className="icon-button mobile-menu"
              aria-label="Open menu"
              onClick={() => setMobile(true)}
            >
              <Menu size={20} />
            </button>
            <span>{t("Personal space", "个人空间")}</span>
            <ChevronRight size={14} />
            <strong>{t(title?.[1] || "", title?.[2] || "")}</strong>
          </div>
          <div className="top-actions">
            <button
              className="language"
              onClick={() => setLang(lang === "en" ? "zh" : "en")}
            >
              <Globe size={15} />
              {lang === "en" ? "中文" : "English"}
            </button>
            <span className="private-pill">
              <ShieldCheck size={14} />
              {t("On-device", "本地处理")}
            </span>
          </div>
        </header>
        {isDemo && (
          <div className="demo-banner">
            <span>
              <Info size={15} />
              {t(
                "You’re exploring a fictional inbox. Bring your own mail to make it personal.",
                "你正在浏览虚构的示例邮箱。导入自己的邮件，让画像更真实。",
              )}
            </span>
            <button onClick={() => setModal("source")}>
              {t("Add your mail", "添加你的邮件")}
              <Plus size={14} />
            </button>
          </div>
        )}
        <main id="main">
          <div className="page-heading">
            <div>
              <div className="eyebrow">
                {t("A PERSONAL PERSPECTIVE", "一个属于你的视角")}
              </div>
              <h1>
                {page === "overview"
                  ? hasData
                    ? t("The things you gravitate to.", "那些让你感兴趣的事。")
                    : t(
                        "There’s a little of you\nin your inbox.",
                        "你的邮箱里，\n藏着你的兴趣。",
                      )
                  : t(title?.[1] || "", title?.[2] || "")}
              </h1>
              <p>
                {page === "overview"
                  ? t(
                      "Connect the dots between what lands in your inbox and what matters to you.",
                      "从邮件中的点滴，发现那些真正与你有关的事。",
                    )
                  : page === "interests"
                    ? t(
                        "Patterns worth noticing. You have the final word.",
                        "值得留意的模式，由你决定是否准确。",
                      )
                    : page === "events"
                      ? t(
                          "Invitations, registrations, and the communities you keep coming back to.",
                          "活动邀请、报名记录，以及你反复关注的社群。",
                        )
                      : page === "library"
                        ? t(
                            "The original words behind every observation.",
                            "每一个观察背后的原始邮件。",
                          )
                        : t(
                            "Bring your history. Keep it in your hands.",
                            "带来你的过往，把数据留在自己手中。",
                          )}
              </p>
            </div>
            <div className="heading-actions">
              {hasData && page !== "sources" && (
                <select
                  aria-label={t("Date range", "日期范围")}
                  value={period}
                  onChange={(e) => setPeriod(e.target.value)}
                >
                  <option value="all">{t("All time", "所有时间")}</option>
                  <option value="90">{t("Last 90 days", "最近 90 天")}</option>
                  <option value="365">{t("Last year", "最近一年")}</option>
                </select>
              )}
              <button
                className="button primary"
                onClick={() => setModal("source")}
              >
                <Plus size={17} />
                {t("Add a source", "添加数据源")}
              </button>
            </div>
          </div>
          {error && (
            <div className="error" role="alert">
              <Info size={18} />
              <span>{error}</span>
              <button
                className="icon-button"
                aria-label="Dismiss error"
                onClick={() => setError("")}
              >
                <X size={17} />
              </button>
            </div>
          )}
          {!ready ? (
            <div className="empty">
              <LoaderCircle className="spin" />
              {t("Opening your space…", "正在打开你的空间…")}
            </div>
          ) : !hasData && page !== "sources" ? (
            <>
              <section className="welcome-grid">
                <div className="welcome-copy">
                  <span className="tag green">
                    {t(
                      "LESS NOISE, MORE SELF-KNOWLEDGE",
                      "少一点杂讯，多一点了解",
                    )}
                  </span>
                  <h2>
                    {t(
                      "An inbox full of clues.\nA clearer picture of you.",
                      "从满满的邮件，\n看见清晰的自己。",
                    )}
                  </h2>
                  <p>
                    {t(
                      "That Luma invitation. The newsletter you keep coming back to. A thread about an idea you can’t shake. See the interests connecting them all.",
                      "一封 Luma 活动邀请、一份持续关注的通讯、一段念念不忘的讨论。看看它们如何串起你的兴趣。",
                    )}
                  </p>
                  <div className="welcome-actions">
                    <button
                      className="button primary"
                      onClick={() => setModal("source")}
                    >
                      <Upload size={17} />
                      {t("Bring your mail", "导入你的邮件")}
                    </button>
                    <button className="button" onClick={startDemo}>
                      {t("Explore an example", "浏览示例")}
                    </button>
                  </div>
                  <span className="fine">
                    <ShieldCheck size={14} />
                    {t(
                      "No account. No subscription. Your mail stays here.",
                      "无需账号，无需订阅。邮件保留在本设备。",
                    )}
                  </span>
                </div>
                <div
                  className="atlas-art"
                  aria-label={t(
                    "Illustration of email connecting to interests",
                    "邮件与兴趣相连的示意图",
                  )}
                >
                  <div className="orbit one" />
                  <div className="orbit two" />
                  <div className="art-center">
                    <Mark />
                    <span>you</span>
                  </div>
                  <div className="art-note art-ai">
                    <span className="mini-icon green">
                      <Command size={20} />
                    </span>
                    <span>
                      {t("Ideas worth building", "值得实现的想法")}
                      <small>AI & making</small>
                    </span>
                  </div>
                  <div className="art-note art-design">
                    <span className="mini-icon purple">
                      <Layers size={20} />
                    </span>
                    <span>
                      {t("An eye for design", "对设计的好奇")}
                      <small>Design & creativity</small>
                    </span>
                  </div>
                  <div className="art-note art-coffee">
                    <span className="mini-icon orange">
                      <CalendarDays size={20} />
                    </span>
                    <span>
                      {t("Good company", "志同道合的人")}
                      <small>People & gatherings</small>
                    </span>
                  </div>
                  <div className="art-caption">
                    {t(
                      "Little signals. A bigger picture.",
                      "细小的线索，完整的画像。",
                    )}
                  </div>
                </div>
              </section>
              <section className="how-grid">
                {[
                  [
                    Mail,
                    t("Start with what’s there", "从已有的邮件开始"),
                    t(
                      "Import a Gmail export or individual emails. Nothing is uploaded to our server.",
                      "导入 Gmail 导出文件或单封邮件，内容不会上传到本站服务器。",
                    ),
                  ],
                  [
                    Compass,
                    t("Find your recurring themes", "发现反复出现的主题"),
                    t(
                      "Explore interests, communities, and events across your email history.",
                      "从邮件历史中发现兴趣、社群与活动。",
                    ),
                  ],
                  [
                    CheckCircle2,
                    t("Make the picture your own", "由你完善这份画像"),
                    t(
                      "See the evidence. Confirm what fits. Dismiss what doesn’t.",
                      "查看依据，确认符合的兴趣，忽略不准确的推断。",
                    ),
                  ],
                ].map(([Icon, h, p], i) => {
                  const I = Icon as LucideIcon;
                  return (
                    <div key={i}>
                      <I size={22} />
                      <h3>{h as string}</h3>
                      <p>{p as string}</p>
                    </div>
                  );
                })}
              </section>
            </>
          ) : (
            <>
              {page === "overview" && (
                <>
                  <div className="metrics">
                    <div>
                      <span>{t("Emails in perspective", "已整理邮件")}</span>
                      <strong>{scoped.length.toLocaleString()}</strong>
                      <small>
                        {threadCount(scoped)}{" "}
                        {t("distinct threads", "个独立线程")}
                      </small>
                    </div>
                    <div>
                      <span>
                        {t("Interests taking shape", "逐渐清晰的兴趣")}
                      </span>
                      <strong>
                        {insights.length}
                        <span className="metric-suffix">
                          {t("themes", "个主题")}
                        </span>
                      </strong>
                      <small>
                        {t(
                          "Every one linked to its evidence",
                          "每个主题都有邮件依据",
                        )}
                      </small>
                    </div>
                    <div>
                      <span>{t("Event registrations", "活动报名记录")}</span>
                      <strong>
                        {
                          eventList.filter((e) => e.status === "registered")
                            .length
                        }
                      </strong>
                      <small>
                        {t(
                          "Confirmation emails, not attendance",
                          "依据确认邮件，不代表实际出席",
                        )}
                      </small>
                    </div>
                  </div>
                  <div className="overview-grid">
                    <div className="main-column">
                      <section className="portrait-card">
                        <div className="section-kicker">
                          <span className="tiny-mark">
                            <Mark />
                          </span>
                          {t("YOUR PORTRAIT, SO FAR", "你的画像，持续更新")}
                        </div>
                        <h2>
                          {top.length
                            ? `${t("A curious mind, drawn to", "好奇心正引领你探索")}${lang === "zh" ? "" : " "}${top.map(label).join(lang === "zh" ? "、" : ", ")}${lang === "en" ? "." : "。"}`
                            : t(
                                "A little more history will tell us more.",
                                "更多历史邮件会带来更多发现。",
                              )}
                        </h2>
                        <p>
                          {top.length
                            ? t(
                                "These themes appear across your email history. They’re a starting point for reflection, not a definition of who you are.",
                                "这些主题在你的邮件历史中反复出现。它们是自我了解的起点，而不是对你的定义。",
                              )
                            : t(
                                "No matching themes in this date range. Try All time or add a topic with your own keywords.",
                                "此日期范围没有匹配主题。请选择所有时间，或用自己的关键词添加主题。",
                              )}
                        </p>
                        <div className="portrait-tags">
                          {top.map((i) => (
                            <button
                              key={i.id}
                              className={`tag ${i.color}`}
                              onClick={() => setSelected(i.id)}
                            >
                              {label(i)}
                              <span>{i.threads}</span>
                            </button>
                          ))}
                        </div>
                        <div className="portrait-footer">
                          <span>
                            <Info size={14} />
                            {t(
                              "Inferred from email · Always editable",
                              "基于邮件线索 · 随时可修正",
                            )}
                          </span>
                          <button onClick={() => go("interests")}>
                            {t("Refine your portrait", "完善你的画像")}
                            <SlidersHorizontal size={14} />
                          </button>
                        </div>
                      </section>
                      <div className="section-heading">
                        <h2>{t("What keeps showing up", "反复出现的兴趣")}</h2>
                        <button
                          className="text-button"
                          onClick={() => go("interests")}
                        >
                          {t("All interests", "所有兴趣")}
                          <ChevronRight size={15} />
                        </button>
                      </div>
                      <div className="interest-grid">
                        {insights.slice(0, 4).map((i) => (
                          <InterestCard
                            key={i.id}
                            i={i}
                            lang={lang}
                            confirmed={workspace.reviews[i.id] === "confirmed"}
                            onClick={() => setSelected(i.id)}
                          />
                        ))}
                      </div>
                      {!insights.length && (
                        <Empty
                          text={t(
                            "No patterns yet. Add a custom topic to start exploring.",
                            "尚无匹配模式。添加自定义主题开始探索。",
                          )}
                        />
                      )}
                      <div className="section-heading">
                        <h2>{t("A few recent signals", "最近的几条线索")}</h2>
                        <button
                          className="text-button"
                          onClick={() => go("library")}
                        >
                          {t("Open library", "打开资料库")}
                          <ChevronRight size={15} />
                        </button>
                      </div>
                      <div className="mail-list compact">
                        {[...scoped]
                          .sort((a, b) => b.date.localeCompare(a.date))
                          .slice(0, 4)
                          .map((m) => (
                            <MailRow
                              key={m.id}
                              mail={m}
                              date={niceDate(m.date)}
                              onClick={() => setMail(m)}
                            />
                          ))}
                      </div>
                    </div>
                    <aside className="right-column">
                      <section className="panel">
                        <div className="section-heading">
                          <h3>{t("Your rhythm", "邮件中的节奏")}</h3>
                          <span className="muted">
                            {t("6 months", "6 个月")}
                          </span>
                        </div>
                        <p className="panel-caption">
                          {t(
                            "Messages by month, ending with your latest email.",
                            "截至最新邮件月份的邮件数量。",
                          )}
                        </p>
                        <div className="bar-chart">
                          {chart.map((c) => (
                            <div className="chart-column" key={c.key}>
                              <span>{c.count}</span>
                              <div className="bar-track">
                                <div
                                  style={{
                                    height: `${Math.max(2, (c.count / Math.max(1, ...chart.map((x) => x.count))) * 100)}%`,
                                  }}
                                />
                              </div>
                              <small>
                                {c.date.toLocaleDateString(
                                  lang === "zh" ? "zh-CN" : "en-US",
                                  { month: "short", timeZone: "UTC" },
                                )}
                              </small>
                            </div>
                          ))}
                        </div>
                      </section>
                      <section className="panel">
                        <div className="section-heading">
                          <h3>{t("Familiar voices", "熟悉的声音")}</h3>
                          <Mail size={17} />
                        </div>
                        <p className="panel-caption">
                          {t(
                            "The senders appearing most often.",
                            "出现最频繁的发件人。",
                          )}
                        </p>
                        <div className="sender-list">
                          {senders.slice(0, 4).map(([s, n], i) => (
                            <button
                              key={s}
                              onClick={() => {
                                go("library");
                                setQuery(s);
                              }}
                            >
                              <span className={`sender-avatar color-${i}`}>
                                {s.replace(/[<]/g, "")[0]?.toUpperCase()}
                              </span>
                              <span>
                                {s.replace(/\s*<.*>/, "")}
                                <small>
                                  {n} {t("emails", "封邮件")}
                                </small>
                              </span>
                              <ChevronRight size={14} />
                            </button>
                          ))}
                        </div>
                      </section>
                      <section className="little-note">
                        <Leaf size={23} />
                        <h3>
                          {t(
                            "You’re more than your inbox.",
                            "你不止于你的邮箱。",
                          )}
                        </h3>
                        <p>
                          {t(
                            "An invitation isn’t an interest. A registration isn’t attendance. Keep what feels true, and leave the rest.",
                            "收到邀请不代表感兴趣，报名也不代表出席。保留准确的观察，忽略其他推断。",
                          )}
                        </p>
                        <button
                          className="text-button"
                          onClick={() => setModal("guide")}
                        >
                          {t("How we read the signals", "我们如何理解这些线索")}
                          <ChevronRight size={15} />
                        </button>
                      </section>
                    </aside>
                  </div>
                </>
              )}
              {page === "interests" && (
                <>
                  <div className="section-heading">
                    <span className="muted">
                      {insights.length} {t("themes in your mail", "个邮件主题")}
                    </span>
                    <button
                      className="button"
                      onClick={() => {
                        setEditingTopic(null);
                        setTopicName("");
                        setTopicKeywords("");
                        setModal("topic");
                      }}
                    >
                      <Plus size={16} />
                      {t("Create a topic", "创建主题")}
                    </button>
                  </div>
                  <div className="interest-grid large">
                    {insights.map((i) => (
                      <InterestCard
                        key={i.id}
                        i={i}
                        lang={lang}
                        confirmed={workspace.reviews[i.id] === "confirmed"}
                        onClick={() => setSelected(i.id)}
                      />
                    ))}
                  </div>
                  {!insights.length && (
                    <Empty
                      text={t(
                        "No themes in this view. Create a topic or broaden the date range.",
                        "此视图中没有主题。请创建主题或扩大日期范围。",
                      )}
                    />
                  )}
                  <section className="panel discovery">
                    <h3>
                      {t("Words that keep coming back", "反复出现的词语")}
                    </h3>
                    <p>
                      {t(
                        "Start a custom topic from recurring words in subject lines.",
                        "从邮件标题中的高频词创建自定义主题。",
                      )}
                    </p>
                    <div className="word-tags">
                      {terms.map((w) => (
                        <button
                          key={w.word}
                          onClick={() => {
                            setEditingTopic(null);
                            setTopicName(
                              w.word[0].toUpperCase() + w.word.slice(1),
                            );
                            setTopicKeywords(w.word);
                            setModal("topic");
                          }}
                        >
                          {w.word}
                          <span>{w.count}</span>
                          <Plus size={13} />
                        </button>
                      ))}
                      {!terms.length && (
                        <span className="muted">
                          {t(
                            "Repeated words will appear as you add more mail.",
                            "添加更多邮件后，这里会显示重复出现的词语。",
                          )}
                        </span>
                      )}
                    </div>
                  </section>
                  {workspace.customTopics.length > 0 && (
                    <section className="panel">
                      <h3>{t("Your custom topics", "你的自定义主题")}</h3>
                      {workspace.customTopics.map((topic) => (
                        <div className="settings-row" key={topic.id}>
                          <div>
                            <h3>{topic.name}</h3>
                            <p>
                              {topic.keywords.join(", ")} ·{" "}
                              {allInsights.find((i) => i.id === topic.id)
                                ?.threads || 0}{" "}
                              {t("matching threads", "个匹配线程")}
                            </p>
                          </div>
                          <button
                            className="button"
                            onClick={() => {
                              setEditingTopic(topic.id);
                              setTopicName(topic.name);
                              setTopicKeywords(topic.keywords.join(", "));
                              setModal("topic");
                            }}
                          >
                            {t("Edit", "编辑")}
                          </button>
                          <button
                            className="icon-button danger"
                            aria-label={`${t("Delete topic", "删除主题")} ${topic.name}`}
                            onClick={() => {
                              setWorkspace((w) => ({
                                ...w,
                                customTopics: w.customTopics.filter(
                                  (t) => t.id !== topic.id,
                                ),
                              }));
                              notify(
                                t(
                                  "Custom topic removed. Your emails are unchanged.",
                                  "自定义主题已删除，邮件不受影响。",
                                ),
                              );
                            }}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      ))}
                    </section>
                  )}
                  {Object.values(workspace.reviews).includes("hidden") && (
                    <section className="hidden-topics">
                      <h3>{t("Set aside", "已忽略")}</h3>
                      {Object.entries(workspace.reviews)
                        .filter(([, v]) => v === "hidden")
                        .map(([id]) => (
                          <button
                            className="button"
                            key={id}
                            onClick={() =>
                              setWorkspace((w) => {
                                const reviews = { ...w.reviews };
                                delete reviews[id];
                                return { ...w, reviews };
                              })
                            }
                          >
                            <RotateCcw size={14} />
                            {t("Restore", "恢复")}{" "}
                            {allInsights.find((i) => i.id === id)?.name || id}
                          </button>
                        ))}
                    </section>
                  )}
                </>
              )}
              {page === "events" && (
                <>
                  <div className="filter-tabs">
                    {[
                      ["all", "All events", "所有活动"],
                      ["registered", "Registered", "已报名"],
                      ["invited", "Invitations", "邀请"],
                      ["cancelled", "Cancelled", "已取消"],
                    ].map(([v, en, zh]) => (
                      <button
                        key={v}
                        className={eventFilter === v ? "active" : ""}
                        onClick={() => setEventFilter(v)}
                      >
                        {t(en, zh)}{" "}
                        <span>
                          {
                            eventList.filter(
                              (e) => v === "all" || e.status === v,
                            ).length
                          }
                        </span>
                      </button>
                    ))}
                  </div>
                  <p className="hint">
                    <Info size={15} />
                    {t(
                      "Dates below are email dates. Registrations are inferred from confirmation subjects, not proof of attendance.",
                      "下方日期为邮件日期。报名状态根据确认邮件标题推断，不代表实际出席。",
                    )}
                  </p>
                  <div className="events-grid">
                    {eventList
                      .filter(
                        (e) =>
                          eventFilter === "all" || e.status === eventFilter,
                      )
                      .map((e) => (
                        <button
                          className="event-card"
                          key={e.id}
                          onClick={() => setMail(e.mail)}
                        >
                          <div
                            className={`event-symbol ${e.status === "registered" ? "green" : "purple"}`}
                          >
                            <CalendarDays size={24} />
                          </div>
                          <div>
                            <span
                              className={`tag ${e.status === "registered" ? "green" : e.status === "cancelled" ? "gray" : "purple"}`}
                            >
                              {e.status === "registered"
                                ? t("Registered", "已报名")
                                : e.status === "cancelled"
                                  ? t("Cancelled", "已取消")
                                  : t("Invitation / mention", "邀请 / 提及")}
                            </span>
                            <h3>{e.title}</h3>
                            <p>{e.mail.from.replace(/\s*<.*>/, "")}</p>
                            <small>
                              {niceDate(e.date)} · {t("View email", "查看邮件")}
                            </small>
                          </div>
                          <ChevronRight size={17} />
                        </button>
                      ))}
                  </div>
                  {!eventList.filter(
                    (e) => eventFilter === "all" || e.status === eventFilter,
                  ).length && (
                    <Empty
                      text={t(
                        "No event messages here yet. Import Luma or Eventbrite emails to explore your activity history.",
                        "暂无活动邮件。导入 Luma 或 Eventbrite 邮件，探索你的活动记录。",
                      )}
                    />
                  )}
                </>
              )}
              {page === "library" && (
                <>
                  <div className="library-tools">
                    <label className="search-box">
                      <Search size={18} />
                      <input
                        ref={searchRef}
                        aria-label={t("Search email", "搜索邮件")}
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder={t(
                          "Search subjects, senders, or words…",
                          "搜索标题、发件人或正文…",
                        )}
                      />
                      <kbd>⌘ K</kbd>
                    </label>
                    <select
                      value={libraryTopic}
                      aria-label={t("Filter by topic", "按主题筛选")}
                      onChange={(e) => setLibraryTopic(e.target.value)}
                    >
                      <option value="all">{t("All topics", "所有主题")}</option>
                      {allInsights.map((i) => (
                        <option key={i.id} value={i.id}>
                          {label(i)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="library-caption">
                    <span>
                      {visibleMails.length} {t("emails", "封邮件")}
                    </span>
                    <span>{t("Newest first", "最新优先")}</span>
                  </div>
                  <div className="mail-list">
                    {visibleMails
                      .slice((libraryPage - 1) * 25, libraryPage * 25)
                      .map((m) => (
                        <MailRow
                          key={m.id}
                          mail={m}
                          date={niceDate(m.date)}
                          onClick={() => setMail(m)}
                        />
                      ))}
                  </div>
                  {!visibleMails.length && (
                    <Empty
                      text={t(
                        "No matching emails. Try a different word or topic.",
                        "没有匹配邮件，请尝试其他词语或主题。",
                      )}
                    />
                  )}
                  <div className="pagination">
                    <button
                      className="button"
                      disabled={libraryPage <= 1}
                      onClick={() => setLibraryPage((p) => p - 1)}
                    >
                      {t("Previous", "上一页")}
                    </button>
                    <span>
                      {libraryPage} /{" "}
                      {Math.max(1, Math.ceil(visibleMails.length / 25))}
                    </span>
                    <button
                      className="button"
                      disabled={libraryPage * 25 >= visibleMails.length}
                      onClick={() => setLibraryPage((p) => p + 1)}
                    >
                      {t("Next", "下一页")}
                    </button>
                  </div>
                </>
              )}
              {page === "sources" && (
                <>
                  <section className="source-options">
                    <button
                      className="source-option"
                      onClick={() => setModal("source")}
                    >
                      <span className="gmail-logo">M</span>
                      <h3>Gmail</h3>
                      <p>
                        {t(
                          "Import a Takeout export, or connect with your Google OAuth client.",
                          "导入 Takeout 导出文件，或使用你的 Google OAuth 客户端连接。",
                        )}
                      </p>
                      <span className="text-button">
                        {t("Add Gmail", "添加 Gmail")}
                        <Plus size={16} />
                      </span>
                    </button>
                    <button
                      className="source-option"
                      onClick={() => fileInput.current?.click()}
                    >
                      <span className="file-symbol">
                        <Upload size={25} />
                      </span>
                      <h3>{t("Email files", "邮件文件")}</h3>
                      <p>
                        {t(
                          "MBOX, EML, JSON, and CSV. From Gmail, Apple Mail, and other exports.",
                          "支持 MBOX、EML、JSON 和 CSV，可导入 Gmail、Apple Mail 等导出文件。",
                        )}
                      </p>
                      <span className="text-button">
                        {t("Choose files", "选择文件")}
                        <Plus size={16} />
                      </span>
                    </button>
                  </section>
                  <div className="section-heading">
                    <h2>{t("In your space", "你的数据源")}</h2>
                    <span className="muted">
                      {workspace.sources.length} {t("sources", "个数据源")}
                    </span>
                  </div>
                  {workspace.sources.map((s) => (
                    <div className="source-row" key={s.id}>
                      <span className="source-icon">
                        <Mail size={21} />
                      </span>
                      <div>
                        <h3>{s.name}</h3>
                        <p>
                          {
                            workspace.mails.filter((m) => m.source === s.id)
                              .length
                          }{" "}
                          {t("emails", "封邮件")} · {niceDate(s.importedAt)} ·{" "}
                          {s.kind === "demo"
                            ? t("Example data", "示例数据")
                            : t("Stored on this device", "保存在本设备")}
                        </p>
                      </div>
                      <button
                        className="icon-button danger"
                        aria-label={`${t("Remove", "移除")} ${s.name}`}
                        onClick={() => {
                          if (
                            confirm(
                              t(
                                "Remove this source and all of its emails from this device?",
                                "从本设备删除此数据源及其所有邮件？",
                              ),
                            )
                          )
                            removeSource(s.id);
                        }}
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  ))}
                  {!workspace.sources.length && (
                    <Empty
                      text={t(
                        "Your space is ready for its first source.",
                        "你的空间已准备好接收第一个数据源。",
                      )}
                    />
                  )}
                  <div className="privacy-strip">
                    <ShieldCheck size={22} />
                    <div>
                      <h3>
                        {t(
                          "Your data never needs to leave this browser.",
                          "你的数据无需离开这个浏览器。",
                        )}
                      </h3>
                      <p>
                        {t(
                          "Imports and analysis run locally. You can export a backup or delete everything whenever you like.",
                          "导入与分析均在本地执行。你可以随时导出备份或删除所有数据。",
                        )}
                      </p>
                    </div>
                    <button
                      className="text-button"
                      onClick={() => setModal("privacy")}
                    >
                      {t("Read the details", "查看详情")}
                      <ChevronRight size={15} />
                    </button>
                  </div>
                </>
              )}
            </>
          )}
          <footer>
            <span>
              postscript<span className="brand-period">.</span>{" "}
              <span className="footer-caption">
                {t("A little more like you.", "更了解你一点。")}
              </span>
            </span>
            <div>
              <button onClick={() => setModal("privacy")}>
                {t("Privacy", "隐私")}
              </button>
              <button onClick={() => setModal("guide")}>
                {t("How it works", "使用指南")}
              </button>
              <a
                href="https://github.com/Jameslovecs/postscript"
                target="_blank"
                rel="noreferrer"
              >
                GitHub <ExternalLink size={12} />
              </a>
            </div>
          </footer>
        </main>
      </div>
      <input
        ref={fileInput}
        type="file"
        multiple
        accept=".mbox,.eml,.json,.csv"
        className="visually-hidden"
        aria-label="Import mail files"
        onChange={(e) => {
          importFiles(Array.from(e.target.files || []));
          e.target.value = "";
        }}
      />
      {busy && (
        <div className="import-progress" role="status">
          <LoaderCircle size={20} className="spin" />
          <div>
            <strong>{busy}</strong>
            <div className="progress-track">
              <div style={{ width: `${Math.max(percent, 5)}%` }} />
            </div>
          </div>
          <button className="text-button" onClick={cancelImport}>
            {t("Cancel", "取消")}
          </button>
        </div>
      )}
      {toast && (
        <div className="toast" role="status">
          <CheckCircle2 size={18} />
          {toast}
          <button
            className="icon-button"
            aria-label="Dismiss notification"
            onClick={() => setToast("")}
          >
            <X size={15} />
          </button>
        </div>
      )}
      {(modal || selectedInsight || mail) && (
        <div
          className="modal-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !busy) {
              if (mail) setMail(null);
              else if (selected) setSelected(null);
              else setModal(null);
            }
          }}
        >
          <div
            ref={modalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="dialog-title"
            className={`modal ${selectedInsight || mail ? "wide" : ""}`}
          >
            <button
              className="modal-close icon-button"
              aria-label={t("Close dialog", "关闭对话框")}
              onClick={() => {
                if (mail) setMail(null);
                else if (selected) setSelected(null);
                else setModal(null);
              }}
            >
              <X size={21} />
            </button>
            {mail ? (
              <>
                <span className="eyebrow">
                  {t("ORIGINAL EVIDENCE", "原始依据")}
                </span>
                <h2 id="dialog-title">{mail.subject}</h2>
                <div className="email-meta">
                  <p>
                    <strong>{t("From", "发件人")}</strong> {mail.from}
                  </p>
                  <p>
                    <strong>{t("Received", "邮件日期")}</strong>{" "}
                    {niceDate(mail.date)}
                  </p>
                  <span
                    className={`tag ${eventStatus(mail) === "registered" ? "green" : "gray"}`}
                  >
                    {eventStatus(mail) === "registered"
                      ? t("Registration confirmation", "报名确认")
                      : t("Email evidence", "邮件依据")}
                  </span>
                </div>
                <pre className="email-body">
                  {mail.text ||
                    t(
                      "This email has no readable text content.",
                      "此邮件没有可读的文本内容。",
                    )}
                </pre>
                <p className="hint">
                  <ShieldCheck size={15} />
                  {t(
                    "Plain text only. Remote images, tracking pixels, and attachments are not loaded.",
                    "仅显示纯文本，不加载远程图片、追踪像素或附件。",
                  )}
                </p>
              </>
            ) : selectedInsight ? (
              <>
                <span className={`tag ${selectedInsight.color}`}>
                  {sig(selectedInsight.signal)}
                </span>
                <h2 id="dialog-title">{label(selectedInsight)}</h2>
                <p className="modal-intro">
                  {t(
                    `Found in ${selectedInsight.threads} threads. ${selectedInsight.active} contain registration confirmations or replies. Incoming replies may be from other people.`,
                    `出现在 ${selectedInsight.threads} 个线程中。其中 ${selectedInsight.active} 个包含报名确认或回复。收到的回复可能来自他人。`,
                  )}
                </p>
                <div className="evidence-explanation">
                  <Info size={18} />
                  <p>
                    {t(
                      "Matched using topic keywords in subjects, senders, and email text. Frequency suggests a recurring theme; it does not prove personal interest.",
                      "通过邮件标题、发件人和正文中的主题关键词匹配。频率表明主题重复出现，但不证明个人兴趣。",
                    )}
                    <br />
                    <strong>{t("Matching terms: ", "匹配关键词：")}</strong>
                    {selectedInsight.keywords.join(", ")}
                  </p>
                </div>
                <div className="review-buttons">
                  <button
                    className="button primary"
                    onClick={() => {
                      setWorkspace((w) => ({
                        ...w,
                        reviews: {
                          ...w.reviews,
                          [selectedInsight.id]: "confirmed",
                        },
                      }));
                      notify(
                        t(
                          "Confirmed. Your feedback is saved on this device.",
                          "已确认，反馈已保存在本设备。",
                        ),
                      );
                    }}
                  >
                    <Check size={16} />
                    {workspace.reviews[selectedInsight.id] === "confirmed"
                      ? t("Confirmed by you", "你已确认")
                      : t("This feels like me", "这符合我的兴趣")}
                  </button>
                  <button
                    className="button"
                    onClick={() => {
                      setWorkspace((w) => ({
                        ...w,
                        reviews: {
                          ...w.reviews,
                          [selectedInsight.id]: "hidden",
                        },
                      }));
                      setSelected(null);
                      notify(
                        t(
                          "Topic set aside. You can restore it under Your interests.",
                          "已忽略此主题，可在「你的兴趣」中恢复。",
                        ),
                      );
                    }}
                  >
                    <EyeOff size={16} />
                    {t("Not my interest", "不是我的兴趣")}
                  </button>
                </div>
                <h3>{t("The emails behind this", "这个主题背后的邮件")}</h3>
                <div className="mail-list compact">
                  {selectedInsight.mails.slice(0, 100).map((m) => (
                    <MailRow
                      key={m.id}
                      mail={m}
                      date={niceDate(m.date)}
                      onClick={() => setMail(m)}
                    />
                  ))}
                </div>
                {selectedInsight.mails.length > 100 && (
                  <button
                    className="button"
                    onClick={() => {
                      setLibraryTopic(selectedInsight.id);
                      setSelected(null);
                      go("library");
                    }}
                  >
                    {t("See all in library", "在资料库查看全部")}
                  </button>
                )}
              </>
            ) : (
              <>
                {modal === "source" && (
                  <>
                    <span className="eyebrow">
                      {t("START WITH YOUR HISTORY", "从你的过往开始")}
                    </span>
                    <h2 id="dialog-title">
                      {t(
                        "Bring your inbox into focus.",
                        "让你的邮箱变得清晰。",
                      )}
                    </h2>
                    <p className="modal-intro">
                      {t(
                        "Choose how to add your mail. Everything is analyzed on this device.",
                        "选择添加邮件的方式，所有分析均在本设备进行。",
                      )}
                    </p>
                    {isDemo && (
                      <p className="hint">
                        {t(
                          "Importing your mail replaces the fictional example.",
                          "导入你的邮件将替换虚构示例。",
                        )}
                      </p>
                    )}
                    <button
                      className={`dropzone ${drag ? "drag" : ""}`}
                      disabled={!!busy}
                      onClick={() => fileInput.current?.click()}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDrag(true);
                      }}
                      onDragLeave={() => setDrag(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDrag(false);
                        importFiles(Array.from(e.dataTransfer.files));
                      }}
                    >
                      <Upload size={28} />
                      <strong>
                        {t("Drop your email files here", "将邮件文件拖到这里")}
                      </strong>
                      <span>
                        {t("or click to choose files", "或点击选择文件")}
                      </span>
                      <small>
                        MBOX · EML · JSON · CSV ·{" "}
                        {t("80 MB per file", "单个文件 80 MB")}
                      </small>
                    </button>
                    <div className="takeout-help">
                      <FileText size={19} />
                      <p>
                        {t(
                          "Using Gmail? Export a label or date range with Google Takeout. Unzip the download, then add the .mbox file.",
                          "使用 Gmail？通过 Google Takeout 导出标签或日期范围的邮件。解压后，添加 .mbox 文件。",
                        )}
                        <a
                          href="https://takeout.google.com/"
                          target="_blank"
                          rel="noreferrer"
                        >
                          {t("Open Google Takeout", "打开 Google Takeout")}
                          <ExternalLink size={13} />
                        </a>
                      </p>
                    </div>
                    <details
                      className="gmail-connect"
                      onToggle={(e) => {
                        if (e.currentTarget.open && !googleReady)
                          loadGoogle()
                            .then(() => setGoogleReady(true))
                            .catch((err) => setError(err.message));
                      }}
                    >
                      <summary>
                        <span className="gmail-logo small">M</span>
                        {t("Connect Gmail directly", "直接连接 Gmail")}
                        <span className="tag gray">
                          {configuredClientId
                            ? t("Read-only", "只读")
                            : t("Setup required", "需要配置")}
                        </span>
                      </summary>
                      <div className="gmail-body">
                        {!configuredClientId && (
                          <>
                            <p>
                              {t(
                                "Public Google sign-in is not configured for this deployment. You can use your own Google OAuth client, or import a Takeout file above without setup.",
                                "此部署尚未配置公开 Google 登录。你可以使用自己的 Google OAuth 客户端，或直接导入上方的 Takeout 文件。",
                              )}
                            </p>
                            <label>
                              {t(
                                "Google OAuth client ID",
                                "Google OAuth 客户端 ID",
                              )}
                              <input
                                value={clientId}
                                onChange={(e) => setClientId(e.target.value)}
                                placeholder="…apps.googleusercontent.com"
                              />
                            </label>
                            <p className="fine">
                              {t(
                                "Authorized JavaScript origin: ",
                                "授权 JavaScript 来源：",
                              )}
                              {location.origin}
                            </p>
                            <a
                              href="https://github.com/Jameslovecs/postscript/blob/main/docs/GMAIL_SETUP.md"
                              target="_blank"
                              rel="noreferrer"
                            >
                              {t("Setup instructions", "配置说明")}{" "}
                              <ExternalLink size={13} />
                            </a>
                          </>
                        )}
                        <label>
                          {t("Gmail search query", "Gmail 搜索条件")}
                          <input
                            value={gmailQuery}
                            onChange={(e) => setGmailQuery(e.target.value)}
                          />
                        </label>
                        <label>
                          {t("Maximum emails per import", "每次导入的邮件上限")}
                          <select
                            value={gmailLimit}
                            onChange={(e) => setGmailLimit(e.target.value)}
                          >
                            <option>100</option>
                            <option>500</option>
                            <option>1000</option>
                          </select>
                        </label>
                        <button
                          className="button primary"
                          disabled={
                            !clientId
                              .trim()
                              .endsWith(".apps.googleusercontent.com") ||
                            !googleReady ||
                            !!busy
                          }
                          onClick={connectGmail}
                        >
                          <Link2 size={16} />
                          {t("Authorize read-only access", "授权只读访问")}
                        </button>
                        <p className="fine">
                          {t(
                            "Google sends mail directly to your browser. Tokens are kept in memory for this session only. No sending or deleting permissions.",
                            "Google 将邮件直接发送到你的浏览器。令牌仅保存在本次会话内存中，不请求发送或删除权限。",
                          )}
                        </p>
                      </div>
                    </details>
                    {!hasData && (
                      <button
                        className="text-button demo-link"
                        onClick={startDemo}
                      >
                        {t(
                          "Just looking? Explore a fictional inbox.",
                          "先看看？浏览一个虚构示例邮箱。",
                        )}
                      </button>
                    )}
                    {error && (
                      <p className="error" role="alert">
                        {error}
                      </p>
                    )}
                  </>
                )}
                {modal === "guide" && (
                  <>
                    <span className="eyebrow">
                      {t("A QUICK FIELD GUIDE", "快速使用指南")}
                    </span>
                    <h2 id="dialog-title">
                      {t("Get to know your inbox.", "重新认识你的邮箱。")}
                    </h2>
                    <div className="prose">
                      <h3>{t("Start small", "从小范围开始")}</h3>
                      <p>
                        {t(
                          "In Google Takeout, deselect everything, select Mail, then choose a label such as Luma or newsletters. Create a ZIP export, unzip it, and import the MBOX file. Apple Mail can also export a mailbox as MBOX.",
                          "在 Google Takeout 中取消全选，选择邮件，再选择 Luma 或通讯等标签。创建 ZIP 导出并解压，导入其中的 MBOX 文件。Apple Mail 也可将邮箱导出为 MBOX。",
                        )}
                      </p>
                      <h3>
                        {t("Follow a thread of interest", "顺着兴趣寻找线索")}
                      </h3>
                      <p>
                        {t(
                          "Open an interest to read its supporting emails. We match transparent, bilingual topic keywords, count distinct threads, and identify confirmation or reply signals. No external AI model reads your mail.",
                          "打开兴趣主题，阅读支持它的邮件。我们使用透明的双语关键词匹配、独立线程计数，以及确认或回复信号。没有外部 AI 模型读取你的邮件。",
                        )}
                      </p>
                      <h3>
                        {t("A signal, not a verdict", "这是线索，不是结论")}
                      </h3>
                      <p>
                        {t(
                          "Repeated engagement means at least four matching threads, with two containing a registration confirmation or reply. An emerging pattern means three threads or one such signal. Everything else is an early signal. Replies are not assumed to be written by you.",
                          "重复参与信号表示至少四个匹配线程，且其中两个包含报名确认或回复。逐渐形成的模式表示三个线程或一个此类信号。其他为初步信号。我们不会假定回复由你撰写。",
                        )}
                      </p>
                      <h3>
                        {t("Teach it what matters", "告诉它什么对你重要")}
                      </h3>
                      <p>
                        {t(
                          "Confirm or set aside an interest. Create custom topics with comma-separated keywords, such as “Luma” with “lu.ma, luma, meetup”. Corrections stay on this device and do not retrain a model.",
                          "确认或忽略兴趣。用逗号分隔的关键词创建自定义主题，例如主题“Luma”、关键词“lu.ma, luma, meetup”。修正保存在本设备，不会重新训练模型。",
                        )}
                      </p>
                      <h3>{t("Take it with you", "带走你的数据")}</h3>
                      <p>
                        {t(
                          "Export your profile as Markdown or your email collection as JSON in Settings. The JSON can be imported again; it restores emails, not topic corrections. There is no cloud sync, so export before clearing browser data.",
                          "在设置中将画像导出为 Markdown，或将邮件集合导出为 JSON。JSON 可再次导入以恢复邮件，但不会恢复主题修正。没有云同步，清除浏览器数据前请先导出。",
                        )}
                      </p>
                      <h3>{t("Other file formats", "其他文件格式")}</h3>
                      <p>
                        {t(
                          "CSV columns: subject, from, date, text. JSON: an array of objects using the same fields; optional id and threadId preserve identity. UTF-8 recommended. Up to 15,000 messages per file, 30,000 per workspace.",
                          "CSV 列名：subject、from、date、text。JSON：使用相同字段的对象数组，可选 id 和 threadId 用于保留标识。建议 UTF-8。每个文件最多 15,000 封邮件，每个工作区最多 30,000 封。",
                        )}
                      </p>
                    </div>
                    <button
                      className="button primary"
                      onClick={() => setModal("source")}
                    >
                      {t("Add your first source", "添加数据源")}
                      <Plus size={16} />
                    </button>
                  </>
                )}
                {modal === "privacy" && (
                  <>
                    <span className="eyebrow">
                      {t("A SIMPLE PROMISE", "一个简单的承诺")}
                    </span>
                    <h2 id="dialog-title">
                      {t("Your history stays yours.", "你的过往，始终属于你。")}
                    </h2>
                    <div className="prose">
                      <h3>{t("Where your mail lives", "邮件存储在哪里")}</h3>
                      <p>
                        {t(
                          "Mail and corrections are saved in this browser’s IndexedDB on this device. They are not uploaded to Postscript, sent to a language model, or shared with other visitors. Browser storage is not encrypted by this app; anyone with access to your browser profile may access it.",
                          "邮件和修正保存在此设备浏览器的 IndexedDB 中，不会上传到 Postscript、发送给语言模型或分享给其他访客。本应用不加密浏览器存储，能访问此浏览器配置的人可能读取数据。",
                        )}
                      </p>
                      <h3>{t("What uses the network", "哪些操作使用网络")}</h3>
                      <p>
                        {t(
                          "The hosting provider serves application files and may record standard access logs. There are no analytics or advertising scripts added by Postscript. Opening Gmail connection loads Google Identity Services; an authorized import contacts Google’s Gmail API directly. Google’s own policies apply to those requests.",
                          "托管服务提供应用文件，并可能记录常规访问日志。Postscript 不添加分析或广告脚本。打开 Gmail 连接会加载 Google 身份服务；授权导入会直接访问 Gmail API，这些请求受 Google 政策约束。",
                        )}
                      </p>
                      <h3>{t("You control the record", "你掌控所有记录")}</h3>
                      <p>
                        {t(
                          "Remove a source to delete its messages, or clear the entire workspace in Settings. Disconnecting Google revokes the current session token; you can also revoke access from your Google account. Mail is not synchronized across devices. Exported files contain private information—store them carefully.",
                          "移除数据源会删除对应邮件，也可在设置中清空工作区。断开 Google 会撤销当前会话令牌；也可在 Google 账号中撤销访问权限。邮件不会跨设备同步，导出文件含私人信息，请妥善保存。",
                        )}
                      </p>
                      <h3>
                        {t("No claims about who you are", "不对你的人格做判断")}
                      </h3>
                      <p>
                        {t(
                          "Postscript summarizes observable topics in mail. It does not infer sensitive traits, measure personality, or know whether you attended an event. Keyword matching can be wrong; every topic is open to correction.",
                          "Postscript 总结邮件中可观察的主题，不推断敏感特征、不测量人格，也不知道你是否实际参加活动。关键词匹配可能出错，每个主题都可以修正。",
                        )}
                      </p>
                    </div>
                  </>
                )}
                {modal === "settings" && (
                  <>
                    <span className="eyebrow">
                      {t("MAKE YOURSELF AT HOME", "让这里更适合你")}
                    </span>
                    <h2 id="dialog-title">
                      {t("Settings & your data", "设置与你的数据")}
                    </h2>
                    <label>
                      {t("Your name (optional)", "你的名字（可选）")}
                      <input
                        maxLength={60}
                        value={workspace.name}
                        onChange={(e) =>
                          setWorkspace((w) => ({ ...w, name: e.target.value }))
                        }
                        placeholder={t(
                          "What should we call you?",
                          "我们该如何称呼你？",
                        )}
                      />
                    </label>
                    <label>
                      {t("Language", "语言")}
                      <select
                        value={lang}
                        onChange={(e) => setLang(e.target.value as Lang)}
                      >
                        <option value="en">English</option>
                        <option value="zh">简体中文</option>
                      </select>
                    </label>
                    <div className="settings-row">
                      <div>
                        <h3>{t("Your interest profile", "你的兴趣画像")}</h3>
                        <p>
                          {t(
                            "Markdown with topics and supporting email subjects.",
                            "包含主题和支持邮件标题的 Markdown 文件。",
                          )}
                        </p>
                      </div>
                      <button
                        className="button"
                        disabled={!hasData}
                        onClick={exportProfile}
                      >
                        <Download size={16} />
                        {t("Export", "导出")}
                      </button>
                    </div>
                    <div className="settings-row">
                      <div>
                        <h3>{t("Email collection", "邮件集合")}</h3>
                        <p>
                          {t(
                            "JSON backup, including email text. Import it to restore emails.",
                            "含邮件正文的 JSON 备份，可再次导入以恢复邮件。",
                          )}
                        </p>
                      </div>
                      <button
                        className="button"
                        disabled={!hasData}
                        onClick={() => {
                          saveDownload(
                            "postscript-mail-backup.json",
                            JSON.stringify(
                              { version: 1, mails: workspace.mails },
                              null,
                              2,
                            ),
                          );
                          notify(
                            t(
                              "Email backup exported. Keep it private.",
                              "邮件备份已导出，请妥善保管。",
                            ),
                          );
                        }}
                      >
                        <Download size={16} />
                        JSON
                      </button>
                    </div>
                    <div className="settings-row">
                      <div>
                        <h3>Google</h3>
                        <p>
                          {t(
                            "Revoke the Gmail token for this session.",
                            "撤销本次会话的 Gmail 访问令牌。",
                          )}
                        </p>
                      </div>
                      <button
                        className="button"
                        onClick={() => {
                          disconnectGoogle();
                          notify(
                            t(
                              "Current Google session cleared. Imported mail remains until you delete it.",
                              "当前 Google 会话已清除。导入的邮件保留至你主动删除。",
                            ),
                          );
                        }}
                      >
                        {t("Disconnect", "断开")}
                      </button>
                    </div>
                    <div className="settings-row">
                      <div>
                        <h3>{t("Clear this space", "清空此空间")}</h3>
                        <p>
                          {t(
                            "Delete all imported mail, topics, and corrections from this device.",
                            "从此设备删除所有邮件、主题和修正。",
                          )}
                        </p>
                      </div>
                      <button
                        className="button danger"
                        onClick={() => setModal("clear")}
                      >
                        <Trash2 size={16} />
                        {t("Clear", "清空")}
                      </button>
                    </div>
                    <button
                      className="text-button"
                      onClick={() => setModal("privacy")}
                    >
                      {t("Read the privacy details", "查看隐私详情")}
                    </button>
                  </>
                )}
                {modal === "clear" && (
                  <>
                    <h2 id="dialog-title">
                      {t("Start with a clean page?", "重新开始？")}
                    </h2>
                    <p className="modal-intro">
                      {t(
                        "This removes all imported emails, custom topics, and feedback from this device. Your original email account is unaffected. Export a backup first if you want to keep this collection.",
                        "这会删除本设备中所有导入邮件、自定义主题和反馈，不影响原始邮箱账号。若要保留集合，请先导出备份。",
                      )}
                    </p>
                    <div className="review-buttons">
                      <button
                        className="button danger"
                        onClick={async () => {
                          cancelImport();
                          disconnectGoogle();
                          await saveQueue.current;
                          await del(STORAGE);
                          setWorkspace(emptyWorkspace());
                          setSelected(null);
                          setMail(null);
                          setModal(null);
                          setPage("overview");
                          setLibraryTopic("all");
                          notify(t("Your space is clear.", "你的空间已清空。"));
                        }}
                      >
                        <Trash2 size={16} />
                        {t("Delete local data", "删除本地数据")}
                      </button>
                      <button
                        className="button"
                        onClick={() => setModal("settings")}
                      >
                        {t("Keep my data", "保留我的数据")}
                      </button>
                    </div>
                  </>
                )}
                {modal === "topic" && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const keywords = topicKeywords
                        .split(/[,，\n]/)
                        .map((k) => k.trim())
                        .filter(Boolean);
                      if (!keywords.length) return;
                      const id =
                        editingTopic || "custom-" + crypto.randomUUID();
                      setWorkspace((w) => ({
                        ...w,
                        customTopics: [
                          ...w.customTopics.filter((t) => t.id !== id),
                          { id, name: topicName.trim(), keywords },
                        ],
                      }));
                      setModal(null);
                      notify(
                        t(
                          "Topic created. Matching emails will appear in Your interests.",
                          "主题已创建，匹配邮件将显示在「你的兴趣」中。",
                        ),
                      );
                    }}
                  >
                    <span className="eyebrow">
                      {t("FOLLOW YOUR CURIOSITY", "跟随你的好奇心")}
                    </span>
                    <h2 id="dialog-title">
                      {editingTopic
                        ? t("Refine your topic.", "修改你的主题。")
                        : t(
                            "Make room for an interest.",
                            "为新的兴趣留个位置。",
                          )}
                    </h2>
                    <label>
                      {t("Topic name", "主题名称")}
                      <input
                        required
                        maxLength={60}
                        value={topicName}
                        onChange={(e) => setTopicName(e.target.value)}
                        placeholder={t(
                          "e.g. Luma gatherings",
                          "例如 Luma 活动",
                        )}
                      />
                    </label>
                    <label>
                      {t("Matching keywords", "匹配关键词")}
                      <textarea
                        required
                        maxLength={1000}
                        value={topicKeywords}
                        onChange={(e) => setTopicKeywords(e.target.value)}
                        placeholder="luma, lu.ma, meetup"
                      />
                    </label>
                    <p className="hint">
                      {t(
                        "Separate words or phrases with commas. Any match in a subject, sender, or email body adds that email to this topic.",
                        "用逗号分隔词语或短语。标题、发件人或正文中匹配任意关键词的邮件将归入此主题。",
                      )}
                    </p>
                    <button
                      className="button primary"
                      disabled={
                        !topicName.trim() ||
                        !topicKeywords.split(/[,，\n]/).some((k) => k.trim())
                      }
                    >
                      <Plus size={16} />
                      {editingTopic
                        ? t("Save topic", "保存主题")
                        : t("Create topic", "创建主题")}
                    </button>
                  </form>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
function Empty({ text }: { text: string }) {
  return (
    <div className="empty">
      <Inbox size={32} />
      <p>{text}</p>
    </div>
  );
}
function MailRow({
  mail,
  date,
  onClick,
}: {
  mail: MailType;
  date: string;
  onClick: () => void;
}) {
  return (
    <button className="mail-row" onClick={onClick}>
      <span className="mail-avatar">
        {mail.from.replace(/[<]/g, "")[0]?.toUpperCase() || "M"}
      </span>
      <span className="mail-text">
        <strong>{mail.subject}</strong>
        <span>{mail.from.replace(/\s*<.*>/, "")}</span>
        <small>{mail.text.slice(0, 110)}</small>
      </span>
      <span className="mail-date">{date}</span>
      <ChevronRight size={15} />
    </button>
  );
}
function InterestCard({
  i,
  lang,
  confirmed,
  onClick,
}: {
  i: Insight;
  lang: Lang;
  confirmed: boolean;
  onClick: () => void;
}) {
  const t = (a: string, b: string) => (lang === "zh" ? b : a);
  const icons: Record<string, LucideIcon> = {
    ai: Command,
    design: Layers,
    founders: Compass,
    outdoors: Leaf,
    culture: BookOpen,
    food: CalendarDays,
    learning: BookOpen,
    travel: Globe,
  };
  const Icon = icons[i.id] || Bookmark;
  return (
    <button className={`interest-card ${i.color}`} onClick={onClick}>
      <div className="interest-top">
        <span className={`mini-icon ${i.color}`}>
          <Icon size={22} />
        </span>
        {confirmed ? (
          <span className="confirmed">
            <Check size={13} />
            {t("You confirmed", "你已确认")}
          </span>
        ) : (
          <span className="signal-label">
            {i.signal === "strong"
              ? t("Repeated engagement", "重复参与信号")
              : i.signal === "developing"
                ? t("Emerging pattern", "逐渐形成的模式")
                : t("Early signal", "初步信号")}
          </span>
        )}
      </div>
      <h3>{lang === "zh" ? i.zh : i.name}</h3>
      <p>
        {i.threads} {t("threads", "个线程")} <span>·</span>{" "}
        {i.active
          ? `${i.active} ${t("with engagement signals", "个含参与信号")}`
          : t("Receiving mail only", "仅收到邮件")}
      </p>
      <div className="interest-bottom">
        <span>{t("See the evidence", "查看依据")}</span>
        <ChevronRight size={16} />
      </div>
    </button>
  );
}
export default App;
