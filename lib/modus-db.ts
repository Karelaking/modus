import Papa from "papaparse";
import { evaluateFormula, type FxValue } from "@/lib/modus-db-formula";
import { safeJsonParseObject, sanitizeVaultUrl } from "@/lib/utils";

export const DB_FILE_EXTENSION = ".db.md";

export type DbPropType =
  | "title"
  | "text"
  | "number"
  | "select"
  | "multi_select"
  | "status"
  | "date"
  | "checkbox"
  | "url"
  | "email"
  | "formula"
  | "relation"
  | "created_time"
  | "last_edited_time"
  | "unique_id";

export type DbViewType =
  | "table"
  | "board"
  | "timeline"
  | "chart"
  | "calendar"
  | "gallery"
  | "list"
  | "form"
  | "feed";
export type DbOptionColor =
  | "default"
  | "gray"
  | "brown"
  | "orange"
  | "yellow"
  | "green"
  | "blue"
  | "purple"
  | "pink"
  | "red";
export type DbStatusGroup = "todo" | "doing" | "done";
export type DbNumberFormat = "number" | "comma" | "percent" | "usd" | "inr";
export type DbCalcFn =
  | "count_all"
  | "count_values"
  | "unique"
  | "empty"
  | "not_empty"
  | "percent_empty"
  | "percent_not_empty"
  | "sum"
  | "average"
  | "median"
  | "min"
  | "max"
  | "range"
  | "checked"
  | "unchecked"
  | "percent_checked"
  | "percent_unchecked"
  | "earliest"
  | "latest"
  | "date_range";

export interface DbSelectOption {
  id: string;
  name: string;
  color: DbOptionColor;
  group?: DbStatusGroup;
}

export interface DbProperty {
  id: string;
  name: string;
  type: DbPropType;
  options?: DbSelectOption[];
  defaultOption?: string;
  format?: DbNumberFormat;
  expr?: string;
  prefix?: string;
  next?: number;
}

export interface DbFilterRule {
  id: string;
  prop: string;
  op: string;
  value: string;
}

export interface DbSortRule {
  prop: string;
  desc?: boolean;
}

export interface DbTimelineConfig {
  unit: "day" | "week" | "month" | "quarter" | "year";
  showTable?: boolean;
}

export interface DbChartConfig {
  kind: "bar" | "hbar" | "line" | "donut";
  xProp?: string;
  yProp?: string;
  agg: "count" | "sum" | "avg" | "min" | "max";
}

export interface DbFormField {
  prop: string;
  label?: string;
  required?: boolean;
}

export interface DbFormConfig {
  title?: string;
  description?: string;
  fields?: DbFormField[];
}

export interface DbFeedConfig {
  showBody?: boolean;
}

export interface DbAutomationAction {
  prop: string;
  value?: DbPropValue;
  now?: boolean;
  clear?: boolean;
}

export interface DbAutomation {
  id: string;
  name: string;
  enabled: boolean;
  trigger: { type: "add" } | { type: "edit"; prop: string; to?: string };
  actions: DbAutomationAction[];
}

export interface DbView {
  id: string;
  name: string;
  type: DbViewType;
  filters: DbFilterRule[];
  filterOp: "and" | "or";
  sorts: DbSortRule[];
  hidden: string[];
  order: string[];
  widths: Record<string, number>;
  wrapCols?: string[];
  freezeCol?: string;
  group?: string;
  groupByStatusGroup?: boolean;
  dateProp?: string;
  cardSize?: "small" | "medium" | "large";
  openMode?: "side" | "center";
  calc?: Record<string, DbCalcFn>;
  timeline?: DbTimelineConfig;
  chart?: DbChartConfig;
  form?: DbFormConfig;
  feed?: DbFeedConfig;
}

export type DbPropValue = string | number | boolean | string[] | null | undefined;

export interface DbRow {
  id: string;
  title: string;
  icon?: string;
  props: Record<string, DbPropValue>;
  body: string;
  linkedNotePath?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ModusDatabaseDoc {
  schemaVersion: 1;
  title: string;
  description?: string;
  props: DbProperty[];
  views: DbView[];
  rows: DbRow[];
  automations?: DbAutomation[];
}

export const DB_OPTION_COLORS: readonly DbOptionColor[] = [
  "default",
  "gray",
  "brown",
  "orange",
  "yellow",
  "green",
  "blue",
  "purple",
  "pink",
  "red",
] as const;

export const DB_COLOR_LABELS: Record<DbOptionColor, string> = {
  default: "Default",
  gray: "Gray",
  brown: "Brown",
  orange: "Orange",
  yellow: "Yellow",
  green: "Green",
  blue: "Blue",
  purple: "Purple",
  pink: "Pink",
  red: "Red",
};

export const DB_PROP_LABELS: Record<DbPropType, string> = {
  title: "Title",
  text: "Text",
  number: "Number",
  select: "Select",
  multi_select: "Multi-select",
  status: "Status",
  date: "Date",
  checkbox: "Checkbox",
  url: "URL",
  email: "Email",
  formula: "Formula",
  relation: "Note link",
  created_time: "Created",
  last_edited_time: "Last edited",
  unique_id: "ID",
};

export const DB_VIEW_LABELS: Record<DbViewType, string> = {
  table: "Table",
  board: "Board",
  timeline: "Timeline",
  chart: "Chart",
  calendar: "Calendar",
  gallery: "Gallery",
  list: "List",
  feed: "Feed",
  form: "Form",
};

export const DB_STATUS_GROUP_LABELS: Record<DbStatusGroup, string> = {
  todo: "To-do",
  doing: "In progress",
  done: "Done",
};

export const DB_READONLY_PROPS = new Set<DbPropType>([
  "created_time",
  "last_edited_time",
  "formula",
  "unique_id",
]);

export const DB_RELATIVE_DATES: Record<string, { label: string; amount: number; unit: "d" | "m" }> =
  {
    today: { label: "Today", amount: 0, unit: "d" },
    yesterday: { label: "Yesterday", amount: -1, unit: "d" },
    tomorrow: { label: "Tomorrow", amount: 1, unit: "d" },
    one_week_ago: { label: "1 week ago", amount: -7, unit: "d" },
    one_week_from_now: { label: "1 week from now", amount: 7, unit: "d" },
    one_month_ago: { label: "1 month ago", amount: -1, unit: "m" },
    one_month_from_now: { label: "1 month from now", amount: 1, unit: "m" },
  };

const DB_CODE_BLOCK_RE = /```modus-db\s*\r?\n([\s\S]*?)\r?\n```/i;
const VALID_COLORS = new Set<DbOptionColor>(DB_OPTION_COLORS);
const VALID_STATUS_GROUPS = new Set<DbStatusGroup>(["todo", "doing", "done"]);
const VALID_NUM_FORMATS = new Set<DbNumberFormat>(["number", "comma", "percent", "usd", "inr"]);
const NO_VALUE_OPS = new Set(["empty", "not_empty", "checked", "unchecked"]);

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

export function isDatabaseFilePath(relPath: string): boolean {
  return relPath.toLowerCase().endsWith(DB_FILE_EXTENSION);
}

export function makeDbUid(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function defaultStatusOptions(): DbSelectOption[] {
  return [
    { id: "st_todo", name: "Not started", color: "default", group: "todo" },
    { id: "st_doing", name: "In progress", color: "blue", group: "doing" },
    { id: "st_done", name: "Done", color: "green", group: "done" },
  ];
}

export function isOptionProp(type: DbPropType): boolean {
  return type === "select" || type === "multi_select" || type === "status";
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function formatYmd(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function parseDateRangeValue(raw: unknown): { start: string; end: string } | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const [aRaw, bRaw] = trimmed.split("/", 2);
  const dateRe = /^(\d{4}-\d{2}-\d{2})(?:T(\d{2}:\d{2}))?/;
  const mA = aRaw?.trim().match(dateRe);
  if (!mA) return null;
  const start = mA[2] ? `${mA[1]}T${mA[2]}` : mA[1];
  const mB = bRaw?.trim().match(dateRe);
  const endRaw = mB ? (mB[2] ? `${mB[1]}T${mB[2]}` : mB[1]) : "";
  if (endRaw && endRaw < start) {
    return { start: endRaw, end: start };
  }
  return { start, end: endRaw };
}

export function formatDateRangeDisplay(raw: unknown): string {
  const range = parseDateRangeValue(raw);
  if (!range) return "";
  const fmtSingle = (iso: string) => {
    const datePart = iso.slice(0, 10);
    const timePart = iso.length > 10 ? iso.slice(11) : "";
    const [y, m, d] = datePart.split("-").map(Number);
    const dt = new Date(y, (m || 1) - 1, d || 1);
    const label = dt.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
    return timePart ? `${label} ${timePart}` : label;
  };
  if (!range.end) return fmtSingle(range.start);
  return `${fmtSingle(range.start)} → ${fmtSingle(range.end)}`;
}

export function addDaysToYmd(ymd: string, delta: number): string {
  const m = ymd.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return ymd;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + delta);
  return formatYmd(d);
}

function resolveRelativeDateYmd(key: string): string {
  const spec = DB_RELATIVE_DATES[key];
  if (!spec) return "";
  const d = new Date();
  if (spec.unit === "m") {
    const day = d.getDate();
    d.setDate(1);
    d.setMonth(d.getMonth() + spec.amount);
    const maxDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(day, maxDay));
  } else {
    d.setDate(d.getDate() + spec.amount);
  }
  return formatYmd(d);
}

export function normalizeDatabaseDoc(
  raw: unknown,
  fallbackTitle = "Untitled Database",
): ModusDatabaseDoc {
  const obj =
    raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const title =
    typeof obj.title === "string" && obj.title.trim() ? obj.title.trim() : fallbackTitle;
  const description = typeof obj.description === "string" ? obj.description : "";

  const rawProps = Array.isArray(obj.props) ? obj.props : [];
  const seenPropIds = new Set<string>();
  let hasTitle = false;

  const props: DbProperty[] = [];
  for (let i = 0; i < rawProps.length; i++) {
    const item = rawProps[i];
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const p = item as Record<string, unknown>;
    let type = (
      typeof p.type === "string" && p.type in DB_PROP_LABELS ? p.type : "text"
    ) as DbPropType;
    if (type === "title") {
      if (hasTitle) type = "text";
      else hasTitle = true;
    }
    let id =
      type === "title" ? "title" : typeof p.id === "string" && p.id.trim() ? p.id.trim() : `p_${i}`;
    if (id === "title" && type !== "title") id = `p_${i}`;
    while (seenPropIds.has(id)) id = `${id}_`;
    seenPropIds.add(id);

    const prop: DbProperty = {
      id,
      name: typeof p.name === "string" && p.name.trim() ? p.name.trim() : DB_PROP_LABELS[type],
      type,
    };

    if (isOptionProp(type)) {
      const rawOpts = Array.isArray(p.options) ? p.options : [];
      const seenOptIds = new Set<string>();
      prop.options = rawOpts
        .filter(
          (o): o is Record<string, unknown> =>
            Boolean(o) && typeof o === "object" && !Array.isArray(o),
        )
        .map((o, idx) => {
          let oid = typeof o.id === "string" && o.id.trim() ? o.id.trim() : `${id}_o${idx}`;
          while (seenOptIds.has(oid)) oid = `${oid}_`;
          seenOptIds.add(oid);
          const rawColor =
            typeof o.color === "string" ? (o.color === "amber" ? "orange" : o.color) : "default";
          const color = VALID_COLORS.has(rawColor as DbOptionColor)
            ? (rawColor as DbOptionColor)
            : "default";
          const opt: DbSelectOption = {
            id: oid,
            name: typeof o.name === "string" ? o.name : `Option ${idx + 1}`,
            color,
          };
          if (type === "status") {
            opt.group =
              typeof o.group === "string" && VALID_STATUS_GROUPS.has(o.group as DbStatusGroup)
                ? (o.group as DbStatusGroup)
                : idx === 0
                  ? "todo"
                  : idx === rawOpts.length - 1
                    ? "done"
                    : "doing";
          }
          return opt;
        });
      if (type === "status" && prop.options.length === 0) {
        prop.options = defaultStatusOptions();
      }
      if (
        type === "status" &&
        typeof p.defaultOption === "string" &&
        prop.options.some((o) => o.id === p.defaultOption)
      ) {
        prop.defaultOption = p.defaultOption;
      }
    }

    if (type === "number" || type === "formula") {
      prop.format =
        typeof p.format === "string" && VALID_NUM_FORMATS.has(p.format as DbNumberFormat)
          ? (p.format as DbNumberFormat)
          : "number";
    }
    if (type === "formula") {
      prop.expr = typeof p.expr === "string" ? p.expr : "";
    }
    if (type === "unique_id") {
      prop.prefix = typeof p.prefix === "string" ? p.prefix.slice(0, 12) : "";
      prop.next = typeof p.next === "number" && Number.isInteger(p.next) && p.next > 0 ? p.next : 1;
    }

    props.push(prop);
  }

  if (!hasTitle) {
    props.unshift({ id: "title", name: "Name", type: "title" });
  } else {
    props.sort((a, b) => (a.type === "title" ? -1 : b.type === "title" ? 1 : 0));
  }

  const propIds = new Set(props.map((p) => p.id));
  const rawViews = Array.isArray(obj.views) ? obj.views : [];
  const seenViewIds = new Set<string>();
  const views: DbView[] = [];

  for (let i = 0; i < rawViews.length; i++) {
    const item = rawViews[i];
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const v = item as Record<string, unknown>;
    const type = (
      typeof v.type === "string" && v.type in DB_VIEW_LABELS ? v.type : "table"
    ) as DbViewType;
    let id = typeof v.id === "string" && v.id.trim() ? v.id.trim() : `v_${i}`;
    while (seenViewIds.has(id)) id = `${id}_`;
    seenViewIds.add(id);

    const widths: Record<string, number> = {};
    if (v.widths && typeof v.widths === "object" && !Array.isArray(v.widths)) {
      for (const [k, w] of Object.entries(v.widths as Record<string, unknown>)) {
        if (propIds.has(k) && typeof w === "number" && Number.isFinite(w)) {
          widths[k] = Math.max(80, Math.min(720, Math.round(w)));
        }
      }
    }

    const calc: Record<string, DbCalcFn> = {};
    if (v.calc && typeof v.calc === "object" && !Array.isArray(v.calc)) {
      for (const [k, fn] of Object.entries(v.calc as Record<string, unknown>)) {
        if (propIds.has(k) && typeof fn === "string") {
          calc[k] = fn as DbCalcFn;
        }
      }
    }

    const view: DbView = {
      id,
      name: typeof v.name === "string" && v.name.trim() ? v.name.trim() : DB_VIEW_LABELS[type],
      type,
      filterOp: v.filterOp === "or" ? "or" : "and",
      filters: (Array.isArray(v.filters) ? v.filters : [])
        .filter(
          (f): f is Record<string, unknown> =>
            Boolean(f) && typeof f === "object" && !Array.isArray(f),
        )
        .filter((f) => typeof f.prop === "string" && propIds.has(f.prop))
        .map((f, idx) => ({
          id: typeof f.id === "string" && f.id ? f.id : `f_${idx}`,
          prop: f.prop as string,
          op: typeof f.op === "string" ? f.op : "contains",
          value: typeof f.value === "string" || typeof f.value === "number" ? String(f.value) : "",
        })),
      sorts: (Array.isArray(v.sorts) ? v.sorts : [])
        .filter(
          (s): s is Record<string, unknown> =>
            Boolean(s) && typeof s === "object" && !Array.isArray(s),
        )
        .filter((s) => typeof s.prop === "string" && propIds.has(s.prop))
        .map((s) => ({ prop: s.prop as string, desc: Boolean(s.desc) })),
      hidden: (Array.isArray(v.hidden) ? v.hidden : []).filter(
        (x): x is string => typeof x === "string" && propIds.has(x) && x !== "title",
      ),
      order: (Array.isArray(v.order) ? v.order : []).filter(
        (x): x is string => typeof x === "string" && propIds.has(x),
      ),
      widths,
      wrapCols: (Array.isArray(v.wrapCols) ? v.wrapCols : []).filter(
        (x): x is string => typeof x === "string" && propIds.has(x),
      ),
      freezeCol:
        typeof v.freezeCol === "string" && propIds.has(v.freezeCol) ? v.freezeCol : undefined,
      group: typeof v.group === "string" && propIds.has(v.group) ? v.group : undefined,
      groupByStatusGroup: Boolean(v.groupByStatusGroup),
      dateProp: typeof v.dateProp === "string" && propIds.has(v.dateProp) ? v.dateProp : undefined,
      cardSize:
        v.cardSize === "small" || v.cardSize === "large" || v.cardSize === "medium"
          ? v.cardSize
          : "medium",
      openMode: v.openMode === "center" ? "center" : "side",
      calc,
      ...(v.timeline && typeof v.timeline === "object" && !Array.isArray(v.timeline)
        ? {
            timeline: {
              unit: ["day", "week", "month", "quarter", "year"].includes(
                String((v.timeline as Record<string, unknown>).unit),
              )
                ? ((v.timeline as Record<string, unknown>).unit as DbTimelineConfig["unit"])
                : "month",
              showTable: (v.timeline as Record<string, unknown>).showTable !== false,
            },
          }
        : {}),
      ...(v.chart && typeof v.chart === "object" && !Array.isArray(v.chart)
        ? {
            chart: {
              kind: ["bar", "hbar", "line", "donut"].includes(
                String((v.chart as Record<string, unknown>).kind),
              )
                ? ((v.chart as Record<string, unknown>).kind as DbChartConfig["kind"])
                : "bar",
              xProp:
                typeof (v.chart as Record<string, unknown>).xProp === "string" &&
                propIds.has((v.chart as Record<string, unknown>).xProp as string)
                  ? ((v.chart as Record<string, unknown>).xProp as string)
                  : undefined,
              yProp:
                typeof (v.chart as Record<string, unknown>).yProp === "string"
                  ? ((v.chart as Record<string, unknown>).yProp as string)
                  : "count",
              agg: ["count", "sum", "avg", "min", "max"].includes(
                String((v.chart as Record<string, unknown>).agg),
              )
                ? ((v.chart as Record<string, unknown>).agg as DbChartConfig["agg"])
                : "count",
            },
          }
        : {}),
      ...(v.form && typeof v.form === "object" && !Array.isArray(v.form)
        ? { form: v.form as DbFormConfig }
        : {}),
      ...(v.feed && typeof v.feed === "object" && !Array.isArray(v.feed)
        ? { feed: v.feed as DbFeedConfig }
        : {}),
    };

    if (type === "board" && !view.group) {
      view.group = props.find((p) => p.type === "status" || p.type === "select")?.id;
    }
    if ((type === "calendar" || type === "timeline") && !view.dateProp) {
      view.dateProp = props.find((p) => p.type === "date")?.id;
    }
    if (type === "timeline" && !view.timeline) {
      view.timeline = { unit: "month", showTable: true };
    }
    if (type === "chart" && !view.chart) {
      view.chart = {
        kind: "bar",
        xProp: props.find((p) => p.type === "status" || p.type === "select")?.id ?? props[0]?.id,
        yProp: "count",
        agg: "count",
      };
    }
    views.push(view);
  }

  if (views.length === 0) {
    views.push(makeDatabaseView("table", props, "v_table"));
  }

  const rawRows = Array.isArray(obj.rows) ? obj.rows : [];
  const seenRowIds = new Set<string>();
  const now = new Date().toISOString();
  const rows: DbRow[] = [];

  for (let i = 0; i < rawRows.length; i++) {
    const item = rawRows[i];
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const r = item as Record<string, unknown>;
    let rid = typeof r.id === "string" && r.id.trim() ? r.id.trim() : `row_${i}`;
    while (seenRowIds.has(rid)) rid = `${rid}_`;
    seenRowIds.add(rid);

    const rowProps: Record<string, DbPropValue> = {};
    if (r.props && typeof r.props === "object" && !Array.isArray(r.props)) {
      for (const [k, val] of Object.entries(r.props as Record<string, unknown>)) {
        if (!propIds.has(k) || k === "title") continue;
        if (
          typeof val === "string" ||
          typeof val === "number" ||
          typeof val === "boolean" ||
          Array.isArray(val)
        ) {
          rowProps[k] = Array.isArray(val)
            ? val.filter((x): x is string => typeof x === "string")
            : val;
        }
      }
    }

    rows.push({
      id: rid,
      title: typeof r.title === "string" ? r.title : "",
      icon: typeof r.icon === "string" ? r.icon : undefined,
      props: rowProps,
      body: typeof r.body === "string" ? r.body : "",
      linkedNotePath: typeof r.linkedNotePath === "string" ? r.linkedNotePath : undefined,
      createdAt: typeof r.createdAt === "string" && r.createdAt ? r.createdAt : now,
      updatedAt: typeof r.updatedAt === "string" && r.updatedAt ? r.updatedAt : now,
    });
  }

  const rawAutomations = Array.isArray(obj.automations) ? obj.automations : [];
  const automations: DbAutomation[] = rawAutomations
    .filter(
      (a): a is Record<string, unknown> => Boolean(a) && typeof a === "object" && !Array.isArray(a),
    )
    .map((a, idx) => {
      const trig =
        a.trigger && typeof a.trigger === "object" && !Array.isArray(a.trigger)
          ? (a.trigger as Record<string, unknown>)
          : {};
      const trigger: DbAutomation["trigger"] =
        trig.type === "edit" && typeof trig.prop === "string" && propIds.has(trig.prop)
          ? {
              type: "edit",
              prop: trig.prop,
              ...(typeof trig.to === "string" ? { to: trig.to } : {}),
            }
          : { type: "add" };
      const actions = (Array.isArray(a.actions) ? a.actions : [])
        .filter(
          (x): x is Record<string, unknown> =>
            Boolean(x) && typeof x === "object" && !Array.isArray(x),
        )
        .filter((x) => typeof x.prop === "string" && propIds.has(x.prop))
        .map((x) => ({
          prop: x.prop as string,
          ...(x.now
            ? { now: true }
            : x.clear
              ? { clear: true }
              : { value: x.value as DbPropValue }),
        }));
      return {
        id: typeof a.id === "string" && a.id ? a.id : `auto_${idx}`,
        name: typeof a.name === "string" && a.name ? a.name : "Automation",
        enabled: a.enabled !== false,
        trigger,
        actions,
      };
    })
    .filter((a) => a.actions.length > 0);

  return {
    schemaVersion: 1,
    title,
    description,
    props,
    views,
    rows,
    ...(automations.length > 0 ? { automations } : {}),
  };
}

export function makeDatabaseView(
  type: DbViewType,
  props: DbProperty[],
  id = makeDbUid("v"),
): DbView {
  const view: DbView = {
    id,
    name: DB_VIEW_LABELS[type],
    type,
    filters: [],
    filterOp: "and",
    sorts: [],
    hidden: [],
    order: props.map((p) => p.id),
    widths: {},
    cardSize: "medium",
    openMode: "side",
    calc: {},
  };
  if (type === "board") {
    view.group = props.find((p) => p.type === "status" || p.type === "select")?.id;
  }
  if (type === "calendar" || type === "timeline") {
    view.dateProp = props.find((p) => p.type === "date")?.id;
  }
  if (type === "timeline") {
    view.timeline = { unit: "month", showTable: true };
  }
  if (type === "chart") {
    view.chart = {
      kind: "bar",
      xProp: props.find((p) => p.type === "status" || p.type === "select")?.id ?? props[0]?.id,
      yProp: "count",
      agg: "count",
    };
  }
  return view;
}

export function parseDatabaseJson(
  rawJson: string,
  fallbackTitle = "Inline Database",
): ModusDatabaseDoc {
  const parsed = safeJsonParseObject(rawJson);
  if (parsed) {
    return normalizeDatabaseDoc(parsed, fallbackTitle);
  }
  return createStarterDatabaseDoc(fallbackTitle);
}

export function serializeDatabaseJson(doc: ModusDatabaseDoc): string {
  return JSON.stringify(normalizeDatabaseDoc(doc, doc.title));
}

export function parseDatabaseMarkdown(
  rawMarkdown: string,
  fallbackTitle = "Untitled Database",
): ModusDatabaseDoc {
  const match = rawMarkdown.match(DB_CODE_BLOCK_RE);
  if (match?.[1]) {
    const parsed = safeJsonParseObject(match[1]);
    if (parsed) {
      return normalizeDatabaseDoc(parsed, fallbackTitle);
    }
  }
  const headingMatch = rawMarkdown.match(/^#\s+(.+)$/m);
  return normalizeDatabaseDoc({ title: headingMatch?.[1]?.trim() || fallbackTitle }, fallbackTitle);
}

export function serializeDatabaseMarkdown(doc: ModusDatabaseDoc): string {
  const normalized = normalizeDatabaseDoc(doc, doc.title);
  const lines = ["---", "modus_type: database", "---", "", `# ${normalized.title}`, ""];
  if (normalized.description?.trim()) {
    lines.push(normalized.description.trim(), "");
  }
  lines.push("```modus-db", JSON.stringify(normalized, null, 2), "```", "");
  return lines.join("\n");
}

export function createStarterDatabaseDoc(
  title: string,
  initialView?: DbViewType,
): ModusDatabaseDoc {
  const statusId = "p_status";
  const priorityId = "p_priority";
  const dueId = "p_due";
  const tagsId = "p_tags";
  const doneId = "p_done";
  const pointsId = "p_points";

  const props: DbProperty[] = [
    { id: "title", name: "Task", type: "title" },
    {
      id: statusId,
      name: "Status",
      type: "status",
      defaultOption: "st_todo",
      options: defaultStatusOptions(),
    },
    {
      id: priorityId,
      name: "Priority",
      type: "select",
      options: [
        { id: "pr_high", name: "High", color: "red" },
        { id: "pr_med", name: "Medium", color: "orange" },
        { id: "pr_low", name: "Low", color: "blue" },
      ],
    },
    { id: dueId, name: "Due date", type: "date" },
    {
      id: tagsId,
      name: "Tags",
      type: "multi_select",
      options: [
        { id: "tg_docs", name: "Docs", color: "purple" },
        { id: "tg_plan", name: "Planning", color: "blue" },
        { id: "tg_design", name: "Design", color: "pink" },
        { id: "tg_ship", name: "Release", color: "green" },
      ],
    },
    { id: pointsId, name: "Estimate", type: "number", format: "comma" },
    { id: doneId, name: "Reviewed", type: "checkbox" },
  ];

  const today = formatYmd(new Date());
  const plus2 = addDaysToYmd(today, 2);
  const plus5 = addDaysToYmd(today, 5);
  const plus8 = addDaysToYmd(today, 8);
  const now = new Date().toISOString();

  const doc = normalizeDatabaseDoc(
    {
      schemaVersion: 1,
      title,
      description:
        "Portable Markdown database supporting Table, Board, Timeline, Chart, Calendar, Gallery, List, Feed, and Form views.",
      props,
      views: [
        {
          id: "v_table",
          name: "Table",
          type: "table",
          filters: [],
          filterOp: "and",
          sorts: [],
          hidden: [],
          order: props.map((p) => p.id),
          widths: { title: 260, [statusId]: 145, [priorityId]: 125, [dueId]: 195 },
          calc: { title: "count_all", [pointsId]: "sum", [doneId]: "checked" },
        },
        {
          id: "v_board",
          name: "Board",
          type: "board",
          filters: [],
          filterOp: "and",
          sorts: [],
          hidden: [],
          order: props.map((p) => p.id),
          widths: {},
          group: statusId,
        },
        {
          id: "v_timeline",
          name: "Timeline",
          type: "timeline",
          filters: [],
          filterOp: "and",
          sorts: [],
          hidden: [],
          order: props.map((p) => p.id),
          widths: {},
          dateProp: dueId,
          timeline: { unit: "week", showTable: true },
        },
        {
          id: "v_chart",
          name: "Chart",
          type: "chart",
          filters: [],
          filterOp: "and",
          sorts: [],
          hidden: [],
          order: props.map((p) => p.id),
          widths: {},
          chart: { kind: "bar", xProp: statusId, yProp: "count", agg: "count" },
        },
        {
          id: "v_calendar",
          name: "Calendar",
          type: "calendar",
          filters: [],
          filterOp: "and",
          sorts: [],
          hidden: [],
          order: props.map((p) => p.id),
          widths: {},
          dateProp: dueId,
        },
        {
          id: "v_gallery",
          name: "Gallery",
          type: "gallery",
          filters: [],
          filterOp: "and",
          sorts: [],
          hidden: [],
          order: props.map((p) => p.id),
          widths: {},
          cardSize: "medium",
        },
        {
          id: "v_list",
          name: "List",
          type: "list",
          filters: [],
          filterOp: "and",
          sorts: [],
          hidden: [],
          order: props.map((p) => p.id),
          widths: {},
        },
        {
          id: "v_feed",
          name: "Feed",
          type: "feed",
          filters: [],
          filterOp: "and",
          sorts: [],
          hidden: [],
          order: props.map((p) => p.id),
          widths: {},
          feed: { showBody: true },
        },
        {
          id: "v_form",
          name: "Form",
          type: "form",
          filters: [],
          filterOp: "and",
          sorts: [],
          hidden: [],
          order: props.map((p) => p.id),
          widths: {},
        },
      ],
      rows: [
        {
          id: "row_1",
          icon: "🚀",
          title: "Outline project milestones",
          props: {
            [statusId]: "st_doing",
            [priorityId]: "pr_high",
            [dueId]: `${today}/${plus2}`,
            [tagsId]: ["tg_plan", "tg_ship"],
            [pointsId]: 5,
            [doneId]: true,
          },
          body: "## Notes\n\n- Break deliverables into small weekly goals\n- Link supporting notes using `[[WikiLinks]]`",
          createdAt: now,
          updatedAt: now,
        },
        {
          id: "row_2",
          icon: "🎨",
          title: "Design visual moodboard",
          props: {
            [statusId]: "st_todo",
            [priorityId]: "pr_med",
            [dueId]: `${plus2}/${plus5}`,
            [tagsId]: ["tg_design"],
            [pointsId]: 3,
            [doneId]: false,
          },
          body: "Collect reference layouts and color tokens.",
          createdAt: now,
          updatedAt: now,
        },
        {
          id: "row_3",
          icon: "✅",
          title: "Publish starter docs",
          props: {
            [statusId]: "st_done",
            [priorityId]: "pr_low",
            [dueId]: `${plus5}/${plus8}`,
            [tagsId]: ["tg_docs"],
            [pointsId]: 2,
            [doneId]: true,
          },
          body: "All markdown pages exported cleanly.",
          createdAt: now,
          updatedAt: now,
        },
      ],
    },
    title,
  );
  if (initialView) {
    const idx = doc.views.findIndex((v) => v.type === initialView);
    if (idx > 0) {
      const [picked] = doc.views.splice(idx, 1);
      doc.views.unshift(picked);
    }
  }
  return doc;
}

export function createStarterDatabaseMarkdown(title: string): string {
  return serializeDatabaseMarkdown(createStarterDatabaseDoc(title));
}

export function getOrderedProps(doc: ModusDatabaseDoc, view: DbView): DbProperty[] {
  const byId = new Map(doc.props.map((p) => [p.id, p]));
  const result: DbProperty[] = [];
  const seen = new Set<string>();
  for (const id of view.order) {
    const prop = byId.get(id);
    if (prop && !seen.has(id)) {
      result.push(prop);
      seen.add(id);
    }
  }
  for (const prop of doc.props) {
    if (!seen.has(prop.id)) {
      result.push(prop);
      seen.add(prop.id);
    }
  }
  return result;
}

export function getVisibleProps(doc: ModusDatabaseDoc, view: DbView): DbProperty[] {
  const hiddenSet = new Set(view.hidden);
  return getOrderedProps(doc, view).filter((p) => p.type === "title" || !hiddenSet.has(p.id));
}

export function getPropOption(prop: DbProperty, optionId: unknown): DbSelectOption | null {
  if (typeof optionId !== "string") return null;
  return prop.options?.find((o) => o.id === optionId) ?? null;
}

function rawFormulaValue(
  doc: ModusDatabaseDoc,
  row: DbRow,
  prop: DbProperty,
  cache: Map<string, FxValue>,
  stack: Set<string>,
): FxValue {
  const cacheKey = `${row.id}:${prop.id}`;
  if (cache.has(cacheKey)) return cache.get(cacheKey) ?? null;
  if (stack.has(cacheKey)) return "#Cycle";

  stack.add(cacheKey);
  try {
    const res = evaluateFormula(prop.expr ?? "", {
      getPropValue: (nameOrId) => {
        const target =
          doc.props.find((p) => p.id === nameOrId) ??
          doc.props.find((p) => p.name.toLowerCase() === nameOrId.toLowerCase());
        if (!target) return null;
        if (target.type === "formula") {
          return rawFormulaValue(doc, row, target, cache, stack);
        }
        const v = getRowPropValue(doc, row, target, cache, stack);
        if (v == null) return null;
        if (target.type === "select" || target.type === "status") {
          return getPropOption(target, v)?.name ?? "";
        }
        if (target.type === "multi_select" && Array.isArray(v)) {
          return v.map((id) => getPropOption(target, id)?.name ?? "").filter(Boolean);
        }
        if (
          typeof v === "string" ||
          typeof v === "number" ||
          typeof v === "boolean" ||
          Array.isArray(v)
        ) {
          return v;
        }
        return null;
      },
    });
    const finalVal = res.error ? `#Err: ${res.error}` : res.value;
    cache.set(cacheKey, finalVal);
    return finalVal;
  } finally {
    stack.delete(cacheKey);
  }
}

export function getRowPropValue(
  doc: ModusDatabaseDoc,
  row: DbRow,
  prop: DbProperty,
  formulaCache?: Map<string, FxValue>,
  stack?: Set<string>,
): DbPropValue {
  if (prop.type === "title") return row.title;
  if (prop.type === "created_time") return row.createdAt;
  if (prop.type === "last_edited_time") return row.updatedAt;
  if (prop.type === "formula") {
    const val = rawFormulaValue(doc, row, prop, formulaCache ?? new Map(), stack ?? new Set());
    if (val instanceof Date) return formatYmd(val);
    if (Array.isArray(val)) return val.map((x) => (x == null ? "" : String(x)));
    return val;
  }
  return row.props[prop.id];
}

export function formatNumberDisplay(value: unknown, format: DbNumberFormat = "number"): string {
  const num = typeof value === "number" ? value : Number(value);
  if (value === "" || value == null || !Number.isFinite(num)) return "";
  switch (format) {
    case "comma":
      return num.toLocaleString();
    case "percent":
      return `${num.toLocaleString()}%`;
    case "usd":
      return `$${num.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    case "inr":
      return `₹${num.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
    default:
      return String(num);
  }
}

export function getPropDisplayText(
  doc: ModusDatabaseDoc,
  row: DbRow,
  prop: DbProperty,
  formulaCache?: Map<string, FxValue>,
): string {
  const val = getRowPropValue(doc, row, prop, formulaCache);
  if (val == null || val === "") return "";
  switch (prop.type) {
    case "number":
      return formatNumberDisplay(val, prop.format);
    case "formula":
      if (typeof val === "number") return formatNumberDisplay(val, prop.format);
      if (typeof val === "boolean") return val ? "✓" : "";
      if (Array.isArray(val)) return val.join(", ");
      return String(val);
    case "select":
    case "status":
      return getPropOption(prop, val)?.name ?? "";
    case "multi_select":
      return (Array.isArray(val) ? val : [])
        .map((id) => getPropOption(prop, id)?.name ?? "")
        .filter(Boolean)
        .join(", ");
    case "checkbox":
      return val ? "✓" : "";
    case "date":
      return formatDateRangeDisplay(val);
    case "created_time":
    case "last_edited_time":
      return new Date(String(val)).toLocaleString(undefined, {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    case "unique_id":
      return prop.prefix ? `${prop.prefix}-${String(val)}` : String(val);
    case "relation":
      return (Array.isArray(val) ? val : []).join(", ");
    default:
      return Array.isArray(val) ? val.join(", ") : String(val);
  }
}

export function isPropValueEmpty(doc: ModusDatabaseDoc, row: DbRow, prop: DbProperty): boolean {
  const v = getRowPropValue(doc, row, prop);
  return v == null || v === "" || v === false || (Array.isArray(v) && v.length === 0);
}

export type FilterOpKind = "text" | "number" | "option" | "multi" | "date" | "checkbox";

export function getFilterOpKind(type: DbPropType): FilterOpKind {
  switch (type) {
    case "number":
    case "unique_id":
      return "number";
    case "select":
    case "status":
      return "option";
    case "multi_select":
    case "relation":
      return "multi";
    case "date":
    case "created_time":
    case "last_edited_time":
      return "date";
    case "checkbox":
      return "checkbox";
    default:
      return "text";
  }
}

export const FILTER_OPS_BY_KIND: Record<FilterOpKind, Array<{ op: string; label: string }>> = {
  text: [
    { op: "contains", label: "Contains" },
    { op: "not_contains", label: "Does not contain" },
    { op: "is", label: "Is" },
    { op: "is_not", label: "Is not" },
    { op: "starts", label: "Starts with" },
    { op: "empty", label: "Is empty" },
    { op: "not_empty", label: "Is not empty" },
  ],
  number: [
    { op: "eq", label: "=" },
    { op: "ne", label: "≠" },
    { op: "gt", label: ">" },
    { op: "lt", label: "<" },
    { op: "ge", label: "≥" },
    { op: "le", label: "≤" },
    { op: "empty", label: "Is empty" },
    { op: "not_empty", label: "Is not empty" },
  ],
  option: [
    { op: "is", label: "Is" },
    { op: "is_not", label: "Is not" },
    { op: "empty", label: "Is empty" },
    { op: "not_empty", label: "Is not empty" },
  ],
  multi: [
    { op: "has", label: "Contains" },
    { op: "has_not", label: "Does not contain" },
    { op: "empty", label: "Is empty" },
    { op: "not_empty", label: "Is not empty" },
  ],
  date: [
    { op: "is", label: "Is" },
    { op: "before", label: "Before" },
    { op: "after", label: "After" },
    { op: "on_before", label: "On or before" },
    { op: "on_after", label: "On or after" },
    { op: "empty", label: "Is empty" },
    { op: "not_empty", label: "Is not empty" },
  ],
  checkbox: [
    { op: "checked", label: "Checked" },
    { op: "unchecked", label: "Unchecked" },
  ],
};

function matchFilterRule(
  doc: ModusDatabaseDoc,
  row: DbRow,
  prop: DbProperty,
  rule: DbFilterRule,
  formulaCache: Map<string, FxValue>,
): boolean {
  const kind = getFilterOpKind(prop.type);
  const val = getRowPropValue(doc, row, prop, formulaCache);
  const empty =
    val == null ||
    val === "" ||
    (Array.isArray(val) && val.length === 0) ||
    (kind === "checkbox" && !val);

  if (rule.op === "empty") return empty;
  if (rule.op === "not_empty") return !empty;
  if (!NO_VALUE_OPS.has(rule.op) && !rule.value) return true;

  switch (kind) {
    case "checkbox":
      return rule.op === "unchecked" ? !val : Boolean(val);
    case "number": {
      const a = Number(val);
      const b = Number(rule.value);
      if (empty || !Number.isFinite(a) || !Number.isFinite(b)) return false;
      if (rule.op === "eq") return a === b;
      if (rule.op === "ne") return a !== b;
      if (rule.op === "gt") return a > b;
      if (rule.op === "lt") return a < b;
      if (rule.op === "ge") return a >= b;
      if (rule.op === "le") return a <= b;
      return true;
    }
    case "option": {
      const isGroupFilter = rule.value.startsWith("g:");
      const opt = getPropOption(prop, val);
      const same = isGroupFilter ? opt?.group === rule.value.slice(2) : val === rule.value;
      return rule.op === "is_not" ? !same : same;
    }
    case "multi": {
      const has = Array.isArray(val) && val.includes(rule.value);
      return rule.op === "has_not" ? !has : has;
    }
    case "date": {
      const target =
        rule.value in DB_RELATIVE_DATES
          ? resolveRelativeDateYmd(rule.value)
          : rule.value.slice(0, 10);
      if (!target) return true;
      const range =
        prop.type === "date"
          ? parseDateRangeValue(val)
          : typeof val === "string" && val
            ? { start: val.slice(0, 10), end: "" }
            : null;
      if (!range) return false;
      const a = range.start.slice(0, 10);
      const z = (range.end || range.start).slice(0, 10);
      if (rule.op === "is") return a <= target && target <= z;
      if (rule.op === "before") return a < target;
      if (rule.op === "after") return z > target;
      if (rule.op === "on_before") return a <= target;
      if (rule.op === "on_after") return z >= target;
      return true;
    }
    default: {
      const hay = getPropDisplayText(doc, row, prop, formulaCache).toLowerCase();
      const needle = rule.value.toLowerCase();
      if (rule.op === "contains") return hay.includes(needle);
      if (rule.op === "not_contains") return !hay.includes(needle);
      if (rule.op === "is") return hay === needle;
      if (rule.op === "is_not") return hay !== needle;
      if (rule.op === "starts") return hay.startsWith(needle);
      return true;
    }
  }
}

export function queryDatabaseRows(
  doc: ModusDatabaseDoc,
  view: DbView,
  searchQuery = "",
): { rows: DbRow[]; formulaCache: Map<string, FxValue> } {
  const formulaCache = new Map<string, FxValue>();
  const propMap = new Map(doc.props.map((p) => [p.id, p]));
  const activeFilters = view.filters.filter(
    (f) => propMap.has(f.prop) && (NO_VALUE_OPS.has(f.op) || f.value !== ""),
  );

  let rows = doc.rows.filter((row) => {
    if (activeFilters.length > 0) {
      const results = activeFilters.map((rule) => {
        const prop = propMap.get(rule.prop);
        return prop ? matchFilterRule(doc, row, prop, rule, formulaCache) : true;
      });
      const pass = view.filterOp === "or" ? results.some(Boolean) : results.every(Boolean);
      if (!pass) return false;
    }

    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      row.title.toLowerCase().includes(q) ||
      doc.props.some((prop) =>
        getPropDisplayText(doc, row, prop, formulaCache).toLowerCase().includes(q),
      )
    );
  });

  if (view.sorts.length > 0) {
    rows = rows
      .map((row, idx) => ({ row, idx }))
      .toSorted((a, b) => {
        for (const sort of view.sorts) {
          const prop = propMap.get(sort.prop);
          if (!prop) continue;
          const ka = getSortKey(doc, a.row, prop, formulaCache);
          const kb = getSortKey(doc, b.row, prop, formulaCache);
          if (ka === null && kb === null) continue;
          if (ka === null) return 1;
          if (kb === null) return -1;
          const cmp =
            typeof ka === "number" && typeof kb === "number"
              ? ka - kb
              : collator.compare(String(ka), String(kb));
          if (cmp !== 0) return sort.desc ? -cmp : cmp;
        }
        return a.idx - b.idx;
      })
      .map((entry) => entry.row);
  }

  return { rows, formulaCache };
}

function getSortKey(
  doc: ModusDatabaseDoc,
  row: DbRow,
  prop: DbProperty,
  formulaCache: Map<string, FxValue>,
): string | number | null {
  const val = getRowPropValue(doc, row, prop, formulaCache);
  if (prop.type === "number" || prop.type === "unique_id") {
    const n = Number(val);
    return val == null || val === "" || !Number.isFinite(n) ? null : n;
  }
  if (prop.type === "select" || prop.type === "status") {
    const idx = (prop.options ?? []).findIndex((o) => o.id === val);
    return idx < 0 ? null : idx;
  }
  if (prop.type === "checkbox") return val ? 1 : 0;
  if (prop.type === "date" || prop.type === "created_time" || prop.type === "last_edited_time") {
    return typeof val === "string" && val ? val : null;
  }
  const text = getPropDisplayText(doc, row, prop, formulaCache);
  return text || null;
}

/**
 * Notion-style Auto-Fill: builds a new row pre-populated with Status defaultOption,
 * active view AND-filters (so new rows appear immediately in filtered views),
 * and contextual presets (board column / calendar day).
 */
export function createDatabaseRow(
  doc: ModusDatabaseDoc,
  view: DbView | null,
  options?: { title?: string; preset?: Record<string, DbPropValue> },
): { nextDoc: ModusDatabaseDoc; row: DbRow } {
  const now = new Date().toISOString();
  const nextProps: DbProperty[] = doc.props.map((p) => ({ ...p }));
  const rowProps: Record<string, DbPropValue> = {};

  // 1. Default status options
  for (const prop of nextProps) {
    if (prop.type === "status" && prop.defaultOption) {
      rowProps[prop.id] = prop.defaultOption;
    }
    if (prop.type === "unique_id") {
      const nextNum = prop.next ?? 1;
      rowProps[prop.id] = nextNum;
      prop.next = nextNum + 1;
    }
  }

  // 2. Auto-fill from active AND filters
  if (view && view.filterOp === "and") {
    for (const rule of view.filters) {
      const prop = nextProps.find((p) => p.id === rule.prop);
      if (!prop || DB_READONLY_PROPS.has(prop.type) || prop.type === "title") continue;
      if (rule.op === "is" && (prop.type === "select" || prop.type === "status") && rule.value) {
        if (rule.value.startsWith("g:")) {
          const groupKey = rule.value.slice(2);
          const matchOpt = prop.options?.find((o) => o.group === groupKey);
          if (matchOpt) rowProps[prop.id] = matchOpt.id;
        } else {
          rowProps[prop.id] = rule.value;
        }
      } else if (rule.op === "has" && prop.type === "multi_select" && rule.value) {
        rowProps[prop.id] = [rule.value];
      } else if (rule.op === "checked" && prop.type === "checkbox") {
        rowProps[prop.id] = true;
      } else if (rule.op === "is" && prop.type === "date" && rule.value) {
        rowProps[prop.id] =
          rule.value in DB_RELATIVE_DATES ? resolveRelativeDateYmd(rule.value) : rule.value;
      } else if (
        (rule.op === "is" || rule.op === "contains") &&
        (prop.type === "text" || prop.type === "url" || prop.type === "email") &&
        rule.value
      ) {
        rowProps[prop.id] = rule.value;
      }
    }
  }

  // 3. Apply explicit preset (e.g., Kanban column or Calendar date)
  if (options?.preset) {
    for (const [k, v] of Object.entries(options.preset)) {
      if (v === undefined || v === null) delete rowProps[k];
      else rowProps[k] = v;
    }
  }

  const rawRow: DbRow = {
    id: makeDbUid("row"),
    title: options?.title ?? "",
    props: rowProps,
    body: "",
    createdAt: now,
    updatedAt: now,
  };
  const row = applyAutomationsToRow({ ...doc, props: nextProps }, rawRow, { type: "add" });

  return {
    row,
    nextDoc: {
      ...doc,
      props: nextProps,
      rows: [...doc.rows, row],
    },
  };
}

export function getAvailableCalcsForProp(prop: DbProperty): Array<{ fn: DbCalcFn; label: string }> {
  const kind = getFilterOpKind(prop.type);
  const base: Array<{ fn: DbCalcFn; label: string }> = [
    { fn: "count_all", label: "Count all" },
    { fn: "count_values", label: "Count values" },
    { fn: "unique", label: "Count unique" },
    { fn: "empty", label: "Count empty" },
    { fn: "not_empty", label: "Count filled" },
    { fn: "percent_empty", label: "Percent empty" },
    { fn: "percent_not_empty", label: "Percent filled" },
  ];
  if (kind === "number") {
    return [
      ...base,
      { fn: "sum", label: "Sum" },
      { fn: "average", label: "Average" },
      { fn: "median", label: "Median" },
      { fn: "min", label: "Min" },
      { fn: "max", label: "Max" },
      { fn: "range", label: "Range" },
    ];
  }
  if (kind === "checkbox") {
    return [
      { fn: "count_all", label: "Count all" },
      { fn: "checked", label: "Checked" },
      { fn: "unchecked", label: "Unchecked" },
      { fn: "percent_checked", label: "Percent checked" },
      { fn: "percent_unchecked", label: "Percent unchecked" },
    ];
  }
  if (kind === "date") {
    return [
      ...base,
      { fn: "earliest", label: "Earliest" },
      { fn: "latest", label: "Latest" },
      { fn: "date_range", label: "Date range (days)" },
    ];
  }
  return base;
}

export function computeColumnCalc(
  doc: ModusDatabaseDoc,
  prop: DbProperty,
  rows: DbRow[],
  fn: DbCalcFn,
  formulaCache?: Map<string, FxValue>,
): string {
  const n = rows.length;
  const pct = (part: number) => `${n === 0 ? 0 : Math.round((part / n) * 1000) / 10}%`;
  const filledRows = rows.filter((r) => !isPropValueEmpty(doc, r, prop));

  switch (fn) {
    case "count_all":
      return String(n);
    case "count_values":
      return String(
        filledRows.reduce((acc, r) => {
          const v = getRowPropValue(doc, r, prop, formulaCache);
          return acc + (Array.isArray(v) ? v.length : 1);
        }, 0),
      );
    case "unique": {
      const set = new Set<string>();
      for (const r of filledRows) {
        const v = getRowPropValue(doc, r, prop, formulaCache);
        if (Array.isArray(v)) v.forEach((x) => set.add(String(x)));
        else set.add(getPropDisplayText(doc, r, prop, formulaCache));
      }
      return String(set.size);
    }
    case "empty":
      return String(n - filledRows.length);
    case "not_empty":
      return String(filledRows.length);
    case "percent_empty":
      return pct(n - filledRows.length);
    case "percent_not_empty":
      return pct(filledRows.length);
    case "checked":
      return String(
        rows.filter((r) => Boolean(getRowPropValue(doc, r, prop, formulaCache))).length,
      );
    case "unchecked":
      return String(rows.filter((r) => !getRowPropValue(doc, r, prop, formulaCache)).length);
    case "percent_checked":
      return pct(rows.filter((r) => Boolean(getRowPropValue(doc, r, prop, formulaCache))).length);
    case "percent_unchecked":
      return pct(rows.filter((r) => !getRowPropValue(doc, r, prop, formulaCache)).length);
    case "earliest":
    case "latest":
    case "date_range": {
      const dates = rows
        .map((r) => parseDateRangeValue(getRowPropValue(doc, r, prop, formulaCache)))
        .filter((d): d is { start: string; end: string } => Boolean(d));
      if (dates.length === 0) return "—";
      const starts = dates.map((d) => d.start.slice(0, 10)).toSorted();
      const ends = dates.map((d) => (d.end || d.start).slice(0, 10)).toSorted();
      if (fn === "earliest") return formatDateRangeDisplay(starts[0]);
      if (fn === "latest") return formatDateRangeDisplay(ends[ends.length - 1]);
      const diffMs = new Date(ends[ends.length - 1]).getTime() - new Date(starts[0]).getTime();
      return `${Math.round(diffMs / 86400000)}d`;
    }
    default: {
      const nums = rows
        .map((r) => {
          const v = getRowPropValue(doc, r, prop, formulaCache);
          const num = typeof v === "number" ? v : Number(v);
          return v == null || v === "" || !Number.isFinite(num) ? null : num;
        })
        .filter((x): x is number => x !== null)
        .toSorted((a, b) => a - b);
      if (nums.length === 0) return "—";
      const sum = nums.reduce((a, b) => a + b, 0);
      const mid = Math.floor(nums.length / 2);
      if (fn === "sum") return formatNumberDisplay(Number(sum.toPrecision(10)), prop.format);
      if (fn === "average")
        return formatNumberDisplay(Math.round((sum / nums.length) * 100) / 100, prop.format);
      if (fn === "median")
        return formatNumberDisplay(
          nums.length % 2 === 1 ? nums[mid] : (nums[mid - 1] + nums[mid]) / 2,
          prop.format,
        );
      if (fn === "min") return formatNumberDisplay(nums[0], prop.format);
      if (fn === "max") return formatNumberDisplay(nums[nums.length - 1], prop.format);
      if (fn === "range") return formatNumberDisplay(nums[nums.length - 1] - nums[0], prop.format);
      return "—";
    }
  }
}

export function exportDatabaseToCsv(
  doc: ModusDatabaseDoc,
  rows: DbRow[],
  props: DbProperty[],
): string {
  const safeCell = (raw: string) => (/^[=+\-@]/.test(raw) ? `'${raw}` : raw);
  const fields = props.map((p) => safeCell(p.name));
  const data = rows.map((row) => props.map((p) => safeCell(getPropDisplayText(doc, row, p))));
  return Papa.unparse({ fields, data }, { newline: "\r\n" });
}

export function sanitizeExternalCellUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const normalized = /^https?:|^mailto:/i.test(trimmed) ? trimmed : `https://${trimmed}`;
  return sanitizeVaultUrl(normalized);
}

/**
 * Resolves the primary Notion accent color for a row (from Status first, then Select, then Multi-select)
 * so Timeline bars, Calendar chips, and Gallery cards match Notion's cohesive color coding.
 */
export function getRowAccentColor(
  doc: ModusDatabaseDoc,
  row: DbRow,
  preferredPropId?: string,
): DbOptionColor {
  const ordered = [
    ...(preferredPropId ? doc.props.filter((p) => p.id === preferredPropId) : []),
    ...doc.props.filter((p) => p.type === "status"),
    ...doc.props.filter((p) => p.type === "select"),
    ...doc.props.filter((p) => p.type === "multi_select"),
  ];
  for (const prop of ordered) {
    const val = row.props[prop.id];
    if (typeof val === "string" && val) {
      const opt = getPropOption(prop, val);
      if (opt && opt.color !== "default") return opt.color;
    }
    if (Array.isArray(val) && val.length > 0) {
      const opt = getPropOption(prop, val[0]);
      if (opt && opt.color !== "default") return opt.color;
    }
  }
  return "purple";
}

export function applyAutomationsToRow(
  doc: ModusDatabaseDoc,
  row: DbRow,
  trigger: { type: "add" } | { type: "edit"; propId: string; newVal: DbPropValue },
): DbRow {
  const autos = doc.automations ?? [];
  if (autos.length === 0) return row;

  let nextProps = { ...row.props };
  let changed = false;

  for (const auto of autos) {
    if (!auto.enabled) continue;
    if (trigger.type === "add" && auto.trigger.type !== "add") continue;
    if (trigger.type === "edit") {
      if (auto.trigger.type !== "edit" || auto.trigger.prop !== trigger.propId) continue;
      if (auto.trigger.to !== undefined && String(trigger.newVal ?? "") !== auto.trigger.to) {
        continue;
      }
    }
    for (const act of auto.actions) {
      const targetProp = doc.props.find((p) => p.id === act.prop);
      if (!targetProp || DB_READONLY_PROPS.has(targetProp.type) || targetProp.type === "title") {
        continue;
      }
      if (act.clear) {
        delete nextProps[act.prop];
        changed = true;
      } else if (act.now && targetProp.type === "date") {
        nextProps[act.prop] = formatYmd(new Date());
        changed = true;
      } else if (act.value !== undefined) {
        nextProps = { ...nextProps, [act.prop]: act.value };
        changed = true;
      }
    }
  }

  return changed ? { ...row, props: nextProps } : row;
}

export function parseCsvLines(csvText: string): string[][] {
  const result = Papa.parse<string[]>(csvText, {
    skipEmptyLines: "greedy",
  });
  return result.data.filter((row) => row.some((c) => c.trim() !== ""));
}

export function importCsvIntoDatabase(doc: ModusDatabaseDoc, csvText: string): ModusDatabaseDoc {
  const parsed = parseCsvLines(csvText);
  if (parsed.length < 2) return doc;

  const headers = parsed[0].map((h) => h.trim() || "Column");
  const nextProps = doc.props.map((p) => ({
    ...p,
    ...(p.options ? { options: p.options.map((o) => ({ ...o })) } : {}),
  }));

  const colPropMap: DbProperty[] = headers.map((header, idx) => {
    const existing = nextProps.find((p) => p.name.toLowerCase() === header.toLowerCase());
    if (existing) return existing;
    if (idx === 0) return nextProps[0];
    const sampleVals = parsed
      .slice(1, 25)
      .map((r) => (r[idx] ?? "").trim())
      .filter(Boolean);
    const isBool =
      sampleVals.length > 0 && sampleVals.every((v) => /^(true|false|yes|no|✓)$/i.test(v));
    const isNum = sampleVals.length > 0 && sampleVals.every((v) => /^-?\d+(?:[.,]\d+)?$/.test(v));
    const isDate = sampleVals.length > 0 && sampleVals.every((v) => /^\d{4}-\d{2}-\d{2}/.test(v));
    const newProp: DbProperty = {
      id: makeDbUid("p"),
      name: header,
      type: isBool ? "checkbox" : isNum ? "number" : isDate ? "date" : "text",
      ...(isNum ? { format: "number" } : {}),
    };
    nextProps.push(newProp);
    return newProp;
  });

  const now = new Date().toISOString();
  const importedRows: DbRow[] = parsed.slice(1).map((cells) => {
    const rowProps: Record<string, DbPropValue> = {};
    let title = "";
    colPropMap.forEach((prop, idx) => {
      const raw = (cells[idx] ?? "").trim();
      if (!raw) return;
      if (prop.type === "title") {
        title = raw;
      } else if (prop.type === "checkbox") {
        rowProps[prop.id] = /^(true|yes|1|✓)$/i.test(raw);
      } else if (prop.type === "number") {
        const n = parseFloat(raw.replace(/,/g, ""));
        if (Number.isFinite(n)) rowProps[prop.id] = n;
      } else if (prop.type === "select" || prop.type === "status") {
        const opts = prop.options ?? (prop.options = []);
        let opt = opts.find((o) => o.name.toLowerCase() === raw.toLowerCase());
        if (!opt) {
          opt = {
            id: makeDbUid("opt"),
            name: raw,
            color: DB_OPTION_COLORS[(opts.length + 1) % DB_OPTION_COLORS.length],
            ...(prop.type === "status" ? { group: "todo" as const } : {}),
          };
          opts.push(opt);
        }
        rowProps[prop.id] = opt.id;
      } else if (prop.type === "multi_select") {
        const opts = prop.options ?? (prop.options = []);
        rowProps[prop.id] = raw
          .split(/\s*,\s*/)
          .filter(Boolean)
          .map((tag) => {
            let opt = opts.find((o) => o.name.toLowerCase() === tag.toLowerCase());
            if (!opt) {
              opt = {
                id: makeDbUid("opt"),
                name: tag,
                color: DB_OPTION_COLORS[(opts.length + 1) % DB_OPTION_COLORS.length],
              };
              opts.push(opt);
            }
            return opt.id;
          });
      } else if (!DB_READONLY_PROPS.has(prop.type)) {
        rowProps[prop.id] = raw;
      }
    });

    return {
      id: makeDbUid("row"),
      title,
      props: rowProps,
      body: "",
      createdAt: now,
      updatedAt: now,
    };
  });

  return normalizeDatabaseDoc(
    {
      ...doc,
      props: nextProps,
      views: doc.views.map((v) => ({
        ...v,
        order: Array.from(new Set([...v.order, ...nextProps.map((p) => p.id)])),
      })),
      rows: [...doc.rows, ...importedRows],
    },
    doc.title,
  );
}
