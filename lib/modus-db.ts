import Papa from "papaparse";
import {
  evaluateFormula,
  fxDateFromValue,
  fxRenameProp,
  fxValueToStorage,
  parseLooseDateRangeString,
  splitDateRangeValue,
  type FxDate,
  type FxValue,
} from "@/lib/modus-db-formula";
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
  | "phone"
  | "person"
  | "created_time"
  | "last_edited_time"
  | "created_by"
  | "last_edited_by"
  | "formula"
  | "relation"
  | "rollup"
  | "files"
  | "button"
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
export type DbNumberFormat = "number" | "comma" | "percent" | "usd" | "inr" | "won";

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

export type DbRollupCalc =
  | "show"
  | "show_unique"
  | "count"
  | "count_values"
  | "unique"
  | "empty"
  | "not_empty"
  | "percent_empty"
  | "percent_not_empty"
  | "sum"
  | "avg"
  | "median"
  | "min"
  | "max"
  | "range"
  | "checked"
  | "unchecked"
  | "percent_checked"
  | "percent_unchecked"
  | "percent_done"
  | "earliest"
  | "latest"
  | "date_range";

export interface DbPerson {
  id: string;
  name: string;
  email?: string;
  color?: DbOptionColor;
}

export interface DbFileItem {
  name: string;
  src: string;
  type?: string;
  size?: number;
}

export interface DbButtonSetAction {
  prop: string;
  value: string;
}

export interface DbButtonAction {
  kind: "set" | "open" | "url";
  sets?: DbButtonSetAction[];
  url?: string;
}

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
  defaultBackfilled?: string;
  format?: DbNumberFormat;
  expr?: string;
  prefix?: string;
  next?: number;
  /** Relation: `"__self__"` or `.db.md` vault path. Omit/empty supports legacy note-path links. */
  targetDbPath?: string;
  pairPropId?: string;
  /** Rollup configuration */
  relPropId?: string;
  targetPropId?: string;
  rollupCalc?: DbRollupCalc;
  /** Button configuration */
  buttonLabel?: string;
  buttonAction?: DbButtonAction;
}

export interface DbFilterRule {
  id: string;
  prop: string;
  op: string;
  value: string;
}

export interface DbFilterGroupNode {
  id: string;
  group: "and" | "or";
  items: DbFilterNode[];
}

export type DbFilterNode = DbFilterRule | DbFilterGroupNode;

export interface DbSortRule {
  prop: string;
  desc?: boolean;
}

export interface DbGroupConfig {
  by?: "relative" | "day" | "week" | "month" | "year" | "alpha" | "exact" | "group";
  step?: number;
  sort?: "" | "asc" | "desc";
  hideEmpty?: boolean;
  collapsed?: string[];
  hidden?: string[];
}

export interface DbColCalcConfig {
  prop: string;
  fn: DbCalcFn;
}

export interface DbTimelineConfig {
  unit: "day" | "week" | "month" | "quarter" | "year";
  showTable?: boolean;
  endProp?: string;
  cols?: string[];
  showDeps?: boolean;
}

export interface DbChartConfig {
  kind: "bar" | "hbar" | "line" | "donut";
  xProp?: string;
  yProp?: string;
  agg: "count" | "sum" | "avg" | "min" | "max";
  groupProp?: string;
  xUnit?: "day" | "week" | "month" | "year";
  byGroup?: boolean;
  sort?: "default" | "val_desc" | "val_asc" | "label_asc" | "label_desc";
  omitEmpty?: boolean;
  palette?: "auto" | "mono" | "vivid" | "warm" | "cool";
  height?: "compact" | "medium" | "tall";
  showLegend?: boolean;
  showValues?: boolean;
  showGrid?: boolean;
}

export type DbFormFieldConditionOp =
  | "equals"
  | "not_equals"
  | "contains"
  | "is_checked"
  | "not_empty";

export interface DbFormFieldCondition {
  prop: string;
  op: DbFormFieldConditionOp;
  value?: string;
}

export type DbFormAccent = "default" | "purple" | "blue" | "green" | "orange" | "pink";

export interface DbFormField {
  prop: string;
  label?: string;
  description?: string;
  placeholder?: string;
  required?: boolean;
  hidden?: boolean;
  multiline?: boolean;
  width?: "full" | "half";
  min?: number;
  max?: number;
  step?: number;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  patternMessage?: string;
  defaultValue?: string;
  showIf?: DbFormFieldCondition;
}

export interface DbFormConfig {
  title?: string;
  description?: string;
  fields?: DbFormField[];
  submitLabel?: string;
  successTitle?: string;
  successMessage?: string;
  allowAnother?: boolean;
  redirectUrl?: string;
  showProgress?: boolean;
  acceptingResponses?: boolean;
  closedMessage?: string;
  responseLimit?: number;
  accent?: DbFormAccent;
  includeNotes?: boolean;
  notesLabel?: string;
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

export interface DbSubitemsConfig {
  parentProp: string;
  childrenProp: string;
}

export interface DbDepsConfig {
  blockedByProp: string;
  blockingProp: string;
  shift: "overlap" | "gap" | "none";
  weekends?: boolean;
  dateProp?: string;
}

export interface DbView {
  id: string;
  name: string;
  type: DbViewType;
  filters: DbFilterRule[];
  filterTree?: DbFilterNode[];
  filterOp: "and" | "or";
  sorts: DbSortRule[];
  hidden: string[];
  order: string[];
  widths: Record<string, number>;
  wrapCols?: string[];
  freezeCol?: string;
  group?: string;
  groupCfg?: DbGroupConfig;
  groupByStatusGroup?: boolean;
  subGroup?: string;
  subGroupCfg?: DbGroupConfig;
  colCalc?: DbColCalcConfig;
  dateProp?: string;
  calMode?: "month" | "week" | "day" | "list";
  cardSize?: "small" | "medium" | "large";
  coverProp?: "body" | "none" | string;
  openMode?: "side" | "center" | "full";
  subMode?: "nested" | "parents" | "flat";
  subOpen?: string[];
  locked?: boolean;
  calc?: Record<string, DbCalcFn>;
  timeline?: DbTimelineConfig;
  chart?: DbChartConfig;
  form?: DbFormConfig;
  feed?: DbFeedConfig;
}

export type DbPropValue = string | number | boolean | string[] | DbFileItem[] | null | undefined;

export interface DbRow {
  id: string;
  title: string;
  icon?: string;
  cover?: string;
  coverPos?: number;
  props: Record<string, DbPropValue>;
  body: string;
  linkedNotePath?: string;
  isTemplate?: boolean;
  createdBy?: string;
  lastEditedBy?: string;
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
  people?: DbPerson[];
  defaultPersonId?: string;
  automations?: DbAutomation[];
  subitems?: DbSubitemsConfig;
  deps?: DbDepsConfig;
  defaultTemplateId?: string;
  locked?: boolean;
  linkedSourcePath?: string;
}

export type DbExternalDbMap = Record<string, ModusDatabaseDoc>;

export const SELF_DB_TARGET = "__self__";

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
  phone: "Phone",
  person: "Person",
  created_time: "Created",
  last_edited_time: "Last edited",
  created_by: "Created by",
  last_edited_by: "Last edited by",
  formula: "Formula",
  relation: "Relation",
  rollup: "Rollup",
  files: "Files & media",
  button: "Button",
  unique_id: "ID",
};

export const DB_EDITABLE_PROP_TYPES: readonly Exclude<DbPropType, "title">[] = [
  "text",
  "number",
  "select",
  "multi_select",
  "status",
  "date",
  "checkbox",
  "url",
  "email",
  "phone",
  "person",
  "files",
  "relation",
  "rollup",
  "formula",
  "button",
  "unique_id",
  "created_time",
  "last_edited_time",
  "created_by",
  "last_edited_by",
] as const;

export const DB_NUMBER_FORMAT_LABELS: Record<DbNumberFormat, string> = {
  number: "Plain number",
  comma: "With commas (1,234)",
  percent: "Percent (42%)",
  usd: "US Dollar ($)",
  inr: "Indian Rupee (₹)",
  won: "Korean Won (₩)",
};

export const DB_ROLLUP_CALC_LABELS: Record<DbRollupCalc, string> = {
  show: "Show original",
  show_unique: "Show unique values",
  count: "Count all",
  count_values: "Count values",
  unique: "Count unique",
  empty: "Count empty",
  not_empty: "Count not empty",
  percent_empty: "Percent empty",
  percent_not_empty: "Percent not empty",
  sum: "Sum",
  avg: "Average",
  median: "Median",
  min: "Min",
  max: "Max",
  range: "Range",
  checked: "Checked",
  unchecked: "Unchecked",
  percent_checked: "Percent checked",
  percent_unchecked: "Percent unchecked",
  percent_done: "Percent done",
  earliest: "Earliest date",
  latest: "Latest date",
  date_range: "Date range (days)",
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
  "created_by",
  "last_edited_by",
  "formula",
  "rollup",
  "button",
  "unique_id",
]);

export const DB_PERSON_PROPS = new Set<DbPropType>(["person", "created_by", "last_edited_by"]);

export const DB_RELATIVE_DATES: Record<string, { label: string; amount: number; unit: "d" | "m" }> =
  {
    today: { label: "Today", amount: 0, unit: "d" },
    yesterday: { label: "Yesterday", amount: -1, unit: "d" },
    tomorrow: { label: "Tomorrow", amount: 1, unit: "d" },
    one_week_ago: { label: "1 week ago", amount: -7, unit: "d" },
    one_week_from_now: { label: "1 week from now", amount: 7, unit: "d" },
    one_month_ago: { label: "1 month ago", amount: -1, unit: "m" },
    one_month_from_now: { label: "1 month from now", amount: 1, unit: "m" },
    one_year_ago: { label: "1 year ago", amount: -12, unit: "m" },
    one_year_from_now: { label: "1 year from now", amount: 12, unit: "m" },
  };

export const DB_FILTER_MAX_DEPTH = 3;

const DB_CODE_BLOCK_RE = /```modus-db\s*\r?\n([\s\S]*?)\r?\n```/i;
const VALID_COLORS = new Set<DbOptionColor>(DB_OPTION_COLORS);
const VALID_STATUS_GROUPS = new Set<DbStatusGroup>(["todo", "doing", "done"]);
const VALID_NUM_FORMATS = new Set<DbNumberFormat>([
  "number",
  "comma",
  "percent",
  "usd",
  "inr",
  "won",
]);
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

export function isFilterGroupNode(node: DbFilterNode): node is DbFilterGroupNode {
  return "items" in node && Array.isArray(node.items);
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function formatYmd(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function normalizeFilesValue(raw: unknown): DbFileItem[] {
  if (!Array.isArray(raw)) return [];
  const out: DbFileItem[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const obj = item as Record<string, unknown>;
    const src = typeof obj.src === "string" ? obj.src.trim() : "";
    if (!src) continue;
    const name =
      typeof obj.name === "string" && obj.name.trim()
        ? obj.name.trim()
        : src.split("/").pop() || "File";
    out.push({
      name,
      src,
      ...(typeof obj.type === "string" && obj.type ? { type: obj.type } : {}),
      ...(typeof obj.size === "number" && Number.isFinite(obj.size) ? { size: obj.size } : {}),
    });
  }
  return out;
}

export function getFileItems(val: DbPropValue): DbFileItem[] {
  return normalizeFilesValue(val);
}

export function parseDateRangeValue(raw: unknown): { start: string; end: string } | null {
  return splitDateRangeValue(raw);
}

export function formatDateRangeDisplay(raw: unknown): string {
  const range = parseDateRangeValue(raw);
  if (!range) return "";
  const fmtSingle = (iso: string, omitYear = false) => {
    const datePart = iso.slice(0, 10);
    const timePart = iso.length > 10 ? iso.slice(11) : "";
    const [y, m, d] = datePart.split("-").map(Number);
    const dt = new Date(y, (m || 1) - 1, d || 1);
    const label = dt.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      ...(omitYear ? {} : { year: "numeric" }),
    });
    return timePart ? `${label} ${timePart}` : label;
  };
  if (!range.end) return fmtSingle(range.start);
  const sameDay = range.start.slice(0, 10) === range.end.slice(0, 10);
  if (sameDay && range.end.length > 10) {
    return `${fmtSingle(range.start)} → ${range.end.slice(11)}`;
  }
  const sameYear = range.start.slice(0, 4) === range.end.slice(0, 4);
  return `${fmtSingle(range.start)} → ${fmtSingle(range.end, sameYear)}`;
}

export function addDaysToYmd(ymd: string, delta: number): string {
  const m = ymd.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return ymd;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + delta);
  return formatYmd(d) + (ymd.length > 10 ? ymd.slice(10) : "");
}

export function resolveRelativeDateYmd(key: string): string {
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

function normalizeButtonAction(raw: unknown): DbButtonAction {
  const obj =
    raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const kind = obj.kind === "open" || obj.kind === "url" ? obj.kind : "set";
  const sets = Array.isArray(obj.sets)
    ? obj.sets
        .filter(
          (s): s is Record<string, unknown> =>
            Boolean(s) && typeof s === "object" && !Array.isArray(s),
        )
        .filter((s) => typeof s.prop === "string" && s.prop.trim() !== "")
        .map((s) => ({
          prop: s.prop as string,
          value:
            typeof s.value === "number"
              ? String(s.value)
              : typeof s.value === "string"
                ? s.value
                : "",
        }))
    : [];
  return {
    kind,
    ...(sets.length > 0 ? { sets } : {}),
    ...(typeof obj.url === "string" && obj.url ? { url: obj.url } : {}),
  };
}

function normalizeFilterNodes(rawList: unknown, propIds: Set<string>, depth = 1): DbFilterNode[] {
  if (!Array.isArray(rawList)) return [];
  const out: DbFilterNode[] = [];
  rawList.forEach((item, idx) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return;
    const obj = item as Record<string, unknown>;
    if (Array.isArray(obj.items)) {
      if (depth < DB_FILTER_MAX_DEPTH) {
        out.push({
          id: typeof obj.id === "string" && obj.id ? obj.id : `fg_${depth}_${idx}`,
          group: obj.group === "or" ? "or" : "and",
          items: normalizeFilterNodes(obj.items, propIds, depth + 1),
        });
      }
      return;
    }
    if (typeof obj.prop === "string" && propIds.has(obj.prop)) {
      out.push({
        id: typeof obj.id === "string" && obj.id ? obj.id : `f_${depth}_${idx}`,
        prop: obj.prop,
        op: typeof obj.op === "string" ? obj.op : "contains",
        value:
          typeof obj.value === "string" || typeof obj.value === "number" ? String(obj.value) : "",
      });
    }
  });
  return out;
}

function flattenFilterRules(nodes: DbFilterNode[]): DbFilterRule[] {
  const flat: DbFilterRule[] = [];
  for (const node of nodes) {
    if (isFilterGroupNode(node)) {
      flat.push(...flattenFilterRules(node.items));
    } else {
      flat.push(node);
    }
  }
  return flat;
}

function normalizeGroupConfig(raw: unknown): DbGroupConfig | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  const out: DbGroupConfig = {};
  if (
    obj.by === "relative" ||
    obj.by === "day" ||
    obj.by === "week" ||
    obj.by === "month" ||
    obj.by === "year" ||
    obj.by === "alpha" ||
    obj.by === "exact" ||
    obj.by === "group"
  ) {
    out.by = obj.by;
  }
  if (typeof obj.step === "number" && Number.isFinite(obj.step) && obj.step > 0) {
    out.step = obj.step;
  }
  if (obj.sort === "asc" || obj.sort === "desc") out.sort = obj.sort;
  if (obj.hideEmpty) out.hideEmpty = true;
  if (Array.isArray(obj.collapsed)) {
    out.collapsed = Array.from(
      new Set(obj.collapsed.filter((x): x is string => typeof x === "string")),
    );
  }
  if (Array.isArray(obj.hidden)) {
    out.hidden = Array.from(new Set(obj.hidden.filter((x): x is string => typeof x === "string")));
  }
  return Object.keys(out).length > 0 ? out : undefined;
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
        if (p.defaultBackfilled === p.defaultOption) {
          prop.defaultBackfilled = p.defaultBackfilled;
        }
      }
    }

    if (type === "number" || type === "formula" || type === "rollup") {
      prop.format =
        typeof p.format === "string" && VALID_NUM_FORMATS.has(p.format as DbNumberFormat)
          ? (p.format as DbNumberFormat)
          : "number";
    }
    if (type === "formula") {
      prop.expr = typeof p.expr === "string" ? p.expr : "";
    }
    if (type === "unique_id") {
      prop.prefix =
        typeof p.prefix === "string" ? p.prefix.replace(/[^\p{L}\p{N}_-]/gu, "").slice(0, 12) : "";
      prop.next = typeof p.next === "number" && Number.isInteger(p.next) && p.next > 0 ? p.next : 1;
    }
    if (type === "relation") {
      if (typeof p.targetDbPath === "string" && p.targetDbPath.trim()) {
        prop.targetDbPath = p.targetDbPath.trim();
      }
      if (typeof p.pairPropId === "string" && p.pairPropId.trim()) {
        prop.pairPropId = p.pairPropId.trim();
      }
    }
    if (type === "rollup") {
      prop.relPropId = typeof p.relPropId === "string" ? p.relPropId : "";
      prop.targetPropId =
        typeof p.targetPropId === "string" && p.targetPropId ? p.targetPropId : "title";
      prop.rollupCalc =
        typeof p.rollupCalc === "string" && p.rollupCalc in DB_ROLLUP_CALC_LABELS
          ? (p.rollupCalc as DbRollupCalc)
          : "show";
    }
    if (type === "button") {
      prop.buttonLabel = typeof p.buttonLabel === "string" ? p.buttonLabel : "";
      prop.buttonAction = normalizeButtonAction(p.buttonAction);
    }

    props.push(prop);
  }

  if (!hasTitle) {
    props.unshift({ id: "title", name: "Name", type: "title" });
  } else {
    props.sort((a, b) => (a.type === "title" ? -1 : b.type === "title" ? 1 : 0));
  }

  const propIds = new Set(props.map((p) => p.id));

  const peopleRaw = Array.isArray(obj.people) ? obj.people : [];
  const seenPersonIds = new Set<string>();
  const people: DbPerson[] = [];
  for (let i = 0; i < peopleRaw.length; i++) {
    const item = peopleRaw[i];
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const per = item as Record<string, unknown>;
    let pid = typeof per.id === "string" && per.id.trim() ? per.id.trim() : `u_${i}`;
    while (seenPersonIds.has(pid)) pid += "_";
    seenPersonIds.add(pid);
    const color =
      typeof per.color === "string" && VALID_COLORS.has(per.color as DbOptionColor)
        ? (per.color as DbOptionColor)
        : DB_OPTION_COLORS[(people.length + 2) % DB_OPTION_COLORS.length];
    people.push({
      id: pid,
      name:
        typeof per.name === "string" && per.name.trim()
          ? per.name.trim()
          : `Person ${people.length + 1}`,
      ...(typeof per.email === "string" && per.email.trim() ? { email: per.email.trim() } : {}),
      color,
    });
  }
  const defaultPersonId =
    typeof obj.defaultPersonId === "string" && seenPersonIds.has(obj.defaultPersonId)
      ? obj.defaultPersonId
      : people[0]?.id;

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
          widths[k] = Math.max(60, Math.min(800, Math.round(w)));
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

    const treeSource = Array.isArray(v.filterTree) ? v.filterTree : v.filters;
    const filterTree = normalizeFilterNodes(treeSource, propIds, 1);
    const flatFilters = flattenFilterRules(filterTree);

    const groupCfg = normalizeGroupConfig(v.groupCfg);
    const legacyGroupByStatus = Boolean(v.groupByStatusGroup) || groupCfg?.by === "group";
    const resolvedGroupCfg =
      legacyGroupByStatus && !groupCfg?.by ? { ...groupCfg, by: "group" as const } : groupCfg;

    const tlRaw =
      v.timeline && typeof v.timeline === "object" && !Array.isArray(v.timeline)
        ? (v.timeline as Record<string, unknown>)
        : null;

    const chRaw =
      v.chart && typeof v.chart === "object" && !Array.isArray(v.chart)
        ? (v.chart as Record<string, unknown>)
        : null;

    const formRaw =
      v.form && typeof v.form === "object" && !Array.isArray(v.form)
        ? (v.form as Record<string, unknown>)
        : null;

    const colCalcRaw =
      v.colCalc && typeof v.colCalc === "object" && !Array.isArray(v.colCalc)
        ? (v.colCalc as Record<string, unknown>)
        : null;

    const view: DbView = {
      id,
      name: typeof v.name === "string" && v.name.trim() ? v.name.trim() : DB_VIEW_LABELS[type],
      type,
      filterOp: v.filterOp === "or" ? "or" : "and",
      filters: flatFilters,
      ...(filterTree.some(isFilterGroupNode) ? { filterTree } : {}),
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
      ...(resolvedGroupCfg ? { groupCfg: resolvedGroupCfg } : {}),
      groupByStatusGroup: legacyGroupByStatus,
      ...(typeof v.subGroup === "string" && propIds.has(v.subGroup) && v.subGroup !== v.group
        ? { subGroup: v.subGroup }
        : {}),
      ...(typeof v.subGroup === "string" &&
      propIds.has(v.subGroup) &&
      normalizeGroupConfig(v.subGroupCfg)
        ? { subGroupCfg: normalizeGroupConfig(v.subGroupCfg) }
        : {}),
      ...(colCalcRaw &&
      typeof colCalcRaw.prop === "string" &&
      propIds.has(colCalcRaw.prop) &&
      typeof colCalcRaw.fn === "string"
        ? { colCalc: { prop: colCalcRaw.prop, fn: colCalcRaw.fn as DbCalcFn } }
        : {}),
      dateProp: typeof v.dateProp === "string" && propIds.has(v.dateProp) ? v.dateProp : undefined,
      ...(v.calMode === "month" ||
      v.calMode === "week" ||
      v.calMode === "day" ||
      v.calMode === "list"
        ? { calMode: v.calMode }
        : {}),
      cardSize:
        v.cardSize === "small" || v.cardSize === "large" || v.cardSize === "medium"
          ? v.cardSize
          : "medium",
      ...(v.coverProp === "none" ||
      v.coverProp === "body" ||
      (typeof v.coverProp === "string" && propIds.has(v.coverProp))
        ? { coverProp: v.coverProp }
        : {}),
      openMode: v.openMode === "center" || v.openMode === "full" ? v.openMode : "side",
      ...(v.subMode === "parents" || v.subMode === "flat" ? { subMode: v.subMode } : {}),
      ...(Array.isArray(v.subOpen)
        ? {
            subOpen: Array.from(
              new Set(v.subOpen.filter((x): x is string => typeof x === "string" && x !== "")),
            ),
          }
        : {}),
      ...(v.locked ? { locked: true } : {}),
      calc,
      ...(tlRaw
        ? {
            timeline: {
              unit: ["day", "week", "month", "quarter", "year"].includes(String(tlRaw.unit))
                ? (tlRaw.unit as DbTimelineConfig["unit"])
                : "month",
              showTable: tlRaw.showTable !== false,
              ...(typeof tlRaw.endProp === "string" && propIds.has(tlRaw.endProp)
                ? { endProp: tlRaw.endProp }
                : {}),
              ...(Array.isArray(tlRaw.cols)
                ? {
                    cols: tlRaw.cols.filter(
                      (c): c is string => typeof c === "string" && propIds.has(c) && c !== "title",
                    ),
                  }
                : {}),
              ...(tlRaw.showDeps === false ? { showDeps: false } : {}),
            },
          }
        : {}),
      ...(chRaw
        ? {
            chart: {
              kind: ["bar", "hbar", "line", "donut"].includes(String(chRaw.kind))
                ? (chRaw.kind as DbChartConfig["kind"])
                : "bar",
              xProp:
                typeof chRaw.xProp === "string" && propIds.has(chRaw.xProp)
                  ? chRaw.xProp
                  : undefined,
              yProp: typeof chRaw.yProp === "string" ? chRaw.yProp : "count",
              agg: ["count", "sum", "avg", "min", "max"].includes(String(chRaw.agg))
                ? (chRaw.agg as DbChartConfig["agg"])
                : "count",
              ...(typeof chRaw.groupProp === "string" && propIds.has(chRaw.groupProp)
                ? { groupProp: chRaw.groupProp }
                : {}),
              ...(chRaw.xUnit === "day" ||
              chRaw.xUnit === "week" ||
              chRaw.xUnit === "month" ||
              chRaw.xUnit === "year"
                ? { xUnit: chRaw.xUnit }
                : {}),
              ...(chRaw.byGroup ? { byGroup: true } : {}),
              ...(chRaw.sort === "val_desc" ||
              chRaw.sort === "val_asc" ||
              chRaw.sort === "label_asc" ||
              chRaw.sort === "label_desc"
                ? { sort: chRaw.sort }
                : {}),
              ...(chRaw.omitEmpty ? { omitEmpty: true } : {}),
              ...(chRaw.palette === "mono" ||
              chRaw.palette === "vivid" ||
              chRaw.palette === "warm" ||
              chRaw.palette === "cool"
                ? { palette: chRaw.palette }
                : {}),
              ...(chRaw.height === "compact" || chRaw.height === "tall"
                ? { height: chRaw.height }
                : {}),
              ...(typeof chRaw.showLegend === "boolean" ? { showLegend: chRaw.showLegend } : {}),
              ...(typeof chRaw.showValues === "boolean" ? { showValues: chRaw.showValues } : {}),
              ...(typeof chRaw.showGrid === "boolean" ? { showGrid: chRaw.showGrid } : {}),
            },
          }
        : {}),
      ...(formRaw
        ? {
            form: {
              ...(typeof formRaw.title === "string" ? { title: formRaw.title } : {}),
              ...(typeof formRaw.description === "string"
                ? { description: formRaw.description }
                : {}),
              ...(typeof formRaw.submitLabel === "string"
                ? { submitLabel: formRaw.submitLabel }
                : {}),
              ...(typeof formRaw.successTitle === "string"
                ? { successTitle: formRaw.successTitle }
                : {}),
              ...(typeof formRaw.successMessage === "string"
                ? { successMessage: formRaw.successMessage }
                : {}),
              ...(typeof formRaw.allowAnother === "boolean"
                ? { allowAnother: formRaw.allowAnother }
                : {}),
              ...(typeof formRaw.redirectUrl === "string"
                ? { redirectUrl: formRaw.redirectUrl }
                : {}),
              ...(typeof formRaw.showProgress === "boolean"
                ? { showProgress: formRaw.showProgress }
                : {}),
              ...(typeof formRaw.acceptingResponses === "boolean"
                ? { acceptingResponses: formRaw.acceptingResponses }
                : {}),
              ...(typeof formRaw.closedMessage === "string"
                ? { closedMessage: formRaw.closedMessage }
                : {}),
              ...(typeof formRaw.responseLimit === "number" &&
              Number.isFinite(formRaw.responseLimit) &&
              formRaw.responseLimit > 0
                ? { responseLimit: Math.floor(formRaw.responseLimit) }
                : {}),
              ...(formRaw.accent === "default" ||
              formRaw.accent === "purple" ||
              formRaw.accent === "blue" ||
              formRaw.accent === "green" ||
              formRaw.accent === "orange" ||
              formRaw.accent === "pink"
                ? { accent: formRaw.accent }
                : {}),
              ...(typeof formRaw.includeNotes === "boolean"
                ? { includeNotes: formRaw.includeNotes }
                : {}),
              ...(typeof formRaw.notesLabel === "string" ? { notesLabel: formRaw.notesLabel } : {}),
              ...(Array.isArray(formRaw.fields)
                ? {
                    fields: formRaw.fields
                      .filter(
                        (f): f is Record<string, unknown> =>
                          Boolean(f) && typeof f === "object" && !Array.isArray(f),
                      )
                      .filter((f) => typeof f.prop === "string" && propIds.has(f.prop))
                      .map((f): DbFormField => {
                        const showIfRaw =
                          f.showIf && typeof f.showIf === "object" && !Array.isArray(f.showIf)
                            ? (f.showIf as Record<string, unknown>)
                            : null;
                        const validOps = new Set<DbFormFieldConditionOp>([
                          "equals",
                          "not_equals",
                          "contains",
                          "is_checked",
                          "not_empty",
                        ]);
                        const showIf =
                          showIfRaw &&
                          typeof showIfRaw.prop === "string" &&
                          propIds.has(showIfRaw.prop) &&
                          typeof showIfRaw.op === "string" &&
                          validOps.has(showIfRaw.op as DbFormFieldConditionOp)
                            ? {
                                prop: showIfRaw.prop,
                                op: showIfRaw.op as DbFormFieldConditionOp,
                                ...(typeof showIfRaw.value === "string"
                                  ? { value: showIfRaw.value }
                                  : {}),
                              }
                            : undefined;
                        return {
                          prop: f.prop as string,
                          ...(typeof f.label === "string" ? { label: f.label } : {}),
                          ...(typeof f.description === "string"
                            ? { description: f.description }
                            : {}),
                          ...(typeof f.placeholder === "string"
                            ? { placeholder: f.placeholder }
                            : {}),
                          ...(f.required ? { required: true } : {}),
                          ...(f.hidden ? { hidden: true } : {}),
                          ...(f.multiline ? { multiline: true } : {}),
                          ...(f.width === "half" || f.width === "full" ? { width: f.width } : {}),
                          ...(typeof f.min === "number" && Number.isFinite(f.min)
                            ? { min: f.min }
                            : {}),
                          ...(typeof f.max === "number" && Number.isFinite(f.max)
                            ? { max: f.max }
                            : {}),
                          ...(typeof f.step === "number" && Number.isFinite(f.step) && f.step > 0
                            ? { step: f.step }
                            : {}),
                          ...(typeof f.minLength === "number" &&
                          Number.isFinite(f.minLength) &&
                          f.minLength >= 0
                            ? { minLength: Math.floor(f.minLength) }
                            : {}),
                          ...(typeof f.maxLength === "number" &&
                          Number.isFinite(f.maxLength) &&
                          f.maxLength > 0
                            ? { maxLength: Math.floor(f.maxLength) }
                            : {}),
                          ...(typeof f.pattern === "string" ? { pattern: f.pattern } : {}),
                          ...(typeof f.patternMessage === "string"
                            ? { patternMessage: f.patternMessage }
                            : {}),
                          ...(typeof f.defaultValue === "string"
                            ? { defaultValue: f.defaultValue }
                            : {}),
                          ...(showIf ? { showIf } : {}),
                        };
                      }),
                  }
                : {}),
            },
          }
        : {}),
      ...(v.feed && typeof v.feed === "object" && !Array.isArray(v.feed)
        ? { feed: { showBody: (v.feed as Record<string, unknown>).showBody !== false } }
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

  const propTypeMap = new Map(props.map((p) => [p.id, p]));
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
        const propDef = propTypeMap.get(k);
        if (propDef?.type === "files") {
          const normFiles = normalizeFilesValue(val);
          if (normFiles.length > 0) rowProps[k] = normFiles;
        } else if (propDef?.type === "date" && val != null && typeof val !== "string") {
          const parsed = parseDateRangeValue(val);
          if (parsed) rowProps[k] = parsed.end ? `${parsed.start}/${parsed.end}` : parsed.start;
        } else if (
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
      ...(typeof r.icon === "string" && r.icon ? { icon: r.icon } : {}),
      ...(typeof r.cover === "string" && r.cover ? { cover: r.cover } : {}),
      ...(typeof r.coverPos === "number" && Number.isFinite(r.coverPos)
        ? { coverPos: Math.max(0, Math.min(100, r.coverPos)) }
        : {}),
      props: rowProps,
      body: typeof r.body === "string" ? r.body : "",
      ...(typeof r.linkedNotePath === "string" && r.linkedNotePath
        ? { linkedNotePath: r.linkedNotePath }
        : {}),
      ...(r.isTemplate ? { isTemplate: true } : {}),
      ...(typeof r.createdBy === "string" && r.createdBy ? { createdBy: r.createdBy } : {}),
      ...(typeof r.lastEditedBy === "string" && r.lastEditedBy
        ? { lastEditedBy: r.lastEditedBy }
        : {}),
      createdAt: typeof r.createdAt === "string" && r.createdAt ? r.createdAt : now,
      updatedAt: typeof r.updatedAt === "string" && r.updatedAt ? r.updatedAt : now,
    });
  }

  // Backfill missing/duplicate unique_id values (templates keep no ID), and one-time status defaults
  for (const prop of props) {
    if (
      prop.type === "status" &&
      prop.defaultOption &&
      prop.defaultBackfilled !== prop.defaultOption
    ) {
      for (const row of rows) {
        if (row.isTemplate) continue;
        const cur = row.props[prop.id];
        if (cur == null || cur === "") {
          row.props[prop.id] = prop.defaultOption;
        }
      }
      prop.defaultBackfilled = prop.defaultOption;
    }
    if (prop.type === "unique_id") {
      const used = new Set<number>();
      const todo: DbRow[] = [];
      for (const row of rows) {
        if (row.isTemplate) {
          delete row.props[prop.id];
          continue;
        }
        const cur = row.props[prop.id];
        if (typeof cur === "number" && Number.isInteger(cur) && cur > 0 && !used.has(cur)) {
          used.add(cur);
        } else {
          todo.push(row);
        }
      }
      let nextSeq = Math.max(prop.next ?? 1, used.size ? Math.max(...used) + 1 : 1);
      for (const row of todo) {
        row.props[prop.id] = nextSeq++;
      }
      prop.next = nextSeq;
    }
  }

  // Sub-items & Dependencies integrity normalization
  const isRelProp = (id: unknown) =>
    typeof id === "string" && propTypeMap.get(id)?.type === "relation";
  let subitems: DbSubitemsConfig | undefined;
  if (obj.subitems && typeof obj.subitems === "object" && !Array.isArray(obj.subitems)) {
    const s = obj.subitems as Record<string, unknown>;
    if (isRelProp(s.parentProp) && isRelProp(s.childrenProp) && s.parentProp !== s.childrenProp) {
      subitems = { parentProp: s.parentProp as string, childrenProp: s.childrenProp as string };
    }
  }

  let deps: DbDepsConfig | undefined;
  if (obj.deps && typeof obj.deps === "object" && !Array.isArray(obj.deps)) {
    const d = obj.deps as Record<string, unknown>;
    if (
      isRelProp(d.blockedByProp) &&
      isRelProp(d.blockingProp) &&
      d.blockedByProp !== d.blockingProp
    ) {
      const shift = d.shift === "gap" || d.shift === "none" ? d.shift : "overlap";
      deps = {
        blockedByProp: d.blockedByProp as string,
        blockingProp: d.blockingProp as string,
        shift,
        ...(d.weekends ? { weekends: true } : {}),
        ...(typeof d.dateProp === "string" && propTypeMap.get(d.dateProp)?.type === "date"
          ? { dateProp: d.dateProp }
          : {}),
      };
    }
  }

  const defaultTemplateId =
    typeof obj.defaultTemplateId === "string" &&
    rows.some((r) => r.id === obj.defaultTemplateId && r.isTemplate)
      ? obj.defaultTemplateId
      : undefined;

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
        name: typeof a.name === "string" ? a.name.slice(0, 120) : "Automation",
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
    ...(people.length > 0 ? { people } : {}),
    ...(defaultPersonId ? { defaultPersonId } : {}),
    ...(automations.length > 0 ? { automations } : {}),
    ...(subitems ? { subitems } : {}),
    ...(deps ? { deps } : {}),
    ...(defaultTemplateId ? { defaultTemplateId } : {}),
    ...(obj.locked ? { locked: true } : {}),
    ...(typeof obj.linkedSourcePath === "string" && obj.linkedSourcePath.trim()
      ? { linkedSourcePath: obj.linkedSourcePath.trim() }
      : {}),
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
  return createBlankDatabaseDoc(fallbackTitle);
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

export function createBlankDatabaseDoc(title: string, initialView?: DbViewType): ModusDatabaseDoc {
  const props: DbProperty[] = [{ id: "title", name: "Name", type: "title" }];
  const views: DbView[] = [makeDatabaseView("table", props, "v_table")];
  const doc = normalizeDatabaseDoc(
    {
      title,
      version: 1,
      props,
      views,
      rows: [],
    },
    title,
  );

  if (initialView && !doc.views.some((v) => v.type === initialView)) {
    doc.views.unshift(makeDatabaseView(initialView, doc.props, `v_${initialView}`));
  } else if (initialView) {
    const idx = doc.views.findIndex((v) => v.type === initialView);
    if (idx > 0) {
      const [picked] = doc.views.splice(idx, 1);
      doc.views.unshift(picked);
    }
  }

  return doc;
}

export function createBlankDatabaseMarkdown(title: string): string {
  return serializeDatabaseMarkdown(createBlankDatabaseDoc(title));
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
      defaultBackfilled: "st_todo",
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
      people: [{ id: "me", name: "Me", color: "purple" }],
      defaultPersonId: "me",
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
          timeline: { unit: "day", showTable: true },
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
          chart: { kind: "bar", xProp: statusId, yProp: pointsId, agg: "sum" },
        },
      ],
      rows: [
        {
          id: "row_1",
          title: "Design database architecture",
          props: {
            [statusId]: "st_done",
            [priorityId]: "pr_high",
            [dueId]: `${today}/${plus2}`,
            [tagsId]: ["tg_plan", "tg_design"],
            [pointsId]: 5,
            [doneId]: true,
          },
          body: "## Notes\n\nOutlined core schema, views, and formula engine.",
          createdAt: now,
          updatedAt: now,
        },
        {
          id: "row_2",
          title: "Draft user onboarding guide",
          props: {
            [statusId]: "st_doing",
            [priorityId]: "pr_med",
            [dueId]: `${plus2}/${plus5}`,
            [tagsId]: ["tg_docs"],
            [pointsId]: 3,
            [doneId]: false,
          },
          body: "Include screenshots and keyboard shortcut callouts.",
          createdAt: now,
          updatedAt: now,
        },
        {
          id: "row_3",
          title: "Prepare v1 release checklist",
          props: {
            [statusId]: "st_todo",
            [priorityId]: "pr_high",
            [dueId]: `${plus5}/${plus8}`,
            [tagsId]: ["tg_ship"],
            [pointsId]: 8,
            [doneId]: false,
          },
          body: "Verify offline filesystem persistence and CSV export.",
          createdAt: now,
          updatedAt: now,
        },
      ],
    },
    title,
  );

  if (initialView && !doc.views.some((v) => v.type === initialView)) {
    doc.views.unshift(makeDatabaseView(initialView, doc.props, `v_${initialView}`));
  } else if (initialView) {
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

export function getLiveRows(doc: ModusDatabaseDoc): DbRow[] {
  return doc.rows.filter((r) => !r.isTemplate);
}

export function getTemplateRows(doc: ModusDatabaseDoc): DbRow[] {
  return doc.rows.filter((r) => Boolean(r.isTemplate));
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

export function getPersonName(doc: ModusDatabaseDoc, personId: string): string {
  const person = doc.people?.find((p) => p.id === personId || p.name === personId);
  return person?.name ?? personId;
}

export function getRelationTargetDoc(
  doc: ModusDatabaseDoc,
  prop: DbProperty,
  externalDbs?: DbExternalDbMap,
): ModusDatabaseDoc | null {
  if (prop.type !== "relation") return null;
  if (!prop.targetDbPath || prop.targetDbPath === SELF_DB_TARGET) return doc;
  return externalDbs?.[prop.targetDbPath] ?? null;
}

export function getRelationRows(
  doc: ModusDatabaseDoc,
  row: DbRow,
  prop: DbProperty,
  externalDbs?: DbExternalDbMap,
): DbRow[] {
  const raw = row.props[prop.id];
  if (!Array.isArray(raw) || raw.length === 0) return [];
  const targetDoc = getRelationTargetDoc(doc, prop, externalDbs);
  if (!targetDoc) return [];
  const byId = new Map(targetDoc.rows.filter((r) => !r.isTemplate).map((r) => [r.id, r]));
  const seen = new Set<string>();
  const out: DbRow[] = [];
  for (const id of raw) {
    if (typeof id !== "string" || seen.has(id)) continue;
    const hit = byId.get(id);
    if (hit) {
      seen.add(id);
      out.push(hit);
    }
  }
  return out;
}

export function isRowDone(
  doc: ModusDatabaseDoc,
  row: DbRow,
  prop?: DbProperty | null,
  formulaCache?: Map<string, FxValue>,
  externalDbs?: DbExternalDbMap,
): boolean {
  const target =
    prop ??
    doc.props.find((p) => p.type === "status") ??
    doc.props.find((p) => p.type === "checkbox");
  if (!target) return false;
  if (target.type === "status") {
    const opt = getPropOption(target, row.props[target.id]);
    return opt?.group === "done";
  }
  const eff = effectivePropType(doc, target, formulaCache, externalDbs);
  if (eff === "checkbox") {
    return Boolean(getRowPropValue(doc, row, target, formulaCache, undefined, externalDbs));
  }
  return !isPropValueEmpty(doc, row, target, formulaCache, externalDbs);
}

export function getRollupKind(prop: DbProperty): "text" | "number" | "date" {
  const calc = prop.rollupCalc ?? "show";
  if (calc === "show" || calc === "show_unique") return "text";
  if (calc === "earliest" || calc === "latest") return "date";
  return "number";
}

function getValueItemsForRollup(
  doc: ModusDatabaseDoc,
  row: DbRow,
  prop: DbProperty,
  formulaCache: Map<string, FxValue>,
  stack: Set<string>,
  externalDbs?: DbExternalDbMap,
): string[] {
  if (prop.type === "title") return row.title ? [row.title] : [];
  if (prop.type === "multi_select") {
    const ids = Array.isArray(row.props[prop.id]) ? (row.props[prop.id] as string[]) : [];
    return ids.map((id) => getPropOption(prop, id)?.name ?? "").filter(Boolean);
  }
  if (DB_PERSON_PROPS.has(prop.type)) {
    const raw = getRowPropValue(doc, row, prop, formulaCache, stack, externalDbs);
    return (Array.isArray(raw) ? raw : [])
      .map((id) => getPersonName(doc, String(id)))
      .filter(Boolean);
  }
  if (prop.type === "relation") {
    const rels = getRelationRows(doc, row, prop, externalDbs);
    if (rels.length > 0) return rels.map((r) => r.title || "Untitled");
    const raw = row.props[prop.id];
    return Array.isArray(raw) ? raw.map(String).filter(Boolean) : [];
  }
  if (prop.type === "files") {
    return getFileItems(row.props[prop.id]).map((f) => f.name);
  }
  if (prop.type === "rollup") {
    const res = computeRollupResult(doc, row, prop, formulaCache, stack, externalDbs);
    if (res.kind === "list") return res.list;
    const text = res.value == null ? "" : String(res.value);
    return text ? [text] : [];
  }
  const txt = getPropDisplayText(doc, row, prop, formulaCache, externalDbs);
  return txt ? [txt] : [];
}

export function computeRollupResult(
  doc: ModusDatabaseDoc,
  row: DbRow,
  prop: DbProperty,
  cache = new Map<string, FxValue>(),
  stack = new Set<string>(),
  externalDbs?: DbExternalDbMap,
): { kind: "list" | "number" | "date"; list: string[]; value: DbPropValue } {
  const rk = getRollupKind(prop);
  const outKind: "list" | "number" | "date" = rk === "text" ? "list" : rk;
  const cacheKey = `rollup:${doc.title}:${row.id}:${prop.id}`;
  if (cache.has(cacheKey)) {
    const cached = cache.get(cacheKey);
    if (outKind === "list") {
      const list = Array.isArray(cached) ? cached.map(String) : [];
      return { kind: "list", list, value: list.join(", ") };
    }
    return {
      kind: outKind,
      list: [],
      value: typeof cached === "string" || typeof cached === "number" ? cached : null,
    };
  }
  if (stack.has(cacheKey)) {
    return { kind: outKind, list: [], value: outKind === "list" ? "" : null };
  }

  stack.add(cacheKey);
  try {
    const relProp = doc.props.find((p) => p.id === prop.relPropId && p.type === "relation");
    const targetDoc = relProp ? getRelationTargetDoc(doc, relProp, externalDbs) : null;
    if (!relProp || !targetDoc) {
      return { kind: outKind, list: [], value: outKind === "list" ? "" : null };
    }
    const targetProp =
      targetDoc.props.find((p) => p.id === prop.targetPropId) ??
      targetDoc.props.find((p) => p.id === "title") ??
      targetDoc.props[0];
    if (!targetProp) {
      return { kind: outKind, list: [], value: outKind === "list" ? "" : null };
    }
    const rows = getRelationRows(doc, row, relProp, externalDbs);
    const n = rows.length;
    const calc = prop.rollupCalc ?? "show";
    const items = () =>
      rows.flatMap((r) =>
        getValueItemsForRollup(targetDoc, r, targetProp, cache, stack, externalDbs),
      );
    const filled = () =>
      rows.filter((r) => !isPropValueEmpty(targetDoc, r, targetProp, cache, externalDbs));
    const pct = (part: number) => (n ? Math.round((part / n) * 1000) / 10 : null);
    const tidy = (x: number) => Number(x.toFixed(10));

    let listOut: string[] = [];
    let scalarOut: DbPropValue = null;

    if (calc === "show") {
      listOut = items();
      scalarOut = listOut.join(", ");
    } else if (calc === "show_unique") {
      listOut = Array.from(new Set(items()));
      scalarOut = listOut.join(", ");
    } else if (calc === "count") {
      scalarOut = n;
    } else if (calc === "count_values") {
      scalarOut = items().length;
    } else if (calc === "unique") {
      scalarOut = new Set(items()).size;
    } else if (calc === "empty") {
      scalarOut = n - filled().length;
    } else if (calc === "not_empty") {
      scalarOut = filled().length;
    } else if (calc === "percent_empty") {
      scalarOut = pct(n - filled().length);
    } else if (calc === "percent_not_empty") {
      scalarOut = pct(filled().length);
    } else if (
      calc === "checked" ||
      calc === "unchecked" ||
      calc === "percent_checked" ||
      calc === "percent_unchecked"
    ) {
      const checkedCount = rows.filter((r) => {
        const eff = effectivePropType(targetDoc, targetProp, cache, externalDbs);
        return eff === "checkbox"
          ? Boolean(getRowPropValue(targetDoc, r, targetProp, cache, stack, externalDbs))
          : !isPropValueEmpty(targetDoc, r, targetProp, cache, externalDbs);
      }).length;
      scalarOut =
        calc === "checked"
          ? checkedCount
          : calc === "unchecked"
            ? n - checkedCount
            : calc === "percent_checked"
              ? pct(checkedCount)
              : pct(n - checkedCount);
    } else if (calc === "percent_done") {
      scalarOut = pct(
        rows.filter((r) => isRowDone(targetDoc, r, targetProp, cache, externalDbs)).length,
      );
    } else if (calc === "earliest" || calc === "latest" || calc === "date_range") {
      const ranges = rows
        .map((r) =>
          parseDateRangeValue(getRowPropValue(targetDoc, r, targetProp, cache, stack, externalDbs)),
        )
        .filter((d): d is { start: string; end: string } => Boolean(d));
      if (ranges.length > 0) {
        const starts = ranges.map((d) => d.start).toSorted();
        const ends = ranges.map((d) => d.end || d.start).toSorted();
        if (calc === "earliest") scalarOut = starts[0];
        else if (calc === "latest") scalarOut = ends[ends.length - 1];
        else {
          const a = starts[0].slice(0, 10);
          const b = ends[ends.length - 1].slice(0, 10);
          scalarOut = Math.round((new Date(b).getTime() - new Date(a).getTime()) / 86400000);
        }
      }
    } else {
      const nums = rows
        .map((r) => {
          const val = getRowPropValue(targetDoc, r, targetProp, cache, stack, externalDbs);
          if (val == null || val === "" || typeof val === "boolean" || Array.isArray(val))
            return null;
          const num = typeof val === "number" ? val : Number(String(val).replace(/[,₹$₩%\s]/g, ""));
          return Number.isFinite(num) ? num : null;
        })
        .filter((x): x is number => x !== null)
        .toSorted((a, b) => a - b);
      if (calc === "sum") {
        scalarOut = n ? tidy(nums.reduce((a, b) => a + b, 0)) : null;
      } else if (nums.length > 0) {
        const sum = nums.reduce((a, b) => a + b, 0);
        const mid = Math.floor(nums.length / 2);
        if (calc === "avg") scalarOut = tidy(sum / nums.length);
        else if (calc === "median")
          scalarOut = tidy(nums.length % 2 ? nums[mid] : (nums[mid - 1] + nums[mid]) / 2);
        else if (calc === "min") scalarOut = nums[0];
        else if (calc === "max") scalarOut = nums[nums.length - 1];
        else if (calc === "range") scalarOut = tidy(nums[nums.length - 1] - nums[0]);
      }
    }

    cache.set(cacheKey, outKind === "list" ? listOut : (scalarOut as FxValue));
    return { kind: outKind, list: listOut, value: scalarOut };
  } finally {
    stack.delete(cacheKey);
  }
}

function rawFormulaValue(
  doc: ModusDatabaseDoc,
  row: DbRow,
  prop: DbProperty,
  cache: Map<string, FxValue>,
  stack: Set<string>,
  externalDbs?: DbExternalDbMap,
): FxValue {
  const cacheKey = `${row.id}:${prop.id}`;
  if (cache.has(cacheKey)) return cache.get(cacheKey) ?? null;
  if (stack.has(cacheKey)) return "#Cycle";

  stack.add(cacheKey);
  try {
    const findProp = (nameOrId: string) =>
      doc.props.find((p) => p.id === nameOrId) ??
      doc.props.find((p) => p.name.toLowerCase() === nameOrId.toLowerCase());

    const res = evaluateFormula(prop.expr ?? "", {
      rowId: row.id,
      hasProp: (nameOrId) => Boolean(findProp(nameOrId)),
      getPropValue: (nameOrId) => {
        const target = findProp(nameOrId);
        if (!target) return null;
        if (target.type === "formula") {
          return rawFormulaValue(doc, row, target, cache, stack, externalDbs);
        }
        if (target.type === "rollup") {
          const r = computeRollupResult(doc, row, target, cache, stack, externalDbs);
          if (r.kind === "date") return fxDateFromValue(r.value);
          if (r.kind === "list") return r.list;
          return typeof r.value === "number" ? r.value : null;
        }
        if (target.type === "date") {
          return fxDateFromValue(row.props[target.id]);
        }
        if (target.type === "created_time" || target.type === "last_edited_time") {
          return fxDateFromValue(target.type === "created_time" ? row.createdAt : row.updatedAt);
        }
        if (target.type === "relation") {
          const rels = getRelationRows(doc, row, target, externalDbs);
          if (rels.length > 0) return rels.map((r) => r.title || "");
          const raw = row.props[target.id];
          return Array.isArray(raw) ? raw.map(String) : [];
        }
        if (target.type === "files") {
          return getFileItems(row.props[target.id]).map((f) => f.name);
        }
        if (DB_PERSON_PROPS.has(target.type)) {
          const raw = getRowPropValue(doc, row, target, cache, stack, externalDbs);
          return (Array.isArray(raw) ? raw : []).map((id) => getPersonName(doc, String(id)));
        }
        if (target.type === "button") return null;
        const v = getRowPropValue(doc, row, target, cache, stack, externalDbs);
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
          return v as FxValue;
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

export function inferFormulaResultType(
  doc: ModusDatabaseDoc,
  prop: DbProperty,
  formulaCache?: Map<string, FxValue>,
  externalDbs?: DbExternalDbMap,
): "text" | "number" | "checkbox" | "date" {
  if (prop.type !== "formula") return "text";
  const cache = formulaCache ?? new Map<string, FxValue>();
  for (const row of doc.rows) {
    if (row.isTemplate) continue;
    const val = rawFormulaValue(doc, row, prop, cache, new Set(), externalDbs);
    if (val == null || val === "") continue;
    if (val instanceof Date) return "date";
    if (typeof val === "number") return "number";
    if (typeof val === "boolean") return "checkbox";
    return "text";
  }
  return "text";
}

export function effectivePropType(
  doc: ModusDatabaseDoc,
  prop: DbProperty,
  formulaCache?: Map<string, FxValue>,
  externalDbs?: DbExternalDbMap,
): DbPropType {
  if (prop.type === "formula") {
    return inferFormulaResultType(doc, prop, formulaCache, externalDbs);
  }
  if (prop.type === "rollup") {
    return getRollupKind(prop);
  }
  return prop.type;
}

export function getRowPropValue(
  doc: ModusDatabaseDoc,
  row: DbRow,
  prop: DbProperty,
  formulaCache?: Map<string, FxValue>,
  stack?: Set<string>,
  externalDbs?: DbExternalDbMap,
): DbPropValue {
  if (prop.type === "title") return row.title;
  if (prop.type === "created_time") return row.createdAt;
  if (prop.type === "last_edited_time") return row.updatedAt;
  if (prop.type === "created_by") {
    const id = row.createdBy ?? doc.defaultPersonId;
    return id ? [id] : [];
  }
  if (prop.type === "last_edited_by") {
    const id = row.lastEditedBy ?? row.createdBy ?? doc.defaultPersonId;
    return id ? [id] : [];
  }
  if (prop.type === "button") return undefined;
  if (prop.type === "formula") {
    const val = rawFormulaValue(
      doc,
      row,
      prop,
      formulaCache ?? new Map(),
      stack ?? new Set(),
      externalDbs,
    );
    return fxValueToStorage(val as FxDate | FxValue) as DbPropValue;
  }
  if (prop.type === "rollup") {
    return computeRollupResult(
      doc,
      row,
      prop,
      formulaCache ?? new Map(),
      stack ?? new Set(),
      externalDbs,
    ).value;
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
    case "won":
      return `₩${num.toLocaleString()}`;
    default:
      return String(num);
  }
}

export function getPropDisplayText(
  doc: ModusDatabaseDoc,
  row: DbRow,
  prop: DbProperty,
  formulaCache?: Map<string, FxValue>,
  externalDbs?: DbExternalDbMap,
): string {
  const val = getRowPropValue(doc, row, prop, formulaCache, undefined, externalDbs);
  if (val == null || val === "") return "";
  if (prop.type === "button") return "";
  if (prop.type === "rollup" && prop.rollupCalc?.startsWith("percent")) {
    return typeof val === "number" ? `${val}%` : String(val);
  }
  const eff = effectivePropType(doc, prop, formulaCache, externalDbs);
  if (prop.type === "formula") {
    const raw = rawFormulaValue(doc, row, prop, formulaCache ?? new Map(), new Set(), externalDbs);
    if (typeof raw === "boolean") return raw ? "✓" : "";
    if (typeof raw === "number") return formatNumberDisplay(raw, prop.format);
    if (raw instanceof Date) return formatDateRangeDisplay(val);
    if (Array.isArray(raw)) return raw.map((x) => (x == null ? "" : String(x))).join(", ");
    if (eff !== "text" && typeof val === "string" && val.startsWith("#")) return val;
  }
  switch (eff) {
    case "number":
      return formatNumberDisplay(val, prop.format);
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
    case "person":
    case "created_by":
    case "last_edited_by":
      return (Array.isArray(val) ? val : []).map((id) => getPersonName(doc, String(id))).join(", ");
    case "relation": {
      const rels = getRelationRows(doc, row, prop, externalDbs);
      if (rels.length > 0) return rels.map((r) => r.title || "Untitled").join(", ");
      return (Array.isArray(val) ? val : []).map(String).join(", ");
    }
    case "files":
      return getFileItems(val)
        .map((f) => f.name)
        .join(", ");
    case "unique_id":
      return prop.prefix ? `${prop.prefix}-${String(val)}` : String(val);
    default:
      return Array.isArray(val) ? val.map(String).join(", ") : String(val);
  }
}

export function isPropValueEmpty(
  doc: ModusDatabaseDoc,
  row: DbRow,
  prop: DbProperty,
  formulaCache?: Map<string, FxValue>,
  externalDbs?: DbExternalDbMap,
): boolean {
  const v = getRowPropValue(doc, row, prop, formulaCache, undefined, externalDbs);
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
    case "person":
    case "created_by":
    case "last_edited_by":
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

export function getFilterOpKindForProp(
  doc: ModusDatabaseDoc,
  prop: DbProperty,
  formulaCache?: Map<string, FxValue>,
  externalDbs?: DbExternalDbMap,
): FilterOpKind {
  return getFilterOpKind(effectivePropType(doc, prop, formulaCache, externalDbs));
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
  externalDbs?: DbExternalDbMap,
): boolean | null {
  if (!NO_VALUE_OPS.has(rule.op) && !rule.value) return null;
  const kind = getFilterOpKindForProp(doc, prop, formulaCache, externalDbs);
  const val = getRowPropValue(doc, row, prop, formulaCache, undefined, externalDbs);
  const empty =
    val == null ||
    val === "" ||
    (Array.isArray(val) && val.length === 0) ||
    (kind === "checkbox" && !val);

  if (rule.op === "empty") return empty;
  if (rule.op === "not_empty") return !empty;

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
      const has = Array.isArray(val) && val.map(String).includes(rule.value);
      return rule.op === "has_not" ? !has : has;
    }
    case "date": {
      const target =
        rule.value in DB_RELATIVE_DATES
          ? resolveRelativeDateYmd(rule.value)
          : rule.value.slice(0, 10);
      if (!target) return true;
      const eff = effectivePropType(doc, prop, formulaCache, externalDbs);
      const range =
        eff === "date"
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
      const hay = getPropDisplayText(doc, row, prop, formulaCache, externalDbs).toLowerCase();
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

function matchFilterNodeList(
  doc: ModusDatabaseDoc,
  row: DbRow,
  nodes: DbFilterNode[],
  op: "and" | "or",
  propMap: Map<string, DbProperty>,
  formulaCache: Map<string, FxValue>,
  externalDbs?: DbExternalDbMap,
): boolean | null {
  let seen = false;
  for (const node of nodes) {
    const res = isFilterGroupNode(node)
      ? matchFilterNodeList(doc, row, node.items, node.group, propMap, formulaCache, externalDbs)
      : (() => {
          const prop = propMap.get(node.prop);
          return prop ? matchFilterRule(doc, row, prop, node, formulaCache, externalDbs) : null;
        })();
    if (res === null) continue;
    seen = true;
    if (op === "or" ? res : !res) return op === "or";
  }
  return seen ? op !== "or" : null;
}

export function getViewFilterNodes(view: DbView): DbFilterNode[] {
  return view.filterTree && view.filterTree.length > 0 ? view.filterTree : view.filters;
}

export function setViewFilterNodes(view: DbView, nodes: DbFilterNode[]): DbView {
  const flat = flattenFilterRules(nodes);
  const hasGroups = nodes.some(isFilterGroupNode);
  const next: DbView = {
    ...view,
    filters: flat,
  };
  if (hasGroups) next.filterTree = nodes;
  else delete next.filterTree;
  return next;
}

export function queryDatabaseRows(
  doc: ModusDatabaseDoc,
  view: DbView,
  searchQuery = "",
  externalDbs?: DbExternalDbMap,
): { rows: DbRow[]; formulaCache: Map<string, FxValue> } {
  const formulaCache = new Map<string, FxValue>();
  const propMap = new Map(doc.props.map((p) => [p.id, p]));
  const filterNodes = getViewFilterNodes(view);
  const q = searchQuery.trim().toLowerCase();

  let rows = getLiveRows(doc).filter((row) => {
    if (filterNodes.length > 0) {
      if (
        matchFilterNodeList(
          doc,
          row,
          filterNodes,
          view.filterOp,
          propMap,
          formulaCache,
          externalDbs,
        ) === false
      ) {
        return false;
      }
    }
    if (!q) return true;
    return (
      row.title.toLowerCase().includes(q) ||
      doc.props.some((prop) =>
        getPropDisplayText(doc, row, prop, formulaCache, externalDbs).toLowerCase().includes(q),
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
          const ka = getSortKey(doc, a.row, prop, formulaCache, externalDbs);
          const kb = getSortKey(doc, b.row, prop, formulaCache, externalDbs);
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

  // Respect "parents only" sub-item display mode
  if (view.subMode === "parents" && doc.subitems) {
    const parentProp = propMap.get(doc.subitems.parentProp);
    if (parentProp) {
      const liveIds = new Set(getLiveRows(doc).map((r) => r.id));
      rows = rows.filter((row) => {
        const val = row.props[parentProp.id];
        return (
          !Array.isArray(val) ||
          !val.some((id) => typeof id === "string" && id !== row.id && liveIds.has(id))
        );
      });
    }
  }

  return { rows, formulaCache };
}

const STATUS_GROUP_ORDER: DbStatusGroup[] = ["todo", "doing", "done"];

function getSortKey(
  doc: ModusDatabaseDoc,
  row: DbRow,
  prop: DbProperty,
  formulaCache: Map<string, FxValue>,
  externalDbs?: DbExternalDbMap,
): string | number | null {
  const val = getRowPropValue(doc, row, prop, formulaCache, undefined, externalDbs);
  const eff = effectivePropType(doc, prop, formulaCache, externalDbs);
  if (eff === "number" || eff === "unique_id") {
    const n = Number(val);
    return val == null || val === "" || !Number.isFinite(n) ? null : n;
  }
  if (eff === "select") {
    const idx = (prop.options ?? []).findIndex((o) => o.id === val);
    return idx < 0 ? null : idx;
  }
  if (eff === "status") {
    const idx = (prop.options ?? []).findIndex((o) => o.id === val);
    if (idx < 0) return null;
    const grp = prop.options?.[idx]?.group ?? "todo";
    return STATUS_GROUP_ORDER.indexOf(grp) * 10000 + idx;
  }
  if (eff === "checkbox") return val ? 1 : 0;
  if (eff === "date" || eff === "created_time" || eff === "last_edited_time") {
    return typeof val === "string" && val ? val : null;
  }
  const text = getPropDisplayText(doc, row, prop, formulaCache, externalDbs);
  return text || null;
}

function collectTopLevelAndFilters(nodes: DbFilterNode[], op: "and" | "or"): DbFilterRule[] {
  if (op === "or" && nodes.length > 1) return [];
  const out: DbFilterRule[] = [];
  for (const node of nodes) {
    if (isFilterGroupNode(node)) {
      out.push(...collectTopLevelAndFilters(node.items, node.group));
    } else {
      out.push(node);
    }
  }
  return out;
}

export function createDatabaseRow(
  doc: ModusDatabaseDoc,
  view: DbView | null,
  options?: {
    title?: string;
    preset?: Record<string, DbPropValue>;
    templateId?: string | "none";
    body?: string;
  },
): { nextDoc: ModusDatabaseDoc; row: DbRow } {
  const now = new Date().toISOString();
  const nextProps: DbProperty[] = doc.props.map((p) => ({ ...p }));
  const rowProps: Record<string, DbPropValue> = {};

  // 1. Default status options & unique IDs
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

  // 2. Apply template (explicit or defaultTemplateId unless templateId === "none")
  let body = "";
  let icon: string | undefined;
  let cover: string | undefined;
  let coverPos: number | undefined;
  if (options?.templateId !== "none") {
    const tplId = options?.templateId ?? doc.defaultTemplateId;
    const tpl = tplId ? doc.rows.find((r) => r.id === tplId && r.isTemplate) : undefined;
    if (tpl) {
      if (tpl.icon) icon = tpl.icon;
      if (tpl.cover) cover = tpl.cover;
      if (tpl.coverPos !== undefined) coverPos = tpl.coverPos;
      if (tpl.body) body = tpl.body;
      for (const [k, v] of Object.entries(tpl.props)) {
        const propDef = nextProps.find((p) => p.id === k);
        if (!propDef || DB_READONLY_PROPS.has(propDef.type) || propDef.type === "title") continue;
        if (v !== undefined) {
          rowProps[k] = Array.isArray(v) ? (JSON.parse(JSON.stringify(v)) as DbPropValue) : v;
        }
      }
    }
  }

  // 3. Auto-fill from top-level AND filters
  if (view) {
    const andRules = collectTopLevelAndFilters(getViewFilterNodes(view), view.filterOp);
    for (const rule of andRules) {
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
      } else if (
        rule.op === "has" &&
        (prop.type === "multi_select" || prop.type === "person") &&
        rule.value
      ) {
        rowProps[prop.id] = [rule.value];
      } else if (rule.op === "checked" && prop.type === "checkbox") {
        rowProps[prop.id] = true;
      } else if (rule.op === "is" && prop.type === "date" && rule.value) {
        rowProps[prop.id] =
          rule.value in DB_RELATIVE_DATES ? resolveRelativeDateYmd(rule.value) : rule.value;
      } else if (
        (rule.op === "is" || rule.op === "contains") &&
        (prop.type === "text" ||
          prop.type === "url" ||
          prop.type === "email" ||
          prop.type === "phone") &&
        rule.value
      ) {
        rowProps[prop.id] = rule.value;
      }
    }
  }

  // 4. Explicit preset (Kanban column / Calendar day / Group / Sub-item parent)
  if (options?.preset) {
    for (const [k, v] of Object.entries(options.preset)) {
      if (v === undefined || v === null) delete rowProps[k];
      else rowProps[k] = v;
    }
  }

  const rawRow: DbRow = {
    id: makeDbUid("row"),
    title: options?.title ?? "",
    ...(icon ? { icon } : {}),
    ...(cover ? { cover } : {}),
    ...(coverPos !== undefined ? { coverPos } : {}),
    props: rowProps,
    body: options?.body !== undefined ? options.body : body,
    ...(doc.defaultPersonId
      ? { createdBy: doc.defaultPersonId, lastEditedBy: doc.defaultPersonId }
      : {}),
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

export function getAvailableCalcsForProp(
  prop: DbProperty,
  doc?: ModusDatabaseDoc,
  formulaCache?: Map<string, FxValue>,
  externalDbs?: DbExternalDbMap,
): Array<{ fn: DbCalcFn; label: string }> {
  if (prop.type === "button") return [];
  const kind = doc
    ? getFilterOpKindForProp(doc, prop, formulaCache, externalDbs)
    : getFilterOpKind(prop.type);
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
  externalDbs?: DbExternalDbMap,
): string {
  const n = rows.length;
  const pct = (part: number) => `${n === 0 ? 0 : Math.round((part / n) * 1000) / 10}%`;
  const filledRows = rows.filter((r) => !isPropValueEmpty(doc, r, prop, formulaCache, externalDbs));

  switch (fn) {
    case "count_all":
      return String(n);
    case "count_values":
      return String(
        filledRows.reduce((acc, r) => {
          const v = getRowPropValue(doc, r, prop, formulaCache, undefined, externalDbs);
          return acc + (Array.isArray(v) ? v.length : 1);
        }, 0),
      );
    case "unique": {
      const set = new Set<string>();
      for (const r of filledRows) {
        const v = getRowPropValue(doc, r, prop, formulaCache, undefined, externalDbs);
        if (Array.isArray(v))
          v.forEach((x) => set.add(typeof x === "object" ? JSON.stringify(x) : String(x)));
        else set.add(getPropDisplayText(doc, r, prop, formulaCache, externalDbs));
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
        rows.filter((r) =>
          Boolean(getRowPropValue(doc, r, prop, formulaCache, undefined, externalDbs)),
        ).length,
      );
    case "unchecked":
      return String(
        rows.filter((r) => !getRowPropValue(doc, r, prop, formulaCache, undefined, externalDbs))
          .length,
      );
    case "percent_checked":
      return pct(
        rows.filter((r) =>
          Boolean(getRowPropValue(doc, r, prop, formulaCache, undefined, externalDbs)),
        ).length,
      );
    case "percent_unchecked":
      return pct(
        rows.filter((r) => !getRowPropValue(doc, r, prop, formulaCache, undefined, externalDbs))
          .length,
      );
    case "earliest":
    case "latest":
    case "date_range": {
      const dates = rows
        .map((r) =>
          parseDateRangeValue(getRowPropValue(doc, r, prop, formulaCache, undefined, externalDbs)),
        )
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
          const v = getRowPropValue(doc, r, prop, formulaCache, undefined, externalDbs);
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
  externalDbs?: DbExternalDbMap,
): string {
  const safeCell = (raw: string) => (/^[=+\-@]/.test(raw) ? `'${raw}` : raw);
  const cleanProps = props.filter((p) => p.type !== "button");
  const fields = cleanProps.map((p) => safeCell(p.name));
  const data = rows.map((row) =>
    cleanProps.map((p) => {
      const eff = effectivePropType(doc, p, undefined, externalDbs);
      const v = getRowPropValue(doc, row, p, undefined, undefined, externalDbs);
      if (eff === "checkbox") return v ? "Yes" : "No";
      if (eff === "date") return typeof v === "string" ? v.replace("/", " → ") : "";
      if (eff === "number") {
        return v == null
          ? ""
          : String(v) + (p.type === "rollup" && p.rollupCalc?.startsWith("percent") ? "%" : "");
      }
      if (eff === "files") {
        return getFileItems(v)
          .map((f) => (f.src.startsWith("modus-asset:") ? f.name : f.src))
          .join(", ");
      }
      return safeCell(getPropDisplayText(doc, row, p, undefined, externalDbs));
    }),
  );
  return Papa.unparse({ fields, data }, { newline: "\r\n" });
}

export function sanitizeExternalCellUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const normalized = /^https?:|^mailto:|^tel:/i.test(trimmed) ? trimmed : `https://${trimmed}`;
  return sanitizeVaultUrl(normalized);
}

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
    if (Array.isArray(val) && val.length > 0 && typeof val[0] === "string") {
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

export function inferColumnPropType(samples: string[]): DbPropType {
  const xs = samples.map((s) => s.trim()).filter(Boolean);
  if (xs.length === 0) return "text";
  if (xs.every((v) => /^-?[\d,]*\.?\d+%?$/.test(v.replace(/[₩$₹\s]/g, "")))) return "number";
  if (xs.every((v) => /^(yes|no|true|false|y|n|✓|✔|checked|unchecked)$/i.test(v)))
    return "checkbox";
  if (xs.every((v) => Boolean(parseLooseDateRangeString(v)))) return "date";
  if (xs.every((v) => /^https?:\/\/\S+$/i.test(v))) return "url";
  if (xs.every((v) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v))) return "email";
  if (xs.every((v) => /^\+?[\d\s()-]{7,20}$/.test(v) && /\d{3}/.test(v))) return "phone";
  const parts = xs.flatMap((v) => v.split(/\s*,\s*/).filter(Boolean));
  if (
    xs.some((v) => /,\s*/.test(v)) &&
    parts.every((s) => s.length <= 30) &&
    new Set(parts).size <= Math.max(12, xs.length)
  ) {
    return "multi_select";
  }
  const distinct = new Set(xs);
  if (
    xs.length >= 3 &&
    distinct.size <= Math.max(2, Math.min(20, Math.ceil(xs.length / 2))) &&
    xs.every((v) => v.length <= 40)
  ) {
    return "select";
  }
  return "text";
}

export function parseCsvValueForProp(prop: DbProperty, rawCell: string): DbPropValue {
  const raw = rawCell.trim();
  if (!raw) return undefined;
  switch (prop.type) {
    case "checkbox":
      return /^(true|yes|y|1|✓|✔|checked)$/i.test(raw);
    case "number": {
      const cleaned = raw.replace(/[,$₹₩%\s]/g, "");
      const n = parseFloat(cleaned);
      return Number.isFinite(n) ? n : undefined;
    }
    case "date": {
      const parsed = parseLooseDateRangeString(raw);
      return parsed || undefined;
    }
    case "select":
    case "status": {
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
      return opt.id;
    }
    case "multi_select": {
      const opts = prop.options ?? (prop.options = []);
      return raw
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
    }
    default:
      return raw;
  }
}

export function parseCsvLines(csvText: string): string[][] {
  const result = Papa.parse<string[]>(csvText.replace(/^\uFEFF/, ""), {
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

  let titleColIdx = headers.findIndex((h) => /^(name|title|이름|제목)$/i.test(h));
  if (titleColIdx < 0) titleColIdx = 0;

  const colPropMap: DbProperty[] = headers.map((header, idx) => {
    if (idx === titleColIdx) return nextProps[0];
    const existing = nextProps.find(
      (p) => p.type !== "title" && p.name.toLowerCase() === header.toLowerCase(),
    );
    if (existing) return existing;
    const inferred = inferColumnPropType(parsed.slice(1, 30).map((r) => r[idx] ?? ""));
    const newProp = createPropertyDefinition(inferred, header);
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
      } else if (!DB_READONLY_PROPS.has(prop.type)) {
        const val = parseCsvValueForProp(prop, raw);
        if (
          val !== undefined &&
          val !== "" &&
          val !== false &&
          !(Array.isArray(val) && val.length === 0)
        ) {
          rowProps[prop.id] = val;
        }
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

export function createPropertyDefinition(
  type: DbPropType,
  name?: string,
  id = makeDbUid("p"),
  existingProps: DbProperty[] = [],
): DbProperty {
  return {
    id,
    name: name?.trim() || DB_PROP_LABELS[type],
    type,
    ...(type === "status"
      ? { options: defaultStatusOptions(), defaultOption: "st_todo" }
      : type === "select" || type === "multi_select"
        ? { options: [] }
        : {}),
    ...(type === "number" || type === "formula" || type === "rollup"
      ? { format: "number" as const }
      : {}),
    ...(type === "formula" ? { expr: "" } : {}),
    ...(type === "unique_id" ? { prefix: "ID", next: 1 } : {}),
    ...(type === "relation" ? { targetDbPath: SELF_DB_TARGET } : {}),
    ...(type === "rollup"
      ? {
          relPropId: existingProps.find((p) => p.type === "relation")?.id ?? "",
          targetPropId: "title",
          rollupCalc: "show" as DbRollupCalc,
        }
      : {}),
    ...(type === "button"
      ? {
          buttonLabel: name?.trim() || "Run",
          buttonAction: { kind: "set" as const, sets: [] },
        }
      : {}),
  };
}

export function addDatabaseProperty(
  doc: ModusDatabaseDoc,
  options: {
    id?: string;
    type: DbPropType;
    name?: string;
    afterPropId?: string;
    beforePropId?: string;
  },
): { nextDoc: ModusDatabaseDoc; prop: DbProperty } {
  const newProp = createPropertyDefinition(options.type, options.name, options.id, doc.props);

  let nextRows = doc.rows;
  if (newProp.type === "unique_id") {
    let seq = newProp.next ?? 1;
    nextRows = doc.rows.map((r) =>
      r.isTemplate ? r : { ...r, props: { ...r.props, [newProp.id]: seq++ } },
    );
    newProp.next = seq;
  }

  const insertIntoList = (list: string[]): string[] => {
    const clean = list.filter((x) => x !== newProp.id);
    if (options.beforePropId) {
      const idx = clean.indexOf(options.beforePropId);
      if (idx >= 0) return [...clean.slice(0, idx), newProp.id, ...clean.slice(idx)];
    }
    if (options.afterPropId) {
      const idx = clean.indexOf(options.afterPropId);
      if (idx >= 0) return [...clean.slice(0, idx + 1), newProp.id, ...clean.slice(idx + 1)];
    }
    return [...clean, newProp.id];
  };

  let nextProps = [...doc.props, newProp];
  if (options.beforePropId) {
    const idx = doc.props.findIndex((p) => p.id === options.beforePropId);
    if (idx >= 0) {
      nextProps = [...doc.props.slice(0, idx), newProp, ...doc.props.slice(idx)];
    }
  } else if (options.afterPropId) {
    const idx = doc.props.findIndex((p) => p.id === options.afterPropId);
    if (idx >= 0) {
      nextProps = [...doc.props.slice(0, idx + 1), newProp, ...doc.props.slice(idx + 1)];
    }
  }

  const nextDoc: ModusDatabaseDoc = {
    ...doc,
    props: nextProps,
    rows: nextRows,
    views: doc.views.map((v) => ({
      ...v,
      order: insertIntoList(v.order),
    })),
  };
  return { nextDoc, prop: newProp };
}

export function renameDatabaseProperty(
  doc: ModusDatabaseDoc,
  propId: string,
  nextNameRaw: string,
): ModusDatabaseDoc {
  const target = doc.props.find((p) => p.id === propId);
  const nextName = nextNameRaw.trim();
  if (!target || !nextName || target.name === nextName) return doc;
  const oldName = target.name;
  const duplicateOldExists = doc.props.some((p) => p.id !== propId && p.name === oldName);
  return {
    ...doc,
    props: doc.props.map((p) => {
      if (p.id === propId) return { ...p, name: nextName };
      if (duplicateOldExists) return p;
      if (p.type === "formula" && p.expr?.includes(oldName)) {
        return { ...p, expr: fxRenameProp(p.expr, oldName, nextName) };
      }
      if (p.type === "button" && p.buttonAction?.url?.includes("{{")) {
        return {
          ...p,
          buttonAction: {
            ...p.buttonAction,
            url: p.buttonAction.url.replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (m, key: string) =>
              key === oldName ? `{{${nextName}}}` : m,
            ),
          },
        };
      }
      return p;
    }),
  };
}

function pruneFilterTreeProp(nodes: DbFilterNode[], propId: string): DbFilterNode[] {
  const out: DbFilterNode[] = [];
  for (const node of nodes) {
    if (isFilterGroupNode(node)) {
      const had = node.items.length > 0;
      const nextItems = pruneFilterTreeProp(node.items, propId);
      if (!had || nextItems.length > 0) {
        out.push({ ...node, items: nextItems });
      }
    } else if (node.prop !== propId) {
      out.push(node);
    }
  }
  return out;
}

export function deleteDatabaseProperty(doc: ModusDatabaseDoc, propId: string): ModusDatabaseDoc {
  const target = doc.props.find((p) => p.id === propId);
  if (!target || target.type === "title") return doc;

  const remainingProps = doc.props.filter((p) => p.id !== propId);
  const subitemsRemoved =
    doc.subitems && (doc.subitems.parentProp === propId || doc.subitems.childrenProp === propId);
  const depsRemoved =
    doc.deps && (doc.deps.blockedByProp === propId || doc.deps.blockingProp === propId);

  return {
    ...doc,
    props: remainingProps,
    ...(subitemsRemoved ? {} : doc.subitems ? { subitems: doc.subitems } : {}),
    ...(!depsRemoved && doc.deps
      ? {
          deps: doc.deps.dateProp === propId ? { ...doc.deps, dateProp: undefined } : doc.deps,
        }
      : {}),
    rows: doc.rows.map((r) => {
      if (!(propId in r.props)) return r;
      const nextProps = { ...r.props };
      delete nextProps[propId];
      return { ...r, props: nextProps };
    }),
    views: doc.views.map((v) => {
      const nextCalc = v.calc ? { ...v.calc } : undefined;
      if (nextCalc) delete nextCalc[propId];
      const nextTree = v.filterTree ? pruneFilterTreeProp(v.filterTree, propId) : undefined;
      const nextView: DbView = {
        ...v,
        order: v.order.filter((id) => id !== propId),
        hidden: v.hidden.filter((id) => id !== propId),
        wrapCols: v.wrapCols?.filter((id) => id !== propId),
        filters: v.filters.filter((f) => f.prop !== propId),
        ...(nextTree?.some(isFilterGroupNode) ? { filterTree: nextTree } : {}),
        sorts: v.sorts.filter((s) => s.prop !== propId),
        calc: nextCalc,
        colCalc: v.colCalc?.prop === propId ? undefined : v.colCalc,
        freezeCol: v.freezeCol === propId ? undefined : v.freezeCol,
        coverProp: v.coverProp === propId ? undefined : v.coverProp,
        subGroup: v.subGroup === propId ? undefined : v.subGroup,
        subGroupCfg: v.subGroup === propId ? undefined : v.subGroupCfg,
        group:
          v.group === propId
            ? remainingProps.find((p) => p.type === "status" || p.type === "select")?.id
            : v.group,
        groupCfg: v.group === propId ? undefined : v.groupCfg,
        dateProp:
          v.dateProp === propId ? remainingProps.find((p) => p.type === "date")?.id : v.dateProp,
        ...(v.timeline
          ? {
              timeline: {
                ...v.timeline,
                endProp: v.timeline.endProp === propId ? undefined : v.timeline.endProp,
                cols: v.timeline.cols?.filter((id) => id !== propId),
              },
            }
          : {}),
        ...(v.chart
          ? {
              chart: {
                ...v.chart,
                xProp: v.chart.xProp === propId ? remainingProps[0]?.id : v.chart.xProp,
                yProp: v.chart.yProp === propId ? "count" : v.chart.yProp,
                groupProp: v.chart.groupProp === propId ? undefined : v.chart.groupProp,
              },
            }
          : {}),
        ...(v.form?.fields
          ? {
              form: {
                ...v.form,
                fields: v.form.fields.filter((f) => f.prop !== propId),
              },
            }
          : {}),
        ...(subitemsRemoved ? { subMode: undefined, subOpen: undefined } : {}),
      };
      if (!nextTree?.some(isFilterGroupNode)) delete nextView.filterTree;
      return nextView;
    }),
    ...(doc.automations
      ? {
          automations: doc.automations
            .filter((a) => !(a.trigger.type === "edit" && a.trigger.prop === propId))
            .map((a) => ({
              ...a,
              actions: a.actions.filter((act) => act.prop !== propId),
            }))
            .filter((a) => a.actions.length > 0),
        }
      : {}),
  };
}

export function duplicateDatabaseProperty(
  doc: ModusDatabaseDoc,
  propId: string,
  cloneId = makeDbUid("p"),
): { nextDoc: ModusDatabaseDoc; prop: DbProperty | null } {
  const src = doc.props.find((p) => p.id === propId);
  if (!src || src.type === "title") return { nextDoc: doc, prop: null };
  const optIdMap = new Map<string, string>();
  const clonedOptions = src.options?.map((o) => {
    const newOptId = makeDbUid("opt");
    optIdMap.set(o.id, newOptId);
    return { ...o, id: newOptId };
  });

  const clonedProp: DbProperty = {
    ...src,
    id: cloneId,
    name: `${src.name} (copy)`,
    ...(clonedOptions ? { options: clonedOptions } : {}),
    ...(src.defaultOption && optIdMap.has(src.defaultOption)
      ? { defaultOption: optIdMap.get(src.defaultOption) }
      : {}),
    ...(src.type === "unique_id" ? { next: 1 } : {}),
  };
  delete clonedProp.pairPropId;
  delete clonedProp.defaultBackfilled;

  let seq = 1;
  const nextRows = doc.rows.map((r) => {
    if (clonedProp.type === "unique_id") {
      if (r.isTemplate) return r;
      return { ...r, props: { ...r.props, [cloneId]: seq++ } };
    }
    if (DB_READONLY_PROPS.has(clonedProp.type)) return r;
    const raw = r.props[src.id];
    if (raw === undefined) return r;
    let copied: DbPropValue = raw;
    if (isOptionProp(clonedProp.type)) {
      if (Array.isArray(raw)) copied = raw.map((id) => optIdMap.get(String(id)) ?? String(id));
      else if (typeof raw === "string") copied = optIdMap.get(raw) ?? raw;
    } else if (Array.isArray(raw)) {
      copied = JSON.parse(JSON.stringify(raw)) as DbPropValue;
    }
    return { ...r, props: { ...r.props, [cloneId]: copied } };
  });
  if (clonedProp.type === "unique_id") {
    clonedProp.next = seq;
  }

  const srcIdx = doc.props.findIndex((p) => p.id === propId);
  const nextProps = [...doc.props.slice(0, srcIdx + 1), clonedProp, ...doc.props.slice(srcIdx + 1)];

  const nextDoc: ModusDatabaseDoc = {
    ...doc,
    props: nextProps,
    rows: nextRows,
    views: doc.views.map((v) => {
      const idx = v.order.indexOf(propId);
      const nextOrder =
        idx >= 0
          ? [...v.order.slice(0, idx + 1), cloneId, ...v.order.slice(idx + 1)]
          : [...v.order, cloneId];
      return { ...v, order: nextOrder };
    }),
  };

  return { nextDoc, prop: clonedProp };
}

export function reorderDatabaseProperty(
  doc: ModusDatabaseDoc,
  propId: string,
  direction: "prev" | "next",
  viewId?: string,
): ModusDatabaseDoc {
  const target = doc.props.find((p) => p.id === propId);
  if (!target || target.type === "title") return doc;

  const moveInOrder = (ids: string[], allProps: DbProperty[]): string[] => {
    const full = Array.from(new Set([...ids, ...allProps.map((p) => p.id)])).filter((id) =>
      allProps.some((p) => p.id === id),
    );
    const idx = full.indexOf(propId);
    if (idx < 0) return full;
    const swapIdx = direction === "prev" ? idx - 1 : idx + 1;
    if (swapIdx < 1 || swapIdx >= full.length) return full;
    const copy = [...full];
    [copy[idx], copy[swapIdx]] = [copy[swapIdx], copy[idx]];
    return copy;
  };

  if (viewId) {
    return {
      ...doc,
      views: doc.views.map((v) =>
        v.id === viewId ? { ...v, order: moveInOrder(v.order, doc.props) } : v,
      ),
    };
  }

  const nextOrderIds = moveInOrder(
    doc.props.map((p) => p.id),
    doc.props,
  );
  const propMap = new Map(doc.props.map((p) => [p.id, p]));
  const nextProps = nextOrderIds
    .map((id) => propMap.get(id))
    .filter((p): p is DbProperty => Boolean(p));

  return {
    ...doc,
    props: nextProps,
    views: doc.views.map((v) => ({ ...v, order: moveInOrder(v.order, nextProps) })),
  };
}

export function deleteDatabasePropertyOption(
  doc: ModusDatabaseDoc,
  propId: string,
  optionId: string,
): ModusDatabaseDoc {
  return {
    ...doc,
    props: doc.props.map((p) => {
      if (p.id !== propId || !p.options) return p;
      const remaining = p.options.filter((o) => o.id !== optionId);
      const nextDefault = p.defaultOption === optionId ? remaining[0]?.id : p.defaultOption;
      return { ...p, options: remaining, defaultOption: nextDefault };
    }),
    rows: doc.rows.map((r) => {
      const val = r.props[propId];
      if (val === optionId) {
        const nextProps = { ...r.props };
        delete nextProps[propId];
        return { ...r, props: nextProps };
      }
      if (Array.isArray(val) && val.some((id) => id === optionId)) {
        const filtered = val.filter(
          (id): id is string => typeof id === "string" && id !== optionId,
        );
        const nextProps = { ...r.props };
        if (filtered.length === 0) delete nextProps[propId];
        else nextProps[propId] = filtered;
        return { ...r, props: nextProps };
      }
      return r;
    }),
  };
}

export function toggleStatusDefaultOption(
  doc: ModusDatabaseDoc,
  propId: string,
  optionId: string,
): ModusDatabaseDoc {
  const target = doc.props.find((p) => p.id === propId);
  if (!target || target.type !== "status" || !target.options?.some((o) => o.id === optionId)) {
    return doc;
  }
  const clearing = target.defaultOption === optionId;
  const nextDefault = clearing ? undefined : optionId;
  const nextProps = doc.props.map((p) =>
    p.id === propId
      ? {
          ...p,
          defaultOption: nextDefault,
          defaultBackfilled: nextDefault,
        }
      : p,
  );
  const nextRows = clearing
    ? doc.rows
    : doc.rows.map((r) => {
        if (r.isTemplate) return r;
        const cur = r.props[propId];
        if (cur != null && cur !== "") return r;
        return { ...r, props: { ...r.props, [propId]: optionId } };
      });
  return { ...doc, props: nextProps, rows: nextRows };
}

export function convertDatabasePropertyType(
  doc: ModusDatabaseDoc,
  propId: string,
  nextType: DbPropType,
): ModusDatabaseDoc {
  const src = doc.props.find((p) => p.id === propId);
  if (!src || src.type === "title" || nextType === "title" || src.type === nextType) {
    return doc;
  }

  const oldType = src.type;
  const oldOpts = src.options ?? [];
  let nextOptions: DbSelectOption[] | undefined;

  if (isOptionProp(nextType)) {
    if (isOptionProp(oldType) && oldOpts.length > 0) {
      nextOptions = oldOpts.map((o, idx) => ({
        ...o,
        ...(nextType === "status" && !o.group
          ? { group: idx === 0 ? "todo" : idx === oldOpts.length - 1 ? "done" : "doing" }
          : {}),
      }));
    } else if (nextType === "status") {
      nextOptions = defaultStatusOptions();
    } else {
      nextOptions = [];
    }
  }

  const ensureOptByName = (name: string): DbSelectOption => {
    const opts = nextOptions ?? (nextOptions = []);
    const existing = opts.find((o) => o.name.toLowerCase() === name.toLowerCase());
    if (existing) return existing;
    const created: DbSelectOption = {
      id: makeDbUid("opt"),
      name,
      color: DB_OPTION_COLORS[(opts.length + 1) % DB_OPTION_COLORS.length],
      ...(nextType === "status" ? { group: "todo" as const } : {}),
    };
    opts.push(created);
    return created;
  };

  let uniqueSeq = 1;
  const nextRows: DbRow[] = doc.rows.map((r) => {
    const raw = r.props[propId];
    const nextRowProps = { ...r.props };

    if (nextType === "unique_id") {
      if (r.isTemplate) {
        delete nextRowProps[propId];
      } else {
        nextRowProps[propId] = uniqueSeq++;
      }
      return { ...r, props: nextRowProps };
    }
    if (DB_READONLY_PROPS.has(nextType)) {
      delete nextRowProps[propId];
      return { ...r, props: nextRowProps };
    }
    if (raw == null || raw === "" || (Array.isArray(raw) && raw.length === 0)) {
      delete nextRowProps[propId];
      return { ...r, props: nextRowProps };
    }
    if (isOptionProp(oldType) && isOptionProp(nextType)) {
      if (nextType === "multi_select") {
        nextRowProps[propId] = Array.isArray(raw) ? raw.map(String) : [String(raw)];
      } else {
        const firstId = Array.isArray(raw) ? String(raw[0] ?? "") : String(raw);
        if (firstId) nextRowProps[propId] = firstId;
        else delete nextRowProps[propId];
      }
      return { ...r, props: nextRowProps };
    }

    const displayText = getPropDisplayText(doc, r, src);
    if (nextType === "select" || nextType === "status") {
      const firstLabel = displayText.split(",")[0]?.trim();
      if (firstLabel) nextRowProps[propId] = ensureOptByName(firstLabel).id;
      else delete nextRowProps[propId];
    } else if (nextType === "multi_select") {
      const parts = displayText
        .split(/\s*,\s*/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (parts.length > 0) nextRowProps[propId] = parts.map((p) => ensureOptByName(p).id);
      else delete nextRowProps[propId];
    } else if (nextType === "number") {
      const num = typeof raw === "number" ? raw : parseFloat(String(raw).replace(/[,₹$₩%\s]/g, ""));
      if (Number.isFinite(num)) nextRowProps[propId] = num;
      else delete nextRowProps[propId];
    } else if (nextType === "checkbox") {
      nextRowProps[propId] =
        typeof raw === "boolean" ? raw : /^(true|yes|1|✓)$/i.test(displayText.trim());
    } else if (nextType === "date") {
      const parsed = parseLooseDateRangeString(displayText);
      if (parsed) nextRowProps[propId] = parsed;
      else delete nextRowProps[propId];
    } else if (nextType === "relation") {
      if (Array.isArray(raw) && oldType === "relation") nextRowProps[propId] = raw;
      else delete nextRowProps[propId];
    } else if (nextType === "files") {
      if (Array.isArray(raw) && oldType === "files") nextRowProps[propId] = raw;
      else delete nextRowProps[propId];
    } else if (nextType === "person") {
      if (Array.isArray(raw) && DB_PERSON_PROPS.has(oldType)) nextRowProps[propId] = raw;
      else delete nextRowProps[propId];
    } else {
      if (displayText) nextRowProps[propId] = displayText;
      else delete nextRowProps[propId];
    }
    return { ...r, props: nextRowProps };
  });

  const baseNew = createPropertyDefinition(nextType, src.name, src.id, doc.props);
  const nextProp: DbProperty = {
    ...baseNew,
    ...(nextOptions ? { options: nextOptions } : {}),
    ...(nextType === "status"
      ? {
          defaultOption:
            src.defaultOption && nextOptions?.some((o) => o.id === src.defaultOption)
              ? src.defaultOption
              : nextOptions?.[0]?.id,
        }
      : {}),
    ...(nextType === "number" || nextType === "formula" || nextType === "rollup"
      ? { format: src.format ?? "number" }
      : {}),
    ...(nextType === "formula" ? { expr: src.expr ?? "" } : {}),
    ...(nextType === "unique_id" ? { prefix: src.prefix ?? "ID", next: uniqueSeq } : {}),
  };

  const nextProps = doc.props.map((p) => (p.id === propId ? nextProp : p));
  const subitemsRemoved =
    doc.subitems && (doc.subitems.parentProp === propId || doc.subitems.childrenProp === propId);
  const depsRemoved =
    doc.deps && (doc.deps.blockedByProp === propId || doc.deps.blockingProp === propId);

  return {
    ...doc,
    props: nextProps,
    rows: nextRows,
    ...(subitemsRemoved ? { subitems: undefined } : {}),
    ...(depsRemoved
      ? { deps: undefined }
      : doc.deps?.dateProp === propId && nextType !== "date"
        ? { deps: { ...doc.deps, dateProp: undefined } }
        : {}),
    views: doc.views.map((v) => {
      const nextCalc = v.calc ? { ...v.calc } : undefined;
      if (nextCalc) delete nextCalc[propId];
      return {
        ...v,
        calc: nextCalc,
        colCalc: v.colCalc?.prop === propId ? undefined : v.colCalc,
        group:
          v.group === propId && !isOptionProp(nextType) && nextType !== "checkbox"
            ? nextProps.find((p) => p.type === "status" || p.type === "select")?.id
            : v.group,
        groupCfg: v.group === propId ? undefined : v.groupCfg,
        subGroupCfg: v.subGroup === propId ? undefined : v.subGroupCfg,
        dateProp:
          v.dateProp === propId && nextType !== "date"
            ? nextProps.find((p) => p.type === "date")?.id
            : v.dateProp,
        ...(subitemsRemoved ? { subMode: undefined, subOpen: undefined } : {}),
      };
    }),
  };
}

export function duplicateDatabaseView(
  doc: ModusDatabaseDoc,
  viewId: string,
): { nextDoc: ModusDatabaseDoc; viewId: string } {
  const src = doc.views.find((v) => v.id === viewId);
  if (!src) return { nextDoc: doc, viewId };
  const newId = makeDbUid("v");
  const cloned = JSON.parse(JSON.stringify(src)) as DbView;
  cloned.id = newId;
  cloned.name = `${src.name} (copy)`;
  cloned.locked = false;
  const idx = doc.views.findIndex((v) => v.id === viewId);
  const views = [...doc.views.slice(0, idx + 1), cloned, ...doc.views.slice(idx + 1)];
  return { nextDoc: { ...doc, views }, viewId: newId };
}

export function switchDatabaseViewType(
  doc: ModusDatabaseDoc,
  viewId: string,
  nextType: DbViewType,
): ModusDatabaseDoc {
  return {
    ...doc,
    views: doc.views.map((v) => {
      if (v.id !== viewId || v.type === nextType) return v;
      const defaults = makeDatabaseView(nextType, doc.props, v.id);
      return {
        ...defaults,
        ...v,
        type: nextType,
        name: v.name === DB_VIEW_LABELS[v.type] ? DB_VIEW_LABELS[nextType] : v.name,
        group: v.group ?? defaults.group,
        dateProp: v.dateProp ?? defaults.dateProp,
        timeline: v.timeline ?? defaults.timeline,
        chart: v.chart ?? defaults.chart,
      };
    }),
  };
}
