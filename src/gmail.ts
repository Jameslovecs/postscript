import { parseEml } from "./importer";
import type { Mail } from "./types";
declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initTokenClient: (config: Record<string, unknown>) => {
            requestAccessToken: (options: Record<string, string>) => void;
          };
          revoke: (token: string, cb: () => void) => void;
        };
      };
    };
  }
}
let token = "";
let expires = 0;
export const configuredClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || "";
export async function loadGoogle() {
  if (window.google) return;
  await new Promise<void>((resolve, reject) => {
    const old = document.getElementById("google-identity");
    if (old) old.remove();
    const s = document.createElement("script");
    s.id = "google-identity";
    s.src = "https://accounts.google.com/gsi/client";
    s.onload = () => resolve();
    s.onerror = () =>
      reject(
        new Error("Google sign-in could not load. Check your connection."),
      );
    document.head.appendChild(s);
  });
}
export function authorize(clientId: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (!window.google)
      return reject(new Error("Google sign-in is not ready. Try again."));
    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: "https://www.googleapis.com/auth/gmail.readonly",
      callback: (r: {
        access_token?: string;
        error?: string;
        expires_in?: number;
      }) => {
        if (r.error || !r.access_token)
          return reject(new Error(r.error || "Google did not grant access."));
        token = r.access_token;
        expires = Date.now() + (r.expires_in || 3600) * 1000;
        resolve();
      },
      error_callback: (r: { type: string }) =>
        reject(
          new Error(
            r.type === "popup_closed"
              ? "Sign-in was closed. No mail was imported."
              : "Sign-in popup could not open. Allow popups and retry.",
          ),
        ),
    });
    client.requestAccessToken({ prompt: "consent" });
  });
}
export function disconnectGoogle() {
  if (token) window.google?.accounts.oauth2.revoke(token, () => {});
  token = "";
  expires = 0;
}
async function api(path: string, signal: AbortSignal) {
  if (!token || Date.now() >= expires)
    throw new Error("Gmail session expired. Connect again to continue.");
  const res = await fetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/${path}`,
    { headers: { Authorization: `Bearer ${token}` }, signal },
  );
  if (!res.ok) {
    if (res.status === 429)
      throw new Error("Google rate limit reached. Wait a minute and retry.");
    if (res.status === 401)
      throw new Error("Gmail authorization expired. Connect again.");
    throw new Error(
      `Gmail returned ${res.status}. Check Gmail API access in your Google project.`,
    );
  }
  return res.json();
}
export async function importGmail(
  q: string,
  limit: number,
  source: string,
  signal: AbortSignal,
  onProgress: (n: number, total: number) => void,
): Promise<Mail[]> {
  const ids: string[] = [];
  let page = "";
  do {
    const data = await api(
      `messages?maxResults=${Math.min(100, limit - ids.length)}&q=${encodeURIComponent(q)}${page ? "&pageToken=" + encodeURIComponent(page) : ""}`,
      signal,
    );
    ids.push(...(data.messages || []).map((m: { id: string }) => m.id));
    page = data.nextPageToken || "";
  } while (page && ids.length < limit);
  const mails: Mail[] = [];
  onProgress(0, ids.length);
  for (let i = 0; i < ids.length; i += 4) {
    const part = await Promise.all(
      ids.slice(i, i + 4).map(async (id) => {
        const d = await api(`messages/${id}?format=raw`, signal);
        const bytes = Uint8Array.from(
          atob(d.raw.replace(/-/g, "+").replace(/_/g, "/")),
          (c) => c.charCodeAt(0),
        );
        const mail = await parseEml(new TextDecoder().decode(bytes), source);
        if (mail) {
          mail.threadId = d.threadId;
          mail.labels = d.labelIds || [];
          if (d.internalDate)
            mail.date = new Date(Number(d.internalDate)).toISOString();
        }
        return mail;
      }),
    );
    mails.push(...part.filter((m): m is Mail => !!m));
    onProgress(mails.length, ids.length);
  }
  return mails;
}
