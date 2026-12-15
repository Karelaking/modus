export type FxValue = string | number | boolean | Date | FxValue[] | null;

type FxToken =
  | { t: "num"; v: number; at: number }
  | { t: "str"; v: string; at: number }
  | { t: "id"; v: string; at: number }
  | { t: "op"; v: string; at: number };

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
};

const astCache = new Map<string, { ast: FxAst | null; error: string | null }>();
const MAX_AST_CACHE = 300;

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
      out.push({ t: "num", v: parseFloat(m[0]), at: i });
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
      out.push({ t: "str", v: s, at: i });
      i = j + 1;
      continue;
    }
    if (/[\p{L}_$]/u.test(c)) {
      const m = /^[\p{L}_$][\p{L}\p{N}_$]*/u.exec(src.slice(i));
      if (!m) throw new Error(`Invalid identifier at position ${i + 1}`);
      out.push({ t: "id", v: m[0], at: i });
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
      out.push({ t: "op", v: two, at: i });
      i += 2;
      continue;
    }
    if ("+-*/%^<>!(),.?:".includes(c)) {
      out.push({ t: "op", v: c, at: i });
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

function toNum(v: FxValue): number {
  if (typeof v === "number") return Number.isFinite(v) ? v : 0;
  if (typeof v === "boolean") return v ? 1 : 0;
  if (v instanceof Date) return v.getTime();
  if (typeof v === "string") {
    const n = parseFloat(v.replace(/[,\s]/g, ""));
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

function toBool(v: FxValue): boolean {
  if (v == null || v === false || v === 0 || v === "") return false;
  if (Array.isArray(v)) return v.length > 0;
  return true;
}

function toStr(v: FxValue): string {
  if (v == null) return "";
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (Array.isArray(v)) return v.map(toStr).join(", ");
  return String(v);
}

function toDate(v: FxValue): Date | null {
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : v;
  if (typeof v === "number" && Number.isFinite(v)) return new Date(v);
  if (typeof v === "string" && v.trim()) {
    const head = v.split("/")[0]?.trim() ?? "";
    const parsed = new Date(head.length === 10 ? `${head}T00:00:00` : head);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  return null;
}

function isEmptyFx(v: FxValue): boolean {
  return v == null || v === "" || v === false || (Array.isArray(v) && v.length === 0);
}

function evalAst(node: FxAst, ctx: FxContext): FxValue {
  switch (node.k) {
    case "lit":
      return node.v;
    case "name":
      return ctx.getPropValue(node.n);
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
          return typeof a === "string" || typeof b === "string"
            ? toStr(a) + toStr(b)
            : toNum(a) + toNum(b);
        case "-":
          return toNum(a) - toNum(b);
        case "*":
          return toNum(a) * toNum(b);
        case "/": {
          const denom = toNum(b);
          return denom === 0 ? 0 : toNum(a) / denom;
        }
        case "%": {
          const denom = toNum(b);
          return denom === 0 ? 0 : toNum(a) % denom;
        }
        case "^":
          return Math.pow(toNum(a), toNum(b));
        case "==":
          return toStr(a) === toStr(b);
        case "!=":
          return toStr(a) !== toStr(b);
        case "<":
          return typeof a === "string" && typeof b === "string" ? a < b : toNum(a) < toNum(b);
        case ">":
          return typeof a === "string" && typeof b === "string" ? a > b : toNum(a) > toNum(b);
        case "<=":
          return typeof a === "string" && typeof b === "string" ? a <= b : toNum(a) <= toNum(b);
        case ">=":
          return typeof a === "string" && typeof b === "string" ? a >= b : toNum(a) >= toNum(b);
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
      if (fn === "prop") {
        const key = node.args[0] ? toStr(evalAst(node.args[0], ctx)) : "";
        return key ? ctx.getPropValue(key) : null;
      }
      const args = node.args.map((arg) => evalAst(arg, ctx));
      switch (fn) {
        case "empty":
          return isEmptyFx(args[0] ?? null);
        case "concat":
          return args.map(toStr).join("");
        case "join": {
          const [list, sep = ", "] = args;
          return Array.isArray(list) ? list.map(toStr).join(toStr(sep)) : toStr(list);
        }
        case "lower":
          return toStr(args[0] ?? "").toLowerCase();
        case "upper":
          return toStr(args[0] ?? "").toUpperCase();
        case "trim":
          return toStr(args[0] ?? "").trim();
        case "length":
          return Array.isArray(args[0]) ? args[0].length : toStr(args[0] ?? "").length;
        case "contains":
          return Array.isArray(args[0])
            ? args[0].some((x) => toStr(x) === toStr(args[1] ?? ""))
            : toStr(args[0] ?? "")
                .toLowerCase()
                .includes(toStr(args[1] ?? "").toLowerCase());
        case "replace":
          return toStr(args[0] ?? "").replaceAll(toStr(args[1] ?? ""), toStr(args[2] ?? ""));
        case "slice":
          return toStr(args[0] ?? "").slice(
            toNum(args[1] ?? 0),
            args[2] !== undefined ? toNum(args[2]) : undefined,
          );
        case "round": {
          const factor = Math.pow(10, Math.max(0, Math.min(8, Math.round(toNum(args[1] ?? 0)))));
          return Math.round(toNum(args[0] ?? 0) * factor) / factor;
        }
        case "floor":
          return Math.floor(toNum(args[0] ?? 0));
        case "ceil":
          return Math.ceil(toNum(args[0] ?? 0));
        case "abs":
          return Math.abs(toNum(args[0] ?? 0));
        case "min":
          return args.length ? Math.min(...args.map(toNum)) : 0;
        case "max":
          return args.length ? Math.max(...args.map(toNum)) : 0;
        case "sum":
          return args.flat().reduce<number>((acc, val) => acc + toNum(val), 0);
        case "avg": {
          const flat = args.flat();
          return flat.length
            ? flat.reduce<number>((acc, val) => acc + toNum(val), 0) / flat.length
            : 0;
        }
        case "now":
          return new Date();
        case "today": {
          const d = new Date();
          d.setHours(0, 0, 0, 0);
          return d;
        }
        case "dateadd": {
          const base = toDate(args[0] ?? null);
          if (!base) return null;
          const amount = Math.round(toNum(args[1] ?? 0));
          const unit = toStr(args[2] ?? "days").toLowerCase();
          const next = new Date(base.getTime());
          if (unit.startsWith("month")) next.setMonth(next.getMonth() + amount);
          else if (unit.startsWith("year")) next.setFullYear(next.getFullYear() + amount);
          else if (unit.startsWith("week")) next.setDate(next.getDate() + amount * 7);
          else if (unit.startsWith("hour")) next.setHours(next.getHours() + amount);
          else next.setDate(next.getDate() + amount);
          return next;
        }
        case "datebetween": {
          const d1 = toDate(args[0] ?? null);
          const d2 = toDate(args[1] ?? null);
          if (!d1 || !d2) return 0;
          const unit = toStr(args[2] ?? "days").toLowerCase();
          const diffMs = d1.getTime() - d2.getTime();
          if (unit.startsWith("hour")) return Math.round(diffMs / 3600000);
          if (unit.startsWith("week")) return Math.round(diffMs / (86400000 * 7));
          return Math.round(diffMs / 86400000);
        }
        case "format":
        case "formatdate": {
          const d = toDate(args[0] ?? null);
          if (!d) return toStr(args[0] ?? "");
          return d.toISOString().slice(0, 10);
        }
        case "tonumber":
          return toNum(args[0] ?? 0);
        default:
          return null;
      }
    }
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
    return { value: evalAst(compiled.ast, ctx), error: null };
  } catch (err) {
    return { value: null, error: err instanceof Error ? err.message : "Formula error" };
  }
}
