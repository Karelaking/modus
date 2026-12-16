import {
  addDaysToYmd,
  applyAutomationsToRow,
  createPropertyDefinition,
  DB_PERSON_PROPS,
  DB_READONLY_PROPS,
  DB_STATUS_GROUP_LABELS,
  deleteDatabaseProperty,
  formatDateRangeDisplay,
  formatNumberDisplay,
  formatYmd,
  getFilterOpKindForProp,
  getLiveRows,
  getPropDisplayText,
  getPropOption,
  getRelationRows,
  getRelationTargetDoc,
  getRowPropValue,
  inferColumnPropType,
  isOptionProp,
  isRowDone,
  makeDbUid,
  normalizeDatabaseDoc,
  parseCsvLines,
  parseCsvValueForProp,
  parseDateRangeValue,
  sanitizeExternalCellUrl,
  SELF_DB_TARGET,
  type DbButtonAction,
  type DbDepsConfig,
  type DbExternalDbMap,
  type DbGroupConfig,
  type DbOptionColor,
  type DbProperty,
  type DbPropValue,
  type DbRow,
  type DbSelectOption,
  type DbStatusGroup,
  type DbView,
  type ModusDatabaseDoc,
} from "@/lib/modus-db";
import { parseLooseDateRangeString, type FxValue } from "@/lib/modus-db-formula";

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

export interface DbGroupBucket {
  key: string;
  label: string;
  option?: DbSelectOption;
  empty?: boolean;
  ord: string | number | null;
  named?: boolean;
  rows: DbRow[];
}

const REL_GROUP_SPECS: Record<string, { label: string; sortOffset: number; assignOffset: number }> =
  {
    last30: { label: "Past 30 days", sortOffset: -30, assignOffset: -30 },
    last7: { label: "Past 7 days", sortOffset: -7, assignOffset: -7 },
    yesterday: { label: "Yesterday", sortOffset: -1, assignOffset: -1 },
    today: { label: "Today", sortOffset: 0, assignOffset: 0 },
    tomorrow: { label: "Tomorrow", sortOffset: 1, assignOffset: 1 },
    next7: { label: "Next 7 days", sortOffset: 2, assignOffset: 7 },
    next30: { label: "Next 30 days", sortOffset: 8, assignOffset: 30 },
  };

const GROUP_TEXT_WRITABLE = new Set(["title", "text", "url", "email", "phone"]);

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function dateGroupKeyFromYmd(ymd: string, by: DbGroupConfig["by"] = "relative"): string {
  const [y, m, dd] = ymd.split("-").map(Number);
  if (by === "day") return ymd;
  if (by === "year") return ymd.slice(0, 4);
  if (by === "week") {
    const dt = new Date(y, (m || 1) - 1, dd || 1);
    dt.setDate(dt.getDate() - dt.getDay());
    return formatYmd(dt);
  }
  if (by === "relative") {
    const now = new Date();
    const diff = Math.round(
      (Date.UTC(y, (m || 1) - 1, dd || 1) -
        Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) /
        864e5,
    );
    if (diff === 0) return "today";
    if (diff === 1) return "tomorrow";
    if (diff === -1) return "yesterday";
    if (diff > 1 && diff <= 7) return "next7";
    if (diff < -1 && diff >= -7) return "last7";
    if (diff > 7 && diff <= 30) return "next30";
    if (diff < -7 && diff >= -30) return "last30";
  }
  return ymd.slice(0, 7);
}

function dateGroupLabel(key: string, by: DbGroupConfig["by"] = "relative"): string {
  if (REL_GROUP_SPECS[key]) return REL_GROUP_SPECS[key].label;
  if (/^\d{4}$/.test(key)) return key;
  if (/^\d{4}-\d{2}$/.test(key)) {
    const [y, m] = key.split("-").map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: "short", year: "numeric" });
  }
  const formatted = formatDateRangeDisplay(key);
  return by === "week" ? `Week of ${formatted}` : formatted;
}

function targetDateForGroupKey(
  oldRaw: string,
  by: DbGroupConfig["by"] = "relative",
  key: string,
): string {
  const baseRange = parseDateRangeValue(oldRaw);
  const base = baseRange?.start.slice(0, 10) ?? "";
  const time =
    baseRange?.start.length && baseRange.start.length > 10 ? baseRange.start.slice(10) : "";
  const clamp = (y: number, m: number, d: number) =>
    `${y}-${pad2(m)}-${pad2(Math.min(d, new Date(y, m, 0).getDate()))}`;

  let out = key;
  if (REL_GROUP_SPECS[key]) {
    out = addDaysToYmd(formatYmd(new Date()), REL_GROUP_SPECS[key].assignOffset);
  } else if (/^\d{4}$/.test(key)) {
    out = base ? clamp(+key, +base.slice(5, 7), +base.slice(8)) : `${key}-01-01`;
  } else if (/^\d{4}-\d{2}$/.test(key)) {
    out = clamp(+key.slice(0, 4), +key.slice(5), base ? +base.slice(8) : 1);
  } else if (by === "week") {
    const [y, m, d] = key.split("-").map(Number);
    const dt = new Date(y, (m || 1) - 1, d || 1);
    if (base) {
      const [byy, bm, bd] = base.split("-").map(Number);
      dt.setDate(dt.getDate() + new Date(byy, (bm || 1) - 1, bd || 1).getDay());
    }
    out = formatYmd(dt);
  }
  return out + time;
}

function compareGroupOrd(
  a: string | number | null,
  b: string | number | null,
  desc: boolean,
): number {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  const c =
    typeof a === "number" && typeof b === "number" ? a - b : collator.compare(String(a), String(b));
  return desc ? -c : c;
}

export function getRowGroupKeys(
  doc: ModusDatabaseDoc,
  row: DbRow,
  prop: DbProperty,
  cfg: DbGroupConfig = {},
  formulaCache?: Map<string, FxValue>,
  externalDbs?: DbExternalDbMap,
): string[] {
  const val = getRowPropValue(doc, row, prop, formulaCache, undefined, externalDbs);
  if (prop.type === "relation") {
    const rels = getRelationRows(doc, row, prop, externalDbs);
    if (rels.length > 0) return rels.map((r) => r.id);
    if (Array.isArray(val) && val.length > 0) return val.map(String);
    return [""];
  }
  if (prop.type === "status" && cfg.by === "group") {
    const opt = getPropOption(prop, val);
    return [opt ? `g:${opt.group ?? "todo"}` : ""];
  }
  const kind = getFilterOpKindForProp(doc, prop, formulaCache, externalDbs);
  switch (kind) {
    case "option":
      return [getPropOption(prop, val) ? String(val) : ""];
    case "multi": {
      const ids = Array.isArray(val) ? val.map(String).filter(Boolean) : [];
      if (DB_PERSON_PROPS.has(prop.type)) return ids.length ? ids : [""];
      const validIds = ids.filter((id) => Boolean(getPropOption(prop, id)));
      return validIds.length ? validIds : [""];
    }
    case "checkbox":
      return [val ? "1" : "0"];
    case "date": {
      const range = parseDateRangeValue(val);
      const ymd =
        range?.start.slice(0, 10) ??
        (typeof val === "string" && /^\d{4}-\d{2}-\d{2}/.test(val) ? val.slice(0, 10) : "");
      return [ymd ? dateGroupKeyFromYmd(ymd, cfg.by ?? "relative") : ""];
    }
    case "number": {
      const num =
        typeof val === "number"
          ? val
          : val == null || val === "" || typeof val === "boolean"
            ? null
            : Number(val);
      if (num == null || !Number.isFinite(num)) return [""];
      const step = cfg.step && cfg.step > 0 ? cfg.step : 0;
      const bucket = step ? Number((Math.floor(num / step) * step).toPrecision(12)) : num;
      return [String(bucket)];
    }
    default: {
      const text = getPropDisplayText(doc, row, prop, formulaCache, externalDbs).trim();
      if (!text) return [""];
      return [cfg.by === "alpha" ? Array.from(text)[0].toUpperCase() : text];
    }
  }
}

function buildGroupMeta(
  doc: ModusDatabaseDoc,
  prop: DbProperty,
  cfg: DbGroupConfig,
  key: string,
  externalDbs?: DbExternalDbMap,
): Omit<DbGroupBucket, "rows"> {
  if (key === "") {
    return { key: "", label: `No ${prop.name}`, ord: null, empty: true };
  }
  if (prop.type === "relation") {
    const targetDoc = getRelationTargetDoc(doc, prop, externalDbs);
    const linked = targetDoc?.rows.find((r) => r.id === key);
    const label = linked ? linked.title || "Untitled" : key;
    return { key, label, ord: label, named: true };
  }
  if (prop.type === "status" && cfg.by === "group") {
    const grp = key.slice(2) as DbStatusGroup;
    const label = DB_STATUS_GROUP_LABELS[grp] ?? grp;
    const colorMap: Record<DbStatusGroup, DbOptionColor> = {
      todo: "default",
      doing: "blue",
      done: "green",
    };
    return {
      key,
      label,
      option: { id: key, name: label, color: colorMap[grp] ?? "default", group: grp },
      ord: ["todo", "doing", "done"].indexOf(grp),
      named: true,
    };
  }
  const kind = getFilterOpKindForProp(doc, prop, undefined, externalDbs);
  if (kind === "option" || kind === "multi") {
    if (DB_PERSON_PROPS.has(prop.type)) {
      const person = doc.people?.find((p) => p.id === key);
      const label = person?.name ?? key;
      return {
        key,
        label,
        option: { id: key, name: label, color: person?.color ?? "blue" },
        ord: label,
        named: true,
      };
    }
    const opt = getPropOption(prop, key);
    const idx = (prop.options ?? []).findIndex((o) => o.id === key);
    return {
      key,
      label: opt?.name ?? key,
      option: opt ?? undefined,
      ord: idx < 0 ? 9999 : idx,
      named: true,
    };
  }
  if (kind === "checkbox") {
    return { key, label: key === "1" ? "Checked" : "Unchecked", ord: key === "1" ? 0 : 1 };
  }
  if (kind === "date") {
    const by = cfg.by ?? "relative";
    return {
      key,
      label: dateGroupLabel(key, by),
      ord: REL_GROUP_SPECS[key]
        ? addDaysToYmd(formatYmd(new Date()), REL_GROUP_SPECS[key].sortOffset)
        : key,
    };
  }
  if (kind === "number") {
    const num = Number(key);
    const step = cfg.step && cfg.step > 0 ? cfg.step : 0;
    return {
      key,
      label: step
        ? `${formatNumberDisplay(num, prop.format)} – ${formatNumberDisplay(Number((num + step).toPrecision(12)), prop.format)}`
        : formatNumberDisplay(num, prop.format),
      ord: num,
    };
  }
  return { key, label: key, ord: key };
}

export function buildDbGroups(
  doc: ModusDatabaseDoc,
  prop: DbProperty,
  cfg: DbGroupConfig = {},
  rows: DbRow[],
  options: {
    includeEmptyBucket?: boolean;
    emptyFirst?: boolean;
    formulaCache?: Map<string, FxValue>;
    externalDbs?: DbExternalDbMap;
  } = {},
): DbGroupBucket[] {
  const map = new Map<string, DbGroupBucket>();
  const ensure = (key: string) => {
    let bucket = map.get(key);
    if (!bucket) {
      bucket = { ...buildGroupMeta(doc, prop, cfg, key, options.externalDbs), rows: [] };
      map.set(key, bucket);
    }
    return bucket;
  };

  const kind = getFilterOpKindForProp(doc, prop, options.formulaCache, options.externalDbs);
  if (prop.type === "status" && cfg.by === "group") {
    ensure("g:todo");
    ensure("g:doing");
    ensure("g:done");
  } else if (prop.type !== "relation" && (kind === "option" || kind === "multi")) {
    if (DB_PERSON_PROPS.has(prop.type)) {
      for (const p of doc.people ?? []) ensure(p.id);
    } else {
      for (const o of prop.options ?? []) ensure(o.id);
    }
  }
  if (kind === "checkbox") {
    ensure("1");
    ensure("0");
  } else if (options.includeEmptyBucket) {
    ensure("");
  }

  for (const r of rows) {
    for (const k of getRowGroupKeys(doc, r, prop, cfg, options.formulaCache, options.externalDbs)) {
      ensure(k).rows.push(r);
    }
  }

  const list = Array.from(map.values()).filter((g) => !g.empty);
  if (cfg.sort === "asc" || cfg.sort === "desc") {
    list.sort((a, b) =>
      compareGroupOrd(a.named ? a.label : a.ord, b.named ? b.label : b.ord, cfg.sort === "desc"),
    );
  } else {
    list.sort((a, b) => compareGroupOrd(a.ord, b.ord, false));
  }
  const empty = map.get("");
  if (empty) {
    if (options.emptyFirst) list.unshift(empty);
    else list.push(empty);
  }
  const hiddenSet = new Set(cfg.hidden ?? []);
  return list.filter((g) => !hiddenSet.has(g.key) && !(cfg.hideEmpty && g.rows.length === 0));
}

export function getGroupValueForDrop(
  doc: ModusDatabaseDoc,
  row: DbRow,
  prop: DbProperty,
  cfg: DbGroupConfig = {},
  targetKey: string | undefined,
  fromKey?: string,
  externalDbs?: DbExternalDbMap,
): DbPropValue | undefined {
  if (targetKey === undefined || targetKey === fromKey || DB_READONLY_PROPS.has(prop.type)) {
    return undefined;
  }
  const kind = getFilterOpKindForProp(doc, prop, undefined, externalDbs);
  const cur = getRowPropValue(doc, row, prop, undefined, undefined, externalDbs);

  if (kind === "multi" || prop.type === "relation") {
    if (!targetKey) return [];
    const ids = (Array.isArray(cur) ? cur.map(String) : []).filter((id) => id !== fromKey);
    return ids.includes(targetKey) ? ids : [...ids, targetKey];
  }
  if (getRowGroupKeys(doc, row, prop, cfg, undefined, externalDbs).includes(targetKey)) {
    return undefined;
  }
  if (prop.type === "status" && cfg.by === "group") {
    if (!targetKey) return "";
    const groupKey = targetKey.slice(2) as DbStatusGroup;
    const match = prop.options?.find((o) => (o.group ?? "todo") === groupKey);
    return match?.id;
  }
  switch (kind) {
    case "option":
      return targetKey || "";
    case "checkbox":
      return targetKey === "1";
    case "date": {
      if (prop.type !== "date") return undefined;
      if (!targetKey) return "";
      const oldStr = typeof cur === "string" ? cur : "";
      const r = parseDateRangeValue(oldStr);
      const start = targetDateForGroupKey(oldStr, cfg.by ?? "relative", targetKey);
      if (r && r.end) {
        const delta = Math.round(
          (new Date(start.slice(0, 10)).getTime() - new Date(r.start.slice(0, 10)).getTime()) /
            864e5,
        );
        return `${addDaysToYmd(r.start, delta)}/${addDaysToYmd(r.end, delta)}`;
      }
      return start;
    }
    case "number":
      return targetKey === "" ? null : Number(targetKey);
    default:
      if (!GROUP_TEXT_WRITABLE.has(prop.type) || (targetKey && cfg.by === "alpha"))
        return undefined;
      return targetKey;
  }
}

export function getGroupPresetForNewRow(
  doc: ModusDatabaseDoc,
  view: DbView,
  gKey?: string,
  sKey?: string,
  externalDbs?: DbExternalDbMap,
): Record<string, DbPropValue> {
  const preset: Record<string, DbPropValue> = {};
  const pairs: Array<[string | undefined, DbGroupConfig | undefined, string | undefined]> = [
    [view.group, view.groupCfg ?? (view.groupByStatusGroup ? { by: "group" } : undefined), gKey],
    [view.subGroup, view.subGroupCfg, sKey],
  ];
  const dummyRow: DbRow = {
    id: "__new__",
    title: "",
    props: {},
    body: "",
    createdAt: "",
    updatedAt: "",
  };
  for (const [propId, cfg, key] of pairs) {
    if (!propId || !key) continue;
    const prop = doc.props.find((p) => p.id === propId);
    if (!prop || prop.type === "title") continue;
    const val = getGroupValueForDrop(doc, dummyRow, prop, cfg ?? {}, key, undefined, externalDbs);
    if (val !== undefined && val !== null && val !== false && val !== "") {
      preset[prop.id] = val;
    }
  }
  return preset;
}

// ===================================================================
// Sub-items & Timeline Dependencies
// ===================================================================

export interface SubitemTree {
  parentProp: DbProperty;
  childrenProp: DbProperty;
  up: Map<string, string>;
  kids: Map<string, DbRow[]>;
}

export function buildSubitemTree(doc: ModusDatabaseDoc): SubitemTree | null {
  if (!doc.subitems) return null;
  const parentProp = doc.props.find(
    (p) => p.id === doc.subitems?.parentProp && p.type === "relation",
  );
  const childrenProp = doc.props.find(
    (p) => p.id === doc.subitems?.childrenProp && p.type === "relation",
  );
  if (!parentProp || !childrenProp || parentProp.id === childrenProp.id) return null;

  const liveRows = getLiveRows(doc);
  const liveIds = new Set(liveRows.map((r) => r.id));
  const up = new Map<string, string>();
  const kids = new Map<string, DbRow[]>();

  for (const r of liveRows) {
    const raw = r.props[parentProp.id];
    const pid = Array.isArray(raw)
      ? raw.find((x) => typeof x === "string" && x !== r.id && liveIds.has(x))
      : undefined;
    if (typeof pid === "string") up.set(r.id, pid);
  }
  // Break cycles
  for (const r of liveRows) {
    const seen = new Set([r.id]);
    for (let cur = up.get(r.id); cur; cur = up.get(cur)) {
      if (seen.has(cur)) {
        up.delete(r.id);
        break;
      }
      seen.add(cur);
    }
  }
  for (const r of liveRows) {
    const pid = up.get(r.id);
    if (!pid) continue;
    const list = kids.get(pid) ?? [];
    list.push(r);
    kids.set(pid, list);
  }
  return { parentProp, childrenProp, up, kids };
}

export function getSubAncestors(tree: SubitemTree, rowId: string): string[] {
  const out: string[] = [];
  for (let u = tree.up.get(rowId); u && !out.includes(u); u = tree.up.get(u)) {
    out.push(u);
  }
  return out;
}

export function getSubDescendants(tree: SubitemTree, rowId: string): Set<string> {
  const out = new Set<string>();
  const walk = (id: string) => {
    for (const k of tree.kids.get(id) ?? []) {
      if (!out.has(k.id)) {
        out.add(k.id);
        walk(k.id);
      }
    }
  };
  walk(rowId);
  return out;
}

export interface SubitemSequenceItem {
  type: "row" | "add";
  row?: DbRow;
  parentId?: string;
  depth: number;
  kidsCount: number;
  open: boolean;
  ghost: boolean;
}

export function buildSubitemSequence(
  doc: ModusDatabaseDoc,
  view: DbView,
  rows: DbRow[],
  options: {
    expandAll?: boolean;
    allowGhostParents?: boolean;
    includeAddRow?: boolean;
    searchActive?: boolean;
  } = {},
): SubitemSequenceItem[] {
  const tree = view.subMode === "parents" || view.subMode === "flat" ? null : buildSubitemTree(doc);
  if (!tree) {
    return rows.map((row) => ({
      type: "row",
      row,
      depth: 0,
      kidsCount: 0,
      open: false,
      ghost: false,
    }));
  }

  const rowById = new Map(getLiveRows(doc).map((r) => [r.id, r]));
  const inSet = new Set(rows.map((r) => r.id));
  const ord = new Map(rows.map((r, i) => [r.id, i]));
  const ghosts = new Set<string>();

  if (options.allowGhostParents !== false) {
    rows.forEach((r, i) => {
      for (let u = tree.up.get(r.id); u && !inSet.has(u); u = tree.up.get(u)) {
        if (!rowById.has(u)) break;
        ghosts.add(u);
        if (!ord.has(u)) ord.set(u, i - 0.5);
      }
    });
  }

  const shown = (id: string) => inSet.has(id) || ghosts.has(id);
  const byOrd = (a: DbRow, b: DbRow) => (ord.get(a.id) ?? 0) - (ord.get(b.id) ?? 0);
  const openSet = new Set(view.subOpen ?? []);
  const forceOpen = Boolean(options.expandAll || options.searchActive);
  const out: SubitemSequenceItem[] = [];

  const walk = (r: DbRow, depth: number, seen: Set<string>) => {
    const ghost = ghosts.has(r.id);
    const kids = (tree.kids.get(r.id) ?? [])
      .filter((k) => shown(k.id) && !seen.has(k.id))
      .toSorted(byOrd);
    const open =
      kids.length > 0
        ? forceOpen || ghost || openSet.has(r.id)
        : Boolean(options.includeAddRow && !ghost && openSet.has(r.id));

    out.push({ type: "row", row: r, depth, kidsCount: kids.length, open, ghost });
    if (!open) return;

    const nextSeen = new Set(seen);
    nextSeen.add(r.id);
    for (const k of kids) walk(k, depth + 1, nextSeen);
    if (options.includeAddRow && !ghost) {
      out.push({
        type: "add",
        parentId: r.id,
        depth: depth + 1,
        kidsCount: 0,
        open: false,
        ghost: false,
      });
    }
  };

  const roots = [
    ...rows.filter((r) => !shown(tree.up.get(r.id) ?? "")),
    ...Array.from(ghosts)
      .filter((id) => !shown(tree.up.get(id) ?? ""))
      .map((id) => rowById.get(id))
      .filter((r): r is DbRow => Boolean(r)),
  ].toSorted(byOrd);

  for (const root of roots) walk(root, 0, new Set());
  return out;
}

export function depReaches(
  doc: ModusDatabaseDoc,
  blockingPropId: string,
  fromId: string,
  targetId: string,
): boolean {
  const byId = new Map(getLiveRows(doc).map((r) => [r.id, r]));
  const seen = new Set<string>([fromId]);
  const queue = [fromId];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    const row = byId.get(cur);
    if (!row) continue;
    const raw = row.props[blockingPropId];
    const nextIds = Array.isArray(raw) ? raw.map(String) : [];
    for (const nid of nextIds) {
      if (nid === targetId) return true;
      if (!seen.has(nid)) {
        seen.add(nid);
        queue.push(nid);
      }
    }
  }
  return false;
}

export function getRowBlockers(doc: ModusDatabaseDoc, row: DbRow): DbRow[] {
  if (!doc.deps || row.isTemplate) return [];
  const rowById = new Map(getLiveRows(doc).map((r) => [r.id, r]));
  const doneProp =
    doc.props.find((p) => p.type === "status") ?? doc.props.find((p) => p.type === "checkbox");
  const raw = row.props[doc.deps.blockedByProp];
  if (!Array.isArray(raw)) return [];
  return raw
    .map((id) => rowById.get(String(id)))
    .filter((r): r is DbRow => Boolean(r))
    .filter((r) => !isRowDone(doc, r, doneProp));
}

function isWorkdayYmd(ymd: string): boolean {
  const [y, m, d] = ymd.split("-").map(Number);
  const dow = new Date(y, (m || 1) - 1, d || 1).getDay();
  return dow !== 0 && dow !== 6;
}

function nextWorkdayYmd(ymd: string): string {
  let cur = addDaysToYmd(ymd, 1);
  for (let i = 0; i < 7 && !isWorkdayYmd(cur); i++) cur = addDaysToYmd(cur, 1);
  return cur;
}

export function applyCascadeDependencyShifts(
  doc: ModusDatabaseDoc,
  seedRowIds: string[],
  datePropId: string,
  endPropId?: string,
): { nextDoc: ModusDatabaseDoc; shiftedCount: number } {
  if (!doc.deps || doc.deps.shift === "none" || !datePropId) {
    return { nextDoc: doc, shiftedCount: 0 };
  }
  const deps = doc.deps;
  const rows = doc.rows.map((r) => ({ ...r, props: { ...r.props } }));
  const byId = new Map(rows.filter((r) => !r.isTemplate).map((r) => [r.id, r]));

  const readSpan = (row: DbRow): { start: string; end: string } | null => {
    const startRange = parseDateRangeValue(row.props[datePropId]);
    if (!startRange) return null;
    if (endPropId && endPropId !== datePropId) {
      const endRange = parseDateRangeValue(row.props[endPropId]);
      const endStr = (endRange?.end || endRange?.start || startRange.end || startRange.start).slice(
        0,
        10,
      );
      const startStr = startRange.start.slice(0, 10);
      return endStr < startStr
        ? { start: endStr, end: startStr }
        : { start: startStr, end: endStr };
    }
    return {
      start: startRange.start.slice(0, 10),
      end: (startRange.end || startRange.start).slice(0, 10),
    };
  };

  const writeSpan = (row: DbRow, startYmd: string, endYmd: string) => {
    if (endPropId && endPropId !== datePropId) {
      row.props[datePropId] = startYmd;
      row.props[endPropId] = endYmd;
    } else {
      row.props[datePropId] = startYmd === endYmd ? startYmd : `${startYmd}/${endYmd}`;
    }
  };

  const dayDiff = (a: string, b: string) =>
    Math.round(
      (Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10)) -
        Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10))) /
        864e5,
    );

  const queue = Array.from(new Set(seedRowIds));
  const visited = new Set<string>();
  let shiftedCount = 0;

  while (queue.length > 0) {
    const predId = queue.shift()!;
    if (visited.has(predId)) continue;
    visited.add(predId);
    const pred = byId.get(predId);
    if (!pred) continue;
    const predSpan = readSpan(pred);
    if (!predSpan) continue;
    const succIds = Array.isArray(pred.props[deps.blockingProp])
      ? (pred.props[deps.blockingProp] as string[])
      : [];
    for (const succId of succIds) {
      const succ = byId.get(succId);
      if (!succ) continue;
      const succSpan = readSpan(succ);
      if (!succSpan) continue;
      if (succSpan.start > predSpan.end) continue;

      const nextStart = deps.weekends
        ? nextWorkdayYmd(predSpan.end)
        : addDaysToYmd(predSpan.end, 1);
      const lenDays = Math.max(0, dayDiff(succSpan.end, succSpan.start));
      let nextEnd = addDaysToYmd(nextStart, lenDays);
      if (deps.weekends) {
        let workCount = 0;
        for (let i = 1; i <= lenDays; i++) {
          if (isWorkdayYmd(addDaysToYmd(succSpan.start, i))) workCount++;
        }
        nextEnd = nextStart;
        while (workCount > 0) {
          nextEnd = addDaysToYmd(nextEnd, 1);
          if (isWorkdayYmd(nextEnd)) workCount--;
        }
      }
      writeSpan(succ, nextStart, nextEnd);
      succ.updatedAt = new Date().toISOString();
      shiftedCount++;
      queue.push(succId);
    }
  }

  return shiftedCount > 0
    ? { nextDoc: { ...doc, rows }, shiftedCount }
    : { nextDoc: doc, shiftedCount: 0 };
}

export function enableDatabaseHierarchyFeature(
  doc: ModusDatabaseDoc,
  kind: "subitems" | "deps",
  existingParentRelId?: string,
): ModusDatabaseDoc {
  let nextDoc = doc;
  const pick = existingParentRelId
    ? doc.props.find((p) => p.id === existingParentRelId && p.type === "relation")
    : undefined;

  let propA = pick;
  let propB = propA?.pairPropId
    ? doc.props.find((p) => p.id === propA?.pairPropId && p.type === "relation")
    : undefined;

  if (propA && !propB) {
    nextDoc = pairSelfRelationProperty(nextDoc, propA.id);
    propA = nextDoc.props.find((p) => p.id === propA?.id);
    propB = nextDoc.props.find((p) => p.id === propA?.pairPropId);
  }

  if (!propA || !propB) {
    const names = kind === "subitems" ? ["Parent item", "Sub-items"] : ["Blocked by", "Blocking"];
    const aId = makeDbUid("p");
    const bId = makeDbUid("p");
    propA = {
      id: aId,
      name: names[0],
      type: "relation",
      targetDbPath: SELF_DB_TARGET,
      pairPropId: bId,
    };
    propB = {
      id: bId,
      name: names[1],
      type: "relation",
      targetDbPath: SELF_DB_TARGET,
      pairPropId: aId,
    };
    nextDoc = {
      ...nextDoc,
      props: [...nextDoc.props, propA, propB],
      views: nextDoc.views.map((v) => ({
        ...v,
        order: [...v.order, aId, bId],
        hidden: kind === "subitems" ? Array.from(new Set([...v.hidden, aId, bId])) : v.hidden,
      })),
    };
  }

  if (kind === "subitems") {
    return {
      ...nextDoc,
      subitems: { parentProp: propA.id, childrenProp: propB.id },
    };
  }
  const deps: DbDepsConfig = {
    blockedByProp: propA.id,
    blockingProp: propB.id,
    shift: "overlap",
    weekends: false,
  };
  return { ...nextDoc, deps };
}

export function disableDatabaseHierarchyFeature(
  doc: ModusDatabaseDoc,
  kind: "subitems" | "deps",
  removeProps = false,
): ModusDatabaseDoc {
  const ids =
    kind === "subitems" && doc.subitems
      ? [doc.subitems.parentProp, doc.subitems.childrenProp]
      : kind === "deps" && doc.deps
        ? [doc.deps.blockedByProp, doc.deps.blockingProp]
        : [];
  let next: ModusDatabaseDoc = { ...doc };
  if (kind === "subitems") {
    delete next.subitems;
    next.views = next.views.map((v) => {
      const copy = { ...v };
      delete copy.subMode;
      delete copy.subOpen;
      return copy;
    });
  } else {
    delete next.deps;
  }
  if (removeProps) {
    for (const id of ids) next = deleteDatabaseProperty(next, id);
  }
  return next;
}

// ===================================================================
// Self & Cross-DB Relation Two-Way Sync
// ===================================================================

export function pairSelfRelationProperty(doc: ModusDatabaseDoc, propId: string): ModusDatabaseDoc {
  const src = doc.props.find((p) => p.id === propId && p.type === "relation");
  if (!src) return doc;
  if (src.pairPropId && doc.props.some((p) => p.id === src.pairPropId)) return doc;
  const pairId = makeDbUid("p");
  const pairName = `${src.name} (reverse)`;
  const pairProp: DbProperty = {
    id: pairId,
    name: pairName,
    type: "relation",
    targetDbPath: SELF_DB_TARGET,
    pairPropId: src.id,
  };

  const nextProps = [
    ...doc.props.map((p) =>
      p.id === src.id ? { ...p, targetDbPath: SELF_DB_TARGET, pairPropId: pairId } : p,
    ),
    pairProp,
  ];
  const nextRows = doc.rows.map((r) => ({ ...r, props: { ...r.props } }));
  const byId = new Map(nextRows.map((r) => [r.id, r]));

  for (const r of nextRows) {
    const linked = Array.isArray(r.props[src.id]) ? (r.props[src.id] as string[]) : [];
    for (const targetId of linked) {
      const targetRow = byId.get(targetId);
      if (!targetRow) continue;
      const cur = Array.isArray(targetRow.props[pairId])
        ? (targetRow.props[pairId] as string[])
        : [];
      if (!cur.includes(r.id)) targetRow.props[pairId] = [...cur, r.id];
    }
  }

  return {
    ...doc,
    props: nextProps,
    rows: nextRows,
    views: doc.views.map((v) => ({ ...v, order: [...v.order, pairId] })),
  };
}

export function applySelfRelationEdit(
  doc: ModusDatabaseDoc,
  rowId: string,
  propId: string,
  nextIdsRaw: string[],
): ModusDatabaseDoc {
  const prop = doc.props.find((p) => p.id === propId && p.type === "relation");
  if (!prop) return doc;
  const liveIds = new Set(getLiveRows(doc).map((r) => r.id));
  const row = doc.rows.find((r) => r.id === rowId);
  if (!row) return doc;

  let nextIds = Array.from(new Set(nextIdsRaw.filter((id) => id !== rowId && liveIds.has(id))));

  // Hierarchy cycle/single-parent guards for subitems & deps
  const tree = buildSubitemTree(doc);
  if (tree && prop.id === tree.parentProp.id) {
    const desc = getSubDescendants(tree, rowId);
    nextIds = nextIds.filter((id) => !desc.has(id)).slice(-1);
  } else if (tree && prop.id === tree.childrenProp.id) {
    const ban = new Set([rowId, ...getSubAncestors(tree, rowId)]);
    nextIds = nextIds.filter((id) => !ban.has(id));
  } else if (
    doc.deps &&
    (prop.id === doc.deps.blockedByProp || prop.id === doc.deps.blockingProp)
  ) {
    const blockingId = doc.deps.blockingProp;
    nextIds = nextIds.filter((id) =>
      prop.id === doc.deps?.blockedByProp
        ? !depReaches(doc, blockingId, rowId, id)
        : !depReaches(doc, blockingId, id, rowId),
    );
  }

  const oldIds = Array.isArray(row.props[propId]) ? (row.props[propId] as string[]) : [];
  const pairProp = prop.pairPropId
    ? doc.props.find((p) => p.id === prop.pairPropId && p.type === "relation")
    : undefined;

  let nextRows = doc.rows.map((r) => {
    const props = { ...r.props };
    if (r.id === rowId) {
      if (nextIds.length > 0) props[propId] = nextIds;
      else delete props[propId];
      return { ...r, props, updatedAt: new Date().toISOString() };
    }
    if (pairProp) {
      const cur = Array.isArray(props[pairProp.id]) ? (props[pairProp.id] as string[]) : [];
      if (nextIds.includes(r.id) && !cur.includes(rowId)) {
        props[pairProp.id] = [...cur, rowId];
        return { ...r, props };
      }
      if (!nextIds.includes(r.id) && oldIds.includes(r.id)) {
        const filtered = cur.filter((x) => x !== rowId);
        if (filtered.length > 0) props[pairProp.id] = filtered;
        else delete props[pairProp.id];
        return { ...r, props };
      }
    }
    return r;
  });

  // Single-parent cleanup if setting children directly
  if (tree && prop.id === tree.childrenProp.id) {
    const addedKids = new Set(nextIds.filter((id) => !oldIds.includes(id)));
    if (addedKids.size > 0) {
      nextRows = nextRows.map((r) => {
        if (r.id === rowId) return r;
        const kids = Array.isArray(r.props[tree.childrenProp.id])
          ? (r.props[tree.childrenProp.id] as string[]).filter((id) => !addedKids.has(id))
          : null;
        if (!kids) return r;
        const props = { ...r.props };
        if (kids.length > 0) props[tree.childrenProp.id] = kids;
        else delete props[tree.childrenProp.id];
        return { ...r, props };
      });
    }
  }

  return { ...doc, rows: nextRows };
}

// ===================================================================
// Row Templates & Duplication
// ===================================================================

export function duplicateRowInDoc(
  doc: ModusDatabaseDoc,
  rowId: string,
): { nextDoc: ModusDatabaseDoc; row: DbRow | null } {
  const src = doc.rows.find((r) => r.id === rowId);
  if (!src) return { nextDoc: doc, row: null };
  const now = new Date().toISOString();
  const nextProps = doc.props.map((p) => ({ ...p }));
  const rowProps: Record<string, DbPropValue> = {};

  for (const [k, v] of Object.entries(src.props)) {
    const propDef = nextProps.find((p) => p.id === k);
    if (!propDef || propDef.type === "unique_id") continue;
    rowProps[k] = Array.isArray(v) ? (JSON.parse(JSON.stringify(v)) as DbPropValue) : v;
  }
  if (!src.isTemplate) {
    for (const p of nextProps) {
      if (p.type === "unique_id") {
        const seq = p.next ?? 1;
        rowProps[p.id] = seq;
        p.next = seq + 1;
      }
    }
  }

  const copy: DbRow = {
    ...src,
    id: makeDbUid("row"),
    title: src.title ? `${src.title} (copy)` : "",
    props: rowProps,
    createdAt: now,
    updatedAt: now,
  };
  const idx = doc.rows.findIndex((r) => r.id === rowId);
  const rows = [...doc.rows.slice(0, idx + 1), copy, ...doc.rows.slice(idx + 1)];
  return { nextDoc: { ...doc, props: nextProps, rows }, row: copy };
}

export function applyTemplateToExistingRow(
  doc: ModusDatabaseDoc,
  rowId: string,
  templateId: string,
): ModusDatabaseDoc {
  const tpl = doc.rows.find((r) => r.id === templateId && r.isTemplate);
  if (!tpl) return doc;
  const now = new Date().toISOString();
  return {
    ...doc,
    rows: doc.rows.map((r) => {
      if (r.id !== rowId) return r;
      const nextProps = { ...r.props };
      for (const [k, v] of Object.entries(tpl.props)) {
        if (nextProps[k] != null) continue;
        const p = doc.props.find((x) => x.id === k);
        if (p && DB_READONLY_PROPS.has(p.type)) continue;
        nextProps[k] = Array.isArray(v) ? (JSON.parse(JSON.stringify(v)) as DbPropValue) : v;
      }
      return {
        ...r,
        icon: r.icon || tpl.icon,
        cover: r.cover || tpl.cover,
        coverPos: r.coverPos ?? tpl.coverPos,
        body: r.body.trim() ? r.body : tpl.body,
        props: nextProps,
        updatedAt: now,
      };
    }),
  };
}

// ===================================================================
// Smart CSV Merge / Upsert & Markdown / HTML Export
// ===================================================================

export interface CsvMergePlan {
  headers: string[];
  bodyRows: string[][];
  colMappings: Array<{ colIndex: number; header: string; targetPropId: string; sample: string }>;
  mode: "append" | "upsert";
  keyPropId: string;
  addCount: number;
  updateCount: number;
  newPropsCount: number;
  skippedCount: number;
}

export function buildCsvMergePlan(
  doc: ModusDatabaseDoc,
  csvText: string,
  prevMappings?: string[],
  mode: "append" | "upsert" = "upsert",
  keyPropId = "title",
): CsvMergePlan | null {
  const table = parseCsvLines(csvText);
  if (table.length < 2) return null;
  const [headers, ...bodyRows] = table;
  const editableTargets = doc.props.filter(
    (p) => p.type === "title" || !DB_READONLY_PROPS.has(p.type),
  );

  const map: string[] = prevMappings ? [...prevMappings] : [];
  if (!prevMappings) {
    const used = new Set<string>();
    headers.forEach((h, i) => {
      const clean = h.trim().toLowerCase();
      const match = editableTargets.find(
        (p) => !used.has(p.id) && p.name.trim().toLowerCase() === clean,
      );
      if (match) {
        map[i] = match.id;
        used.add(match.id);
      } else {
        map[i] = "";
      }
    });
    if (!used.has("title")) {
      const idx = headers.findIndex(
        (h, i) => !map[i] && /^(name|title|이름|제목)$/i.test(h.trim()),
      );
      if (idx >= 0) {
        map[idx] = "title";
        used.add("title");
      }
    }
    headers.forEach((h, i) => {
      if (!map[i]) map[i] = h.trim() ? "+" : "";
    });
  }

  const keyChoices = Array.from(new Set(map.filter((m) => m && m !== "+")))
    .map((id) => doc.props.find((p) => p.id === id))
    .filter((p): p is DbProperty => Boolean(p));

  const kp =
    mode === "upsert" ? (keyChoices.find((p) => p.id === keyPropId) ?? keyChoices[0]) : undefined;
  const kc = kp ? map.lastIndexOf(kp.id) : -1;

  const normalizeKey = (p: DbProperty, raw: string) => {
    const clean = raw.trim();
    if (!clean) return "";
    if (p.type === "number") {
      const n = parseFloat(clean.replace(/[,$₹₩%\s]/g, ""));
      return Number.isFinite(n) ? String(n) : clean.toLowerCase();
    }
    if (p.type === "date") {
      return parseLooseDateRangeString(clean) || clean;
    }
    return clean.toLowerCase();
  };

  const rowKey = (r: DbRow, p: DbProperty) => {
    const v = getRowPropValue(doc, r, p);
    if (p.type === "number") return v == null || v === "" ? "" : String(v);
    if (p.type === "date") return typeof v === "string" ? v : "";
    return getPropDisplayText(doc, r, p).trim().toLowerCase();
  };

  const seen = new Set(
    kp
      ? getLiveRows(doc)
          .map((r) => rowKey(r, kp))
          .filter(Boolean)
      : [],
  );
  let addCount = 0;
  let updateCount = 0;
  for (const row of bodyRows) {
    const k = kp && kc >= 0 ? normalizeKey(kp, row[kc] ?? "") : "";
    if (k && seen.has(k)) updateCount++;
    else {
      addCount++;
      if (k) seen.add(k);
    }
  }

  return {
    headers,
    bodyRows,
    colMappings: headers.map((header, i) => ({
      colIndex: i,
      header: header.trim() || `Column ${i + 1}`,
      targetPropId: map[i] ?? "",
      sample: bodyRows.map((r) => (r[i] ?? "").trim()).find(Boolean) ?? "",
    })),
    mode,
    keyPropId: kp?.id ?? keyPropId,
    addCount,
    updateCount,
    newPropsCount: map.filter((m) => m === "+").length,
    skippedCount: map.filter((m) => !m).length,
  };
}

export function applyCsvMergePlan(
  doc: ModusDatabaseDoc,
  plan: CsvMergePlan,
): { nextDoc: ModusDatabaseDoc; added: number; updated: number } {
  const nextProps = doc.props.map((p) => ({
    ...p,
    ...(p.options ? { options: p.options.map((o) => ({ ...o })) } : {}),
  }));

  const resolvedCols: Array<DbProperty | null> = plan.colMappings.map((col) => {
    if (!col.targetPropId) return null;
    if (col.targetPropId !== "+") {
      return nextProps.find((p) => p.id === col.targetPropId) ?? null;
    }
    const samples = plan.bodyRows.map((r) => r[col.colIndex] ?? "");
    const created = createPropertyDefinition(inferColumnPropType(samples), col.header);
    nextProps.push(created);
    return created;
  });

  const kp = plan.mode === "upsert" ? nextProps.find((p) => p.id === plan.keyPropId) : undefined;
  const kc = kp ? plan.colMappings.findLastIndex((c) => c.targetPropId === kp.id) : -1;

  const rowKey = (r: DbRow, p: DbProperty) => getPropDisplayText(doc, r, p).trim().toLowerCase();
  const nextRows = doc.rows.map((r) => ({ ...r, props: { ...r.props } }));
  const rowIndex = new Map<string, DbRow>();
  if (kp) {
    for (const r of nextRows) {
      if (r.isTemplate) continue;
      const k = rowKey(r, kp);
      if (k && !rowIndex.has(k)) rowIndex.set(k, r);
    }
  }

  let added = 0;
  let updated = 0;
  const now = new Date().toISOString();

  for (const cells of plan.bodyRows) {
    const keyVal = kp && kc >= 0 ? (cells[kc] ?? "").trim().toLowerCase() : "";
    let targetRow = keyVal ? rowIndex.get(keyVal) : undefined;
    if (targetRow) {
      updated++;
    } else {
      const uidProps: Record<string, DbPropValue> = {};
      for (const p of nextProps) {
        if (p.type === "unique_id") {
          const seq = p.next ?? 1;
          uidProps[p.id] = seq;
          p.next = seq + 1;
        }
      }
      targetRow = {
        id: makeDbUid("row"),
        title: "",
        props: uidProps,
        body: "",
        createdAt: now,
        updatedAt: now,
      };
      nextRows.push(targetRow);
      if (keyVal) rowIndex.set(keyVal, targetRow);
      added++;
    }

    resolvedCols.forEach((prop, ci) => {
      if (!prop) return;
      const raw = (cells[ci] ?? "").trim();
      if (!raw) return;
      if (prop.type === "title") {
        targetRow!.title = raw;
      } else if (!DB_READONLY_PROPS.has(prop.type)) {
        const val = parseCsvValueForProp(prop, raw);
        if (val !== undefined) targetRow!.props[prop.id] = val;
      }
    });
    targetRow.updatedAt = now;
  }

  const nextDoc = normalizeDatabaseDoc(
    {
      ...doc,
      props: nextProps,
      views: doc.views.map((v) => ({
        ...v,
        order: Array.from(new Set([...v.order, ...nextProps.map((p) => p.id)])),
      })),
      rows: nextRows,
    },
    doc.title,
  );
  return { nextDoc, added, updated };
}

export function exportDatabaseToMarkdown(
  doc: ModusDatabaseDoc,
  view: DbView,
  rows: DbRow[],
  props: DbProperty[],
  externalDbs?: DbExternalDbMap,
): string {
  const cleanProps = props.filter((p) => p.type !== "button");
  const seq = buildSubitemSequence(doc, view, rows, { expandAll: true });
  const esc = (s: string) => s.replace(/\|/g, "\\|").replace(/\n/g, " ");
  const header = `| ${cleanProps.map((p) => esc(p.name)).join(" | ")} |`;
  const sep = `| ${cleanProps.map(() => "---").join(" | ")} |`;
  const body = seq
    .filter(
      (item): item is SubitemSequenceItem & { row: DbRow } =>
        item.type === "row" && Boolean(item.row),
    )
    .map((item) => {
      const cells = cleanProps.map((p) => {
        const prefix =
          p.type === "title" && item.depth > 0 ? `${"  ".repeat(item.depth - 1)}└ ` : "";
        return esc(prefix + getPropDisplayText(doc, item.row, p, undefined, externalDbs));
      });
      return `| ${cells.join(" | ")} |`;
    });
  return [header, sep, ...body].join("\n");
}

export function exportDatabaseToHtml(
  doc: ModusDatabaseDoc,
  view: DbView,
  rows: DbRow[],
  props: DbProperty[],
  externalDbs?: DbExternalDbMap,
): string {
  const cleanProps = props.filter((p) => p.type !== "button");
  const seq = buildSubitemSequence(doc, view, rows, { expandAll: true });
  const escHtml = (s: string) =>
    s.replace(
      /[&<>"]/g,
      (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch] ?? ch,
    );
  const head = cleanProps.map((p) => `<th>${escHtml(p.name)}</th>`).join("");
  const body = seq
    .filter(
      (item): item is SubitemSequenceItem & { row: DbRow } =>
        item.type === "row" && Boolean(item.row),
    )
    .map((item) => {
      const tds = cleanProps
        .map((p) => {
          const prefix =
            p.type === "title" && item.depth > 0
              ? `${"\u00a0\u00a0".repeat(item.depth - 1)}└ `
              : "";
          return `<td>${escHtml(prefix + getPropDisplayText(doc, item.row, p, undefined, externalDbs))}</td>`;
        })
        .join("");
      return `<tr>${tds}</tr>`;
    })
    .join("");
  return `<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
}

// ===================================================================
// Table Cell Range Clipboard (TSV) & Bulk Assignment
// ===================================================================

export function buildCellTsvFromRows(
  doc: ModusDatabaseDoc,
  rows: DbRow[],
  props: DbProperty[],
  externalDbs?: DbExternalDbMap,
): string {
  return rows
    .map((row) =>
      props
        .map((prop) => {
          if (prop.type === "date") {
            const v = getRowPropValue(doc, row, prop, undefined, undefined, externalDbs);
            return typeof v === "string" ? v.replace("/", " → ") : "";
          }
          return getPropDisplayText(doc, row, prop, undefined, externalDbs).replace(
            /[\t\r\n]+/g,
            " ",
          );
        })
        .join("\t"),
    )
    .join("\n");
}

export function applyClipboardTsvToRows(
  doc: ModusDatabaseDoc,
  targetRows: DbRow[],
  targetProps: DbProperty[],
  tsvText: string,
): ModusDatabaseDoc {
  const matrix = tsvText
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .filter((line, idx, arr) => idx < arr.length - 1 || line !== "")
    .map((line) => line.split("\t"));
  if (matrix.length === 0) return doc;

  const rowUpdates = new Map<string, { title?: string; props: Record<string, DbPropValue> }>();
  const nextDocProps = doc.props.map((p) => ({
    ...p,
    ...(p.options ? { options: p.options.map((o) => ({ ...o })) } : {}),
  }));

  const rowById = new Map(doc.rows.map((r) => [r.id, r]));
  const srcH = matrix.length;
  const srcW = Math.max(...matrix.map((r) => r.length));

  targetRows.forEach((row, rIdx) => {
    const srcRow = srcH === 1 ? matrix[0] : matrix[rIdx];
    if (!srcRow) return;
    targetProps.forEach((prop, cIdx) => {
      if (DB_READONLY_PROPS.has(prop.type) || prop.type === "relation" || prop.type === "files") {
        return;
      }
      const rawCell = srcW === 1 ? (srcRow[0] ?? "") : srcRow[cIdx];
      if (rawCell === undefined) return;
      const curState = rowUpdates.get(row.id) ?? {
        props: { ...rowById.get(row.id)?.props },
      };
      const editableProp = nextDocProps.find((p) => p.id === prop.id) ?? prop;
      if (editableProp.type === "title") {
        curState.title = rawCell.replace(/\n/g, " ");
      } else {
        const val = parseCsvValueForProp(editableProp, rawCell);
        if (val === undefined || val === "" || val === false) {
          delete curState.props[prop.id];
        } else {
          curState.props[prop.id] = val;
        }
      }
      rowUpdates.set(row.id, curState);
    });
  });

  if (rowUpdates.size === 0) return doc;
  const now = new Date().toISOString();
  return {
    ...doc,
    props: nextDocProps,
    rows: doc.rows.map((r) => {
      const upd = rowUpdates.get(r.id);
      if (!upd) return r;
      return {
        ...r,
        ...(upd.title !== undefined ? { title: upd.title } : {}),
        props: upd.props,
        updatedAt: now,
      };
    }),
  };
}

// ===================================================================
// Button Property Execution
// ===================================================================

export function interpolateButtonTemplate(
  doc: ModusDatabaseDoc,
  row: DbRow,
  template: string,
  externalDbs?: DbExternalDbMap,
): string {
  return template.replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    if (key.toLowerCase() === "id") return encodeURIComponent(row.id);
    const prop =
      doc.props.find((p) => p.id === key) ??
      doc.props.find((p) => p.name.toLowerCase() === key.toLowerCase());
    if (!prop) return "";
    return encodeURIComponent(getPropDisplayText(doc, row, prop, undefined, externalDbs));
  });
}

export function executeButtonAction(
  doc: ModusDatabaseDoc,
  rowId: string,
  action: DbButtonAction,
  externalDbs?: DbExternalDbMap,
): { nextDoc: ModusDatabaseDoc; openRowId?: string; openUrl?: string } {
  const row = doc.rows.find((r) => r.id === rowId);
  if (!row) return { nextDoc: doc };

  if (action.kind === "open") {
    return { nextDoc: doc, openRowId: rowId };
  }
  if (action.kind === "url") {
    const interpolated = interpolateButtonTemplate(doc, row, action.url ?? "", externalDbs);
    const safeUrl = sanitizeExternalCellUrl(interpolated);
    return { nextDoc: doc, openUrl: safeUrl ?? undefined };
  }

  // action.kind === "set"
  const sets = action.sets ?? [];
  if (sets.length === 0) return { nextDoc: doc };
  let nextDoc = doc;
  let updatedRow = { ...row, props: { ...row.props }, updatedAt: new Date().toISOString() };

  for (const s of sets) {
    const prop = nextDoc.props.find((p) => p.id === s.prop);
    if (!prop || DB_READONLY_PROPS.has(prop.type) || prop.type === "title") continue;
    const raw = s.value.trim();
    if (!raw) {
      delete updatedRow.props[prop.id];
    } else if (prop.type === "date" && raw === "__now__") {
      updatedRow.props[prop.id] = formatYmd(new Date());
    } else if (prop.type === "checkbox") {
      updatedRow.props[prop.id] =
        raw === "__toggle__" ? !updatedRow.props[prop.id] : raw === "true" || raw === "1";
    } else if (isOptionProp(prop.type)) {
      if (prop.type === "multi_select") {
        const cur = Array.isArray(updatedRow.props[prop.id])
          ? (updatedRow.props[prop.id] as string[])
          : [];
        updatedRow.props[prop.id] = cur.includes(raw) ? cur : [...cur, raw];
      } else {
        updatedRow.props[prop.id] = raw;
      }
    } else if (prop.type === "number") {
      const n = Number(raw);
      if (Number.isFinite(n)) updatedRow.props[prop.id] = n;
    } else {
      updatedRow.props[prop.id] = raw;
    }
    updatedRow = applyAutomationsToRow(nextDoc, updatedRow, {
      type: "edit",
      propId: prop.id,
      newVal: updatedRow.props[prop.id],
    });
  }

  nextDoc = {
    ...nextDoc,
    rows: nextDoc.rows.map((r) => (r.id === rowId ? updatedRow : r)),
  };
  return { nextDoc };
}
