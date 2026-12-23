export const CITATION_HREF_PREFIX = "#modus-cite=";

export interface ModusCitationData {
  label: string;
  title: string;
  note: string;
  url: string;
}

export interface ModusCitationProps extends ModusCitationData {
  text: string;
}

const EMPTY_CITATION_DATA: ModusCitationData = {
  label: "",
  title: "",
  note: "",
  url: "",
};

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const b64 =
    typeof btoa === "function" ? btoa(binary) : Buffer.from(bytes).toString("base64");
  return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlToBytes(input: string): Uint8Array {
  const padded = input
    .replace(/-/g, "+")
    .replace(/_/g, "/")
    .padEnd(Math.ceil(input.length / 4) * 4, "=");
  if (typeof atob === "function") {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }
  return new Uint8Array(Buffer.from(padded, "base64"));
}

/**
 * Allows only safe http/https URLs in rendered citation links.
 */
export function normalizeSafeExternalUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  const candidate = /^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
    return "";
  } catch {
    return "";
  }
}

export function getCitationHostname(rawUrl: string): string {
  const safe = normalizeSafeExternalUrl(rawUrl);
  if (!safe) return "";
  try {
    return new URL(safe).hostname.replace(/^www\./i, "");
  } catch {
    return "";
  }
}

export function normalizeCitationData(raw: Partial<ModusCitationData>): ModusCitationData {
  return {
    label: typeof raw.label === "string" ? raw.label.trim().slice(0, 24) : "",
    title: typeof raw.title === "string" ? raw.title.trim().slice(0, 120) : "",
    note: typeof raw.note === "string" ? raw.note.slice(0, 2000) : "",
    url: typeof raw.url === "string" ? normalizeSafeExternalUrl(raw.url) : "",
  };
}

export function hasCitationDetails(data: ModusCitationData): boolean {
  return Boolean(data.title.trim() || data.note.trim() || data.url.trim());
}

export function isCitationHref(href: string | null | undefined): href is string {
  return typeof href === "string" && href.startsWith(CITATION_HREF_PREFIX);
}

export function encodeCitationPayload(raw: Partial<ModusCitationData>): string {
  const data = normalizeCitationData(raw);
  const compact: Record<string, string> = {};
  if (data.label) compact.l = data.label;
  if (data.title) compact.t = data.title;
  if (data.note) compact.n = data.note;
  if (data.url) compact.u = data.url;
  const json = JSON.stringify(compact);
  const bytes = new TextEncoder().encode(json);
  return bytesToBase64Url(bytes);
}

export function decodeCitationPayload(encoded: string): ModusCitationData | null {
  if (!encoded) return null;
  try {
    const bytes = base64UrlToBytes(encoded);
    const json = new TextDecoder().decode(bytes);
    const parsed: unknown = JSON.parse(json);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { ...EMPTY_CITATION_DATA };
    }
    const rec = parsed as Record<string, unknown>;
    return normalizeCitationData({
      label: typeof rec.l === "string" ? rec.l : typeof rec.label === "string" ? rec.label : "",
      title: typeof rec.t === "string" ? rec.t : typeof rec.title === "string" ? rec.title : "",
      note: typeof rec.n === "string" ? rec.n : typeof rec.note === "string" ? rec.note : "",
      url: typeof rec.u === "string" ? rec.u : typeof rec.url === "string" ? rec.url : "",
    });
  } catch {
    return null;
  }
}

export function buildCitationHref(raw: Partial<ModusCitationData>): string {
  return `${CITATION_HREF_PREFIX}${encodeCitationPayload(raw)}`;
}

export function parseCitationHref(href: string | null | undefined): ModusCitationData | null {
  if (!isCitationHref(href)) return null;
  const encoded = href.slice(CITATION_HREF_PREFIX.length);
  return decodeCitationPayload(encoded);
}
