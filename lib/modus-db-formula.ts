export interface FxDate extends Date {
  __fxHasTime?: boolean;
  __fxEnd?: FxDate | null;
}

export type FxValue = string | number | boolean | FxDate | Date | FxValue[] | null;

type FxToken =
  | { t: "num"; v: number; at: number; end: number }
  | { t: "str"; v: string; at: number; end: number }
  | { t: "id"; v: string; at: number; end: number }
  | { t: "op"; v: string; at: number; end: number };

export type FxAst =
  | { k: "lit"; v: string | number | boolean }
  | { k: "name"; n: string }
  | { k: "call"; n: string; args: FxAst[] }
  | { k: "bin"; op: string; a: FxAst; b: FxAst }
  | { k: "neg"; a: FxAst }
  | { k: "not"; a: FxAst }
  | { k: "if"; c: FxAst; a: FxAst; b: FxAst };

export type FxContext = {
  getPropValue: (propNameOrId: string) => FxValue;
  hasProp?: (propNameOrId: string) => boolean;
  rowId?: string;
};

export interface FxHelpItem {
  signature: string;
  insert: string;
  description: string;
}

export const FX_FUNCTION_HELP: FxHelpItem[] = [
  { signature: 'prop("Name")', insert: 'prop("', description: "Property value" },
  { signature: "if(cond, then, else)", insert: "if(", description: "Conditional branch" },
  { signature: "ifs(c1, v1, c2, v2, ...)", insert: "ifs(", description: "Multiple conditions" },
  { signature: "and(a, b, ...)", insert: "and(", description: "All truthy" },
  { signature: "or(a, b, ...)", insert: "or(", description: "Any truthy" },
  { signature: "not(a)", insert: "not(", description: "Logical negation" },
  { signature: "empty(value)", insert: "empty(", description: "Whether value is empty" },
  { signature: "concat(a, b, ...)", insert: "concat(", description: "Join text or lists" },
  { signature: 'join(list, ", ")', insert: "join(", description: "Join list with separator" },
  { signature: "format(value)", insert: "format(", description: "Convert to text" },
  { signature: "length(value)", insert: "length(", description: "Character or list count" },
  { signature: "contains(text, sub)", insert: "contains(", description: "Substring or item check" },
  { signature: "test(text, regex)", insert: "test(", description: "Regex match check" },
  { signature: "replace(text, pat, rep)", insert: "replace(", description: "Replace first match" },
  {
    signature: "replaceAll(text, pat, rep)",
    insert: "replaceAll(",
    description: "Replace all matches",
  },
  { signature: "lower(text)", insert: "lower(", description: "Lowercase" },
  { signature: "upper(text)", insert: "upper(", description: "Uppercase" },
  { signature: "trim(text)", insert: "trim(", description: "Strip outer whitespace" },
  {
    signature: "slice(text, start, end)",
    insert: "slice(",
    description: "Substring or list slice",
  },
  { signature: "first(list)", insert: "first(", description: "First list item" },
  { signature: "last(list)", insert: "last(", description: "Last list item" },
  { signature: "unique(list)", insert: "unique(", description: "Deduplicate list" },
  { signature: "toNumber(value)", insert: "toNumber(", description: "Convert to number" },
  { signature: "round(num, digits)", insert: "round(", description: "Round number" },
  { signature: "floor(num)", insert: "floor(", description: "Round down" },
  { signature: "ceil(num)", insert: "ceil(", description: "Round up" },
  { signature: "abs(num)", insert: "abs(", description: "Absolute value" },
  { signature: "min(a, b, ...)", insert: "min(", description: "Minimum number" },
  { signature: "max(a, b, ...)", insert: "max(", description: "Maximum number" },
  { signature: "sum(a, b, ...)", insert: "sum(", description: "Sum numbers" },
  { signature: "mean(a, b, ...)", insert: "mean(", description: "Average" },
  { signature: "median(a, b, ...)", insert: "median(", description: "Median" },
  { signature: "now()", insert: "now()", description: "Current date & time" },
  { signature: "today()", insert: "today()", description: "Today's date" },
  { signature: 'dateAdd(date, n, "days")', insert: "dateAdd(", description: "Add time unit" },
  {
    signature: 'dateSubtract(date, n, "days")',
    insert: "dateSubtract(",
    description: "Subtract time unit",
  },
  {
    signature: 'dateBetween(d1, d2, "days")',
    insert: "dateBetween(",
    description: "Difference d1 - d2",
  },
  {
    signature: 'formatDate(date, "YYYY-MM-DD")',
    insert: "formatDate(",
    description: "Format date string",
  },
  { signature: "dateStart(date)", insert: "dateStart(", description: "Start of range" },
  { signature: "dateEnd(date)", insert: "dateEnd(", description: "End of range" },
  { signature: "dateRange(start, end)", insert: "dateRange(", description: "Create date range" },
  {
    signature: "year(date)",
    insert: "year(",
    description: "year / month / date / day / hour / minute",
  },
  { signature: "id()", insert: "id()", description: "Row ID" },
];

const astCache = new Map<string, { ast: FxAst | null; error: string | null }>();
const MAX_AST_CACHE = 400;

const DATE_PART_RE = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/;
const pad2 = (n: number | string) => String(n).padStart(2, "0");

export function makeFxDate(d: Date, hasTime = false, end: FxDate | null = null): FxDate {
  const out = new Date(d.getTime()) as FxDate;
  out.__fxHasTime = !!hasTime;
  out.__fxEnd = end;
  return out;
}

export function isOkDate(d: unknown): d is Date {
  return d instanceof Date && !Number.isNaN(d.getTime());
}

function formatDateLocalPart(d: Date, withTime = false): string {
  const base = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  return withTime ? `${base}T${pad2(d.getHours())}:${pad2(d.getMinutes())}` : base;
}

function normSingleDateIso(raw: string): string {
  const s = String(raw ?? "").trim();
  if (!s) return "";
  if (/Z$|[+-]\d\d:\d\d$/.test(s)) {
    const parsed = new Date(s);
    return Number.isNaN(parsed.getTime()) ? "" : formatDateLocalPart(parsed, true);
  }
  const match = s.match(DATE_PART_RE);
  return match ? match[0] : "";
}

export function splitDateRangeValue(raw: unknown): { start: string; end: string } | null {
  let str = "";
  if (Array.isArray(raw)) {
    str = String(raw[0] ?? "") + (raw[1] ? `/${String(raw[1])}` : "");
  } else if (raw && typeof raw === "object" && !(raw instanceof Date)) {
    const obj = raw as Record<string, unknown>;
    const a = String(obj.start ?? obj.from ?? obj.date ?? "");
    const b = String(obj.end ?? obj.to ?? "");
    str = a + (a && b ? `/${b}` : "");
  } else {
    str = String(raw ?? "");
  }
  const slashIdx = str.indexOf("/");
  const start = normSingleDateIso(slashIdx < 0 ? str : str.slice(0, slashIdx));
  if (!start) return null;
  const end = slashIdx < 0 ? "" : normSingleDateIso(str.slice(slashIdx + 1));
  return end && end < start ? { start: end, end: start } : { start, end };
}

export function parseLooseDate(raw: string): string {
  const s = String(raw ?? "").trim();
  if (!s) return "";
  let m = s.match(/^(\d{4})[-./](\d{1,2})[-./](\d{1,2})(?:[T ](\d{1,2}):(\d{2}))?/);
  if (m) {
    return `${m[1]}-${pad2(m[2])}-${pad2(m[3])}` + (m[4] ? `T${pad2(m[4])}:${m[5]}` : "");
  }
  m = s.match(/^(\d{4})년\s*(\d{1,2})월\s*(\d{1,2})일(?:\s+(\d{1,2}):(\d{2}))?/);
  if (m) {
    return `${m[1]}-${pad2(m[2])}-${pad2(m[3])}` + (m[4] ? `T${pad2(m[4])}:${m[5]}` : "");
  }
  if (/[a-z]/i.test(s) && /\d{4}/.test(s)) {
    const parsed = new Date(s);
    if (!Number.isNaN(parsed.getTime())) {
      const hasTime = /\d{1,2}:\d{2}/.test(s);
      return formatDateLocalPart(parsed, hasTime);
    }
  }
  return "";
}

export function parseLooseDateRangeString(raw: string): string {
  const s = String(raw ?? "").trim();
  if (!s) return "";
  const m = s.match(/^(.+?)\s*(?:→|->|~|–|—|\/(?=\d{4}-\d{2}-\d{2}))\s*(.+)$/);
  if (m) {
    const a = parseLooseDate(m[1]);
    let b = parseLooseDate(m[2]);
    if (a && !b) {
      const hm = m[2].match(/^(\d{1,2}):(\d{2})$/);
      const md = m[2].match(/^(\d{1,2})[./-](\d{1,2})(?:\s+(\d{1,2}):(\d{2}))?$/);
      if (hm) b = `${a.slice(0, 10)}T${pad2(hm[1])}:${hm[2]}`;
      else if (md)
        b =
          `${a.slice(0, 4)}-${pad2(md[1])}-${pad2(md[2])}` +
          (md[3] ? `T${pad2(md[3])}:${md[4]}` : "");
    }
    if (a && b) {
      const range = splitDateRangeValue(`${a}/${b}`);
      return range ? range.start + (range.end ? `/${range.end}` : "") : "";
    }
  }
  const single = parseLooseDate(s);
  const range = splitDateRangeValue(single);
  return range ? range.start + (range.end ? `/${range.end}` : "") : "";
}

function parseLocalFxDatePart(isoPart: string): FxDate | null {
  const m = isoPart.match(DATE_PART_RE);
  if (!m) return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0));
  return makeFxDate(d, !!m[4]);
}

export function fxDateFromValue(raw: unknown): FxDate | null {
  if (raw instanceof Date) {
    if (!isOkDate(raw)) return null;
    const fx = raw as FxDate;
    return makeFxDate(
      raw,
      fx.__fxHasTime ?? (raw.getHours() !== 0 || raw.getMinutes() !== 0),
      fx.__fxEnd ?? null,
    );
  }
  const r = splitDateRangeValue(raw);
  if (!r) return null;
  const start = parseLocalFxDatePart(r.start);
  if (!start) return null;
  start.__fxEnd = r.end ? parseLocalFxDatePart(r.end) : null;
  return start;
}

function tokenize(src: string): FxToken[] {
  const out: FxToken[] = [];
  const n = src.length;
  let i = 0;
  while (i < n) {
    const c = src[i];
    if (/\s/.test(c)) {
      i++;
      continue;
    }
    if (/[0-9]/.test(c) || (c === "." && /[0-9]/.test(src[i + 1] ?? ""))) {
      const m = /^(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?/.exec(src.slice(i));
      if (!m) throw new Error(`Invalid number at position ${i + 1}`);
      out.push({ t: "num", v: parseFloat(m[0]), at: i, end: i + m[0].length });
      i += m[0].length;
      continue;
    }
    if (c === '"' || c === "'" || c === "“" || c === "”") {
      const close = c === "“" ? "”" : c;
      let j = i + 1;
      let s = "";
      for (;;) {
        if (j >= n) throw new Error("Unterminated string literal");
        const d = src[j];
        if (d === "\\" && j + 1 < n) {
          const e = src[j + 1];
          s += e === "n" ? "\n" : e === "t" ? "\t" : e;
          j += 2;
          continue;
        }
        if (d === close) break;
        s += d;
        j++;
      }
      out.push({ t: "str", v: s, at: i, end: j + 1 });
      i = j + 1;
      continue;
    }
    if (/[\p{L}_$]/u.test(c)) {
      const m = /^[\p{L}_$][\p{L}\p{N}_$]*/u.exec(src.slice(i));
      if (!m) throw new Error(`Invalid identifier at position ${i + 1}`);
      out.push({ t: "id", v: m[0], at: i, end: i + m[0].length });
      i += m[0].length;
      continue;
    }
    const two = src.slice(i, i + 2);
    if (
      two === "==" ||
      two === "!=" ||
      two === ">=" ||
      two === "<=" ||
      two === "&&" ||
      two === "||"
    ) {
      out.push({ t: "op", v: two, at: i, end: i + 2 });
      i += 2;
      continue;
    }
    if ("+-*/%^<>!(),.?:".includes(c)) {
      out.push({ t: "op", v: c, at: i, end: i + 1 });
      i++;
      continue;
    }
    throw new Error(c === "=" ? "Use == for equality comparison" : `Unexpected character "${c}"`);
  }
  return out;
}

function parseTokens(toks: FxToken[]): FxAst {
  let k = 0;
  const isOp = (v: string) => toks[k]?.t === "op" && toks[k].v === v;
  const eat = (v: string) => {
    if (!isOp(v)) throw new Error(`Expected "${v}"`);
    k++;
  };
  const args = (): FxAst[] => {
    const out: FxAst[] = [];
    eat("(");
    if (!isOp(")")) {
      for (;;) {
        out.push(cond());
        if (isOp(",")) k++;
        else break;
      }
    }
    eat(")");
    return out;
  };
  function primary(): FxAst {
    const t = toks[k];
    if (!t) throw new Error("Unexpected end of formula");
    k++;
    if (t.t === "num" || t.t === "str") return { k: "lit", v: t.v };
    if (t.t === "op" && t.v === "(") {
      const inner = cond();
      eat(")");
      return inner;
    }
    if (t.t === "id") {
      if (isOp("(")) return { k: "call", n: t.v, args: args() };
      const low = t.v.toLowerCase();
      if (low === "true") return { k: "lit", v: true };
      if (low === "false") return { k: "lit", v: false };
      return { k: "name", n: t.v };
    }
    throw new Error(`Unexpected token "${t.v}"`);
  }
  function postfix(): FxAst {
    let a = primary();
    while (isOp(".")) {
      k++;
      const t = toks[k];
      if (!t || t.t !== "id") throw new Error("Expected method name after '.'");
      k++;
      a = { k: "call", n: t.v, args: [a, ...(isOp("(") ? args() : [])] };
    }
    return a;
  }
  function unary(): FxAst {
    if (isOp("-")) {
      k++;
      return { k: "neg", a: unary() };
    }
    if (isOp("+")) {
      k++;
      return unary();
    }
    const curTok = toks[k];
    if (isOp("!") || (curTok?.t === "id" && curTok.v.toLowerCase() === "not")) {
      k++;
      return { k: "not", a: unary() };
    }
    const a = postfix();
    if (isOp("^")) {
      k++;
      return { k: "bin", op: "^", a, b: unary() };
    }
    return a;
  }
  const level =
    (next: () => FxAst, ops: string[], words: Record<string, string> = {}) =>
    (): FxAst => {
      let a = next();
      for (;;) {
        const t = toks[k];
        const op = !t
          ? null
          : t.t === "op" && ops.includes(t.v)
            ? t.v
            : t.t === "id" && Object.hasOwn(words, t.v.toLowerCase())
              ? words[t.v.toLowerCase()]
              : null;
        if (!op) return a;
        k++;
        a = { k: "bin", op, a, b: next() };
      }
    };
  const mul = level(unary, ["*", "/", "%"]);
  const add = level(mul, ["+", "-"]);
  const cmp = level(add, ["<", ">", "<=", ">="]);
  const eq = level(cmp, ["==", "!="]);
  const and = level(eq, ["&&"], { and: "&&" });
  const or = level(and, ["||"], { or: "||" });
  function cond(): FxAst {
    const a = or();
    if (!isOp("?")) return a;
    k++;
    const b = cond();
    eat(":");
    return { k: "if", c: a, a: b, b: cond() };
  }
  const ast = cond();
  if (k < toks.length) throw new Error(`Unexpected token "${toks[k].v}"`);
  return ast;
}

export function compileFormula(expr: string): { ast: FxAst | null; error: string | null } {
  const clean = expr.trim();
  if (!clean) return { ast: null, error: null };
  const hit = astCache.get(clean);
  if (hit) return hit;

  let result: { ast: FxAst | null; error: string | null };
  try {
    result = { ast: parseTokens(tokenize(clean)), error: null };
  } catch (err) {
    result = { ast: null, error: err instanceof Error ? err.message : "Invalid formula" };
  }
  if (astCache.size >= MAX_AST_CACHE) {
    const oldest = astCache.keys().next().value;
    if (oldest !== undefined) astCache.delete(oldest);
  }
  astCache.set(clean, result);
  return result;
}

/** Rewrites prop("old") and bare identifier references when a property is renamed. */
export function fxRenameProp(expr: string, oldName: string, newName: string): string {
  let toks: FxToken[];
  try {
    toks = tokenize(expr);
  } catch {
    return expr;
  }
  const lit = `"${newName.replace(/(["\\])/g, "\\$1")}"`;
  const edits: Array<[number, number, string]> = [];
  toks.forEach((t, i) => {
    const prev = toks[i - 1];
    const prev2 = toks[i - 2];
    const next = toks[i + 1];
    if (
      t.t === "str" &&
      t.v === oldName &&
      prev?.t === "op" &&
      prev.v === "(" &&
      prev2?.t === "id" &&
      prev2.v.toLowerCase() === "prop"
    ) {
      edits.push([t.at, t.end, lit]);
    } else if (
      t.t === "id" &&
      t.v === oldName &&
      !(next?.t === "op" && next.v === "(") &&
      !(prev?.t === "op" && prev.v === ".")
    ) {
      edits.push([t.at, t.end, `prop(${lit})`]);
    }
  });
  let out = expr;
  for (const [start, end, replacement] of edits.reverse()) {
    out = out.slice(0, start) + replacement + out.slice(end);
  }
  return out;
}

export function fxValueToStorage(v: FxValue): string | number | boolean | null {
  if (v == null) return null;
  if (v instanceof Date) {
    if (!isOkDate(v)) return null;
    const fx = v as FxDate;
    const startStr = formatDateLocalPart(fx, !!fx.__fxHasTime);
    if (fx.__fxEnd && isOkDate(fx.__fxEnd)) {
      return `${startStr}/${formatDateLocalPart(fx.__fxEnd, !!fx.__fxEnd.__fxHasTime)}`;
    }
    return startStr;
  }
  if (Array.isArray(v)) return v.map(toStr).join(", ");
  if (typeof v === "number") return Number.isFinite(v) ? +v.toPrecision(15) : null;
  return v;
}

function toNum(v: FxValue): number {
  if (typeof v === "number") return Number.isFinite(v) ? v : 0;
  if (v == null || v === "") return 0;
  if (typeof v === "boolean") return v ? 1 : 0;
  if (v instanceof Date) return v.getTime();
  if (typeof v === "string") {
    const cleaned = v.replace(/[,₩$€£¥₹%\s]/g, "");
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

function toBool(v: FxValue): boolean {
  if (typeof v === "boolean") return v;
  if (v == null || v === "") return false;
  if (typeof v === "number") return v !== 0 && !Number.isNaN(v);
  if (Array.isArray(v)) return v.length > 0;
  return true;
}

function isEmptyFx(v: FxValue): boolean {
  return (
    v == null ||
    v === "" ||
    v === 0 ||
    v === false ||
    (Array.isArray(v) && v.length === 0) ||
    (typeof v === "number" && Number.isNaN(v))
  );
}

function isEmptyish(v: FxValue): boolean {
  return v == null || v === "" || (Array.isArray(v) && v.length === 0);
}

function toStr(v: FxValue): string {
  if (v == null) return "";
  if (typeof v === "string") return v;
  if (typeof v === "number") return Number.isFinite(v) ? String(+v.toPrecision(15)) : "";
  if (typeof v === "boolean") return v ? "true" : "false";
  if (v instanceof Date) {
    if (!isOkDate(v)) return "";
    const storage = fxValueToStorage(v);
    return typeof storage === "string" ? storage : "";
  }
  if (Array.isArray(v)) return v.map(toStr).join(", ");
  return "";
}

function toFxDate(v: FxValue): FxDate | null {
  if (v == null || v === "") return null;
  if (v instanceof Date) return fxDateFromValue(v);
  if (typeof v === "number" && Number.isFinite(v)) return makeFxDate(new Date(v), true);
  if (typeof v === "string") {
    const loose = parseLooseDateRangeString(v);
    return loose ? fxDateFromValue(loose) : null;
  }
  return null;
}

function fxList(v: FxValue): FxValue[] {
  if (Array.isArray(v)) return v;
  if (v == null || v === "") return [];
  return [v];
}

function fxNums(args: FxValue[]): number[] {
  const out: number[] = [];
  const push = (item: FxValue) => {
    if (Array.isArray(item)) {
      item.forEach(push);
    } else if (item != null && item !== "" && typeof item !== "boolean") {
      const n = typeof item === "number" ? item : Number(String(item).replace(/[,₩$€£¥₹%\s]/g, ""));
      if (Number.isFinite(n)) out.push(n);
    }
  };
  args.forEach(push);
  return out;
}

function fxEq(a: FxValue, b: FxValue): boolean {
  if (isEmptyish(a) && isEmptyish(b)) return true;
  if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime();
  if (Array.isArray(a) || Array.isArray(b)) return toStr(a) === toStr(b);
  if (typeof a === "number" && typeof b === "string") return String(a) === b;
  if (typeof a === "string" && typeof b === "number") return a === String(b);
  return a === b;
}

const FX_COLLATOR = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

function fxCmp(a: FxValue, b: FxValue): number {
  if (a instanceof Date || b instanceof Date) {
    const x = toFxDate(a);
    const y = toFxDate(b);
    return (x ? x.getTime() : 0) - (y ? y.getTime() : 0);
  }
  if (typeof a === "string" && typeof b === "string") {
    return FX_COLLATOR.compare(a, b);
  }
  return toNum(a) - toNum(b);
}

const FX_UNITS: Record<string, string[]> = {
  year: ["years", "year", "y", "년"],
  quarter: ["quarters", "quarter", "q", "분기"],
  month: ["months", "month", "월", "개월", "달"],
  week: ["weeks", "week", "w", "주"],
  day: ["days", "day", "d", "일"],
  hour: ["hours", "hour", "h", "시간"],
  minute: ["minutes", "minute", "min", "m", "분"],
  second: ["seconds", "second", "sec", "s", "초"],
  millisecond: ["milliseconds", "millisecond", "ms"],
};

function resolveUnit(raw: FxValue, fallback = "day"): string {
  const s = toStr(raw).trim().toLowerCase();
  if (!s) return fallback;
  for (const [unit, aliases] of Object.entries(FX_UNITS)) {
    if (aliases.includes(s)) return unit;
  }
  return fallback;
}

function addMonthsClamped(d: Date, deltaMonths: number): Date {
  const next = new Date(d.getTime());
  const day = next.getDate();
  next.setDate(1);
  next.setMonth(next.getMonth() + deltaMonths);
  const maxDay = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
  next.setDate(Math.min(day, maxDay));
  return next;
}

function shiftFxDate(d: FxDate | null, amount: number, unitRaw: FxValue): FxDate | null {
  if (!d) return null;
  const u = resolveUnit(unitRaw, "day");
  let next = new Date(d.getTime());
  switch (u) {
    case "year":
      next = addMonthsClamped(d, Math.trunc(amount) * 12);
      break;
    case "quarter":
      next = addMonthsClamped(d, Math.trunc(amount) * 3);
      break;
    case "month":
      next = addMonthsClamped(d, Math.trunc(amount));
      break;
    case "week":
      next.setDate(next.getDate() + Math.trunc(amount) * 7);
      break;
    case "day":
      next.setDate(next.getDate() + Math.trunc(amount));
      break;
    case "hour":
      next.setTime(next.getTime() + amount * 36e5);
      break;
    case "minute":
      next.setTime(next.getTime() + amount * 6e4);
      break;
    case "second":
      next.setTime(next.getTime() + amount * 1000);
      break;
    default:
      next.setTime(next.getTime() + amount);
  }
  const hasTime =
    !!d.__fxHasTime || u === "hour" || u === "minute" || u === "second" || u === "millisecond";
  return makeFxDate(next, hasTime);
}

function dateBetweenWallClock(a: FxDate | null, b: FxDate | null, unitRaw: FxValue): number | null {
  if (!a || !b) return null;
  const u = resolveUnit(unitRaw, "day");
  if (u === "year" || u === "quarter" || u === "month") {
    let m = (a.getFullYear() - b.getFullYear()) * 12 + a.getMonth() - b.getMonth();
    const anchor = addMonthsClamped(b, m);
    if (m > 0 && anchor > a) m--;
    else if (m < 0 && anchor < a) m++;
    return Math.trunc(m / (u === "year" ? 12 : u === "quarter" ? 3 : 1)) + 0;
  }
  const wall = (d: Date) =>
    Date.UTC(
      d.getFullYear(),
      d.getMonth(),
      d.getDate(),
      d.getHours(),
      d.getMinutes(),
      d.getSeconds(),
      d.getMilliseconds(),
    );
  const divisors: Record<string, number> = {
    week: 6048e5,
    day: 864e5,
    hour: 36e5,
    minute: 6e4,
    second: 1000,
    millisecond: 1,
  };
  return Math.trunc((wall(a) - wall(b)) / (divisors[u] ?? 864e5)) + 0;
}

const MONTH_LONG = new Intl.DateTimeFormat("en-US", { month: "long" });
const MONTH_SHORT = new Intl.DateTimeFormat("en-US", { month: "short" });
const DOW_LONG = new Intl.DateTimeFormat("en-US", { weekday: "long" });
const DOW_SHORT = new Intl.DateTimeFormat("en-US", { weekday: "short" });

function formatDateWithTokens(d: Date | null, fmt: string): string {
  if (!d) return "";
  const H = d.getHours();
  const M = d.getMonth() + 1;
  const W = d.getDay();
  const sampleDate = new Date(2000, M - 1, 1);
  const dowSample = new Date(2024, 0, 7 + W);
  const tokens: Record<string, string | number> = {
    YYYY: d.getFullYear(),
    YY: pad2(d.getFullYear() % 100),
    MMMM: MONTH_LONG.format(sampleDate),
    MMM: MONTH_SHORT.format(sampleDate),
    MM: pad2(M),
    M,
    DD: pad2(d.getDate()),
    D: d.getDate(),
    dddd: DOW_LONG.format(dowSample),
    ddd: DOW_SHORT.format(dowSample),
    dd: DOW_SHORT.format(dowSample).slice(0, 2),
    d: W,
    HH: pad2(H),
    H,
    hh: pad2(H % 12 || 12),
    h: H % 12 || 12,
    mm: pad2(d.getMinutes()),
    m: d.getMinutes(),
    ss: pad2(d.getSeconds()),
    s: d.getSeconds(),
    A: H < 12 ? "AM" : "PM",
    a: H < 12 ? "am" : "pm",
  };
  return fmt.replace(
    /\[([^\]]*)\]|YYYY|YY|MMMM|MMM|MM|M|DD|D|dddd|ddd|dd|d|HH|H|hh|h|mm|m|ss|s|A|a/g,
    (tok, lit: string | undefined) => (lit != null ? lit : String(tokens[tok])),
  );
}

function buildRegex(pattern: FxValue, flags = ""): RegExp {
  const s = toStr(pattern);
  try {
    return new RegExp(s, flags);
  } catch {
    return new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), flags);
  }
}

type FxBuiltin = (args: FxValue[], ctx: FxContext) => FxValue;

const FX_BUILTINS: Record<string, FxBuiltin> = {
  prop: (a, ctx) => {
    const name = toStr(a[0] ?? "");
    return name ? ctx.getPropValue(name) : null;
  },
  empty: (a) => isEmptyFx(a[0] ?? null),
  not: (a) => !toBool(a[0] ?? null),
  concat: (a) => (a.some(Array.isArray) ? a.flatMap(fxList) : a.map(toStr).join("")),
  join: (a) => {
    if (Array.isArray(a[0])) {
      return a[0].map(toStr).join(a.length > 1 ? toStr(a[1]) : ", ");
    }
    const sep = toStr(a[0] ?? ", ");
    return a.slice(1).flatMap(fxList).map(toStr).join(sep);
  },
  format: (a) => toStr(a[0] ?? ""),
  length: (a) => (Array.isArray(a[0]) ? a[0].length : [...toStr(a[0] ?? "")].length),
  contains: (a) => {
    const target = toStr(a[1] ?? "");
    if (Array.isArray(a[0]) && a[0].some((x) => toStr(x) === target)) return true;
    return toStr(a[0] ?? "").includes(target);
  },
  test: (a) => buildRegex(a[1] ?? "").test(toStr(a[0] ?? "")),
  replace: (a) => toStr(a[0] ?? "").replace(buildRegex(a[1] ?? ""), toStr(a[2] ?? "")),
  replaceall: (a) => toStr(a[0] ?? "").replace(buildRegex(a[1] ?? "", "g"), toStr(a[2] ?? "")),
  lower: (a) => toStr(a[0] ?? "").toLowerCase(),
  upper: (a) => toStr(a[0] ?? "").toUpperCase(),
  trim: (a) => toStr(a[0] ?? "").trim(),
  startswith: (a) => toStr(a[0] ?? "").startsWith(toStr(a[1] ?? "")),
  endswith: (a) => toStr(a[0] ?? "").endsWith(toStr(a[1] ?? "")),
  repeat: (a) =>
    toStr(a[0] ?? "")
      .repeat(Math.max(0, Math.min(1000, Math.trunc(toNum(a[1] ?? 0)))))
      .slice(0, 10000),
  slice: (a) => {
    const start = Math.trunc(toNum(a[1] ?? 0));
    const end = a[2] == null ? undefined : Math.trunc(toNum(a[2]));
    if (Array.isArray(a[0])) return a[0].slice(start, end);
    return [...toStr(a[0] ?? "")].slice(start, end).join("");
  },
  substring: (a, ctx) => FX_BUILTINS.slice(a, ctx),
  first: (a) => {
    const l = fxList(a[0] ?? null);
    return l.length ? l[0] : null;
  },
  last: (a) => {
    const l = fxList(a[0] ?? null);
    return l.length ? l[l.length - 1] : null;
  },
  at: (a) => {
    const l = fxList(a[0] ?? null);
    const val = l[Math.trunc(toNum(a[1] ?? 0))];
    return val === undefined ? null : val;
  },
  unique: (a) => {
    const seen = new Set<string>();
    return fxList(a[0] ?? null).filter((item) => {
      const k = toStr(item);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  },
  tonumber: (a) => {
    const v = a[0] ?? null;
    if (typeof v === "number") return v;
    if (typeof v === "boolean") return v ? 1 : 0;
    if (v instanceof Date) return v.getTime();
    return toNum(v);
  },
  abs: (a) => Math.abs(toNum(a[0] ?? 0)),
  ceil: (a) => Math.ceil(toNum(a[0] ?? 0)),
  floor: (a) => Math.floor(toNum(a[0] ?? 0)),
  round: (a) => {
    const decimals = Math.max(-10, Math.min(10, Math.trunc(toNum(a[1] ?? 0))));
    const factor = Math.pow(10, decimals);
    return Math.round((toNum(a[0] ?? 0) + Number.EPSILON) * factor) / factor;
  },
  sqrt: (a) => Math.sqrt(toNum(a[0] ?? 0)),
  cbrt: (a) => Math.cbrt(toNum(a[0] ?? 0)),
  pow: (a) => Math.pow(toNum(a[0] ?? 0), toNum(a[1] ?? 0)),
  exp: (a) => Math.exp(toNum(a[0] ?? 0)),
  ln: (a) => Math.log(toNum(a[0] ?? 0)),
  log10: (a) => Math.log10(toNum(a[0] ?? 0)),
  log2: (a) => Math.log2(toNum(a[0] ?? 0)),
  sign: (a) => Math.sign(toNum(a[0] ?? 0)),
  mod: (a) => {
    const denom = toNum(a[1] ?? 0);
    return denom === 0 ? 0 : toNum(a[0] ?? 0) % denom;
  },
  min: (a) => {
    const nums = fxNums(a);
    return nums.length ? Math.min(...nums) : null;
  },
  max: (a) => {
    const nums = fxNums(a);
    return nums.length ? Math.max(...nums) : null;
  },
  sum: (a) => fxNums(a).reduce((acc, val) => acc + val, 0),
  mean: (a) => {
    const nums = fxNums(a);
    return nums.length ? nums.reduce((acc, val) => acc + val, 0) / nums.length : null;
  },
  average: (a, ctx) => FX_BUILTINS.mean(a, ctx),
  avg: (a, ctx) => FX_BUILTINS.mean(a, ctx),
  median: (a) => {
    const nums = fxNums(a).sort((x, y) => x - y);
    if (!nums.length) return null;
    return nums.length % 2
      ? nums[(nums.length - 1) / 2]
      : (nums[nums.length / 2 - 1] + nums[nums.length / 2]) / 2;
  },
  pi: () => Math.PI,
  e: () => Math.E,
  now: () => makeFxDate(new Date(), true),
  today: () => {
    const d = new Date();
    return makeFxDate(new Date(d.getFullYear(), d.getMonth(), d.getDate()), false);
  },
  dateadd: (a) => shiftFxDate(toFxDate(a[0] ?? null), toNum(a[1] ?? 0), a[2] ?? "days"),
  datesubtract: (a) => shiftFxDate(toFxDate(a[0] ?? null), -toNum(a[1] ?? 0), a[2] ?? "days"),
  datebetween: (a) =>
    dateBetweenWallClock(toFxDate(a[0] ?? null), toFxDate(a[1] ?? null), a[2] ?? "days"),
  formatdate: (a) => {
    const d = toFxDate(a[0] ?? null);
    if (!d) return "";
    return formatDateWithTokens(d, a[1] == null ? "YYYY-MM-DD" : toStr(a[1]));
  },
  parsedate: (a) => toFxDate(toStr(a[0] ?? "")),
  datestart: (a) => {
    const d = toFxDate(a[0] ?? null);
    return d ? makeFxDate(d, !!d.__fxHasTime) : null;
  },
  start: (a, ctx) => FX_BUILTINS.datestart(a, ctx),
  dateend: (a) => {
    const d = toFxDate(a[0] ?? null);
    if (!d) return null;
    const end = d.__fxEnd && isOkDate(d.__fxEnd) ? d.__fxEnd : d;
    return makeFxDate(end, !!end.__fxHasTime);
  },
  end: (a, ctx) => FX_BUILTINS.dateend(a, ctx),
  daterange: (a) => {
    const s = toFxDate(a[0] ?? null);
    const e = toFxDate(a[1] ?? null);
    if (!s || !e) return s ?? e;
    return makeFxDate(s, !!s.__fxHasTime, makeFxDate(e, !!e.__fxHasTime));
  },
  year: (a) => {
    const d = toFxDate(a[0] ?? null);
    return d ? d.getFullYear() : null;
  },
  month: (a) => {
    const d = toFxDate(a[0] ?? null);
    return d ? d.getMonth() + 1 : null;
  },
  date: (a) => {
    const d = toFxDate(a[0] ?? null);
    return d ? d.getDate() : null;
  },
  day: (a) => {
    const d = toFxDate(a[0] ?? null);
    return d ? d.getDay() : null;
  },
  hour: (a) => {
    const d = toFxDate(a[0] ?? null);
    return d ? d.getHours() : null;
  },
  minute: (a) => {
    const d = toFxDate(a[0] ?? null);
    return d ? d.getMinutes() : null;
  },
  timestamp: (a) => {
    const d = toFxDate(a[0] ?? null);
    return d ? d.getTime() : null;
  },
  fromtimestamp: (a) => makeFxDate(new Date(toNum(a[0] ?? 0)), true),
  id: (_a, ctx) => ctx.rowId ?? "",
};

const SPECIAL_CALLS = new Set(["if", "ifs", "and", "or"]);

function evalAst(node: FxAst, ctx: FxContext): FxValue {
  switch (node.k) {
    case "lit":
      return node.v;
    case "name": {
      if (ctx.hasProp?.(node.n)) return ctx.getPropValue(node.n);
      const low = node.n.toLowerCase();
      if (Object.hasOwn(FX_BUILTINS, low) && FX_BUILTINS[low].length === 0) {
        return FX_BUILTINS[low]([], ctx);
      }
      return ctx.getPropValue(node.n);
    }
    case "neg":
      return -toNum(evalAst(node.a, ctx));
    case "not":
      return !toBool(evalAst(node.a, ctx));
    case "if":
      return toBool(evalAst(node.c, ctx)) ? evalAst(node.a, ctx) : evalAst(node.b, ctx);
    case "bin": {
      if (node.op === "&&") return toBool(evalAst(node.a, ctx)) && toBool(evalAst(node.b, ctx));
      if (node.op === "||") return toBool(evalAst(node.a, ctx)) || toBool(evalAst(node.b, ctx));
      const a = evalAst(node.a, ctx);
      const b = evalAst(node.b, ctx);
      switch (node.op) {
        case "+":
          return typeof a === "string" ||
            typeof b === "string" ||
            Array.isArray(a) ||
            Array.isArray(b)
            ? toStr(a) + toStr(b)
            : toNum(a) + toNum(b);
        case "-":
          return toNum(a) - toNum(b);
        case "*":
          return toNum(a) * toNum(b);
        case "/": {
          const denom = toNum(b);
          return denom === 0 ? null : toNum(a) / denom;
        }
        case "%": {
          const denom = toNum(b);
          return denom === 0 ? null : toNum(a) % denom;
        }
        case "^":
          return Math.pow(toNum(a), toNum(b));
        case "==":
          return fxEq(a, b);
        case "!=":
          return !fxEq(a, b);
        case "<":
          return fxCmp(a, b) < 0;
        case ">":
          return fxCmp(a, b) > 0;
        case "<=":
          return fxCmp(a, b) <= 0;
        case ">=":
          return fxCmp(a, b) >= 0;
        default:
          return null;
      }
    }
    case "call": {
      const fn = node.n.toLowerCase();
      if (fn === "if") {
        const [c, a, b] = node.args;
        return c && toBool(evalAst(c, ctx))
          ? a
            ? evalAst(a, ctx)
            : null
          : b
            ? evalAst(b, ctx)
            : null;
      }
      if (fn === "ifs") {
        for (let i = 0; i + 1 < node.args.length; i += 2) {
          if (toBool(evalAst(node.args[i], ctx))) return evalAst(node.args[i + 1], ctx);
        }
        return node.args.length % 2 ? evalAst(node.args[node.args.length - 1], ctx) : null;
      }
      if (fn === "and") {
        for (const arg of node.args) if (!toBool(evalAst(arg, ctx))) return false;
        return true;
      }
      if (fn === "or") {
        for (const arg of node.args) if (toBool(evalAst(arg, ctx))) return true;
        return false;
      }
      if (!Object.hasOwn(FX_BUILTINS, fn)) {
        throw new Error(`Unknown function "${node.n}"`);
      }
      const args = node.args.map((arg) => evalAst(arg, ctx));
      return FX_BUILTINS[fn](args, ctx);
    }
  }
}

export function validateFormula(
  expr: string,
  propNames: string[],
  firstRowCtx?: FxContext,
): { error?: string; sample?: string } {
  const clean = expr.trim();
  if (!clean) return { sample: "" };
  const compiled = compileFormula(clean);
  if (compiled.error) return { error: compiled.error };
  if (!compiled.ast) return { sample: "" };

  const known = new Set(propNames);
  let bad: string | undefined;
  const walk = (node: FxAst) => {
    if (bad) return;
    switch (node.k) {
      case "call": {
        const low = node.n.toLowerCase();
        if (low === "prop" && node.args[0]?.k === "lit" && !known.has(String(node.args[0].v))) {
          bad = `Unknown property "${String(node.args[0].v)}"`;
          return;
        }
        if (!SPECIAL_CALLS.has(low) && !Object.hasOwn(FX_BUILTINS, low)) {
          bad = `Unknown function "${node.n}"`;
          return;
        }
        node.args.forEach(walk);
        break;
      }
      case "name": {
        const low = node.n.toLowerCase();
        if (!known.has(node.n) && !Object.hasOwn(FX_BUILTINS, low)) {
          bad = `Unknown "${node.n}". Use prop("Name") for properties.`;
        }
        break;
      }
      case "bin":
        walk(node.a);
        walk(node.b);
        break;
      case "neg":
      case "not":
        walk(node.a);
        break;
      case "if":
        walk(node.c);
        walk(node.a);
        walk(node.b);
        break;
      case "lit":
        break;
    }
  };
  walk(compiled.ast);
  if (bad) return { error: bad };

  if (!firstRowCtx) return { sample: "No rows to preview" };
  try {
    const val = evalAst(compiled.ast, firstRowCtx);
    const preview =
      val == null || val === ""
        ? "(empty)"
        : typeof val === "boolean"
          ? val
            ? "true"
            : "false"
          : typeof val === "string"
            ? `"${val}"`
            : toStr(val);
    return { sample: `First row: ${preview}` };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Could not evaluate formula" };
  }
}

export function evaluateFormula(
  expr: string,
  ctx: FxContext,
): { value: FxValue; error: string | null } {
  const compiled = compileFormula(expr);
  if (compiled.error) return { value: null, error: compiled.error };
  if (!compiled.ast) return { value: "", error: null };
  try {
    const val = evalAst(compiled.ast, ctx);
    if (typeof val === "number" && !Number.isFinite(val)) {
      return { value: null, error: null };
    }
    return { value: val, error: null };
  } catch (err) {
    return { value: null, error: err instanceof Error ? err.message : "Formula error" };
  }
}
