export type ModusChartType = "bar" | "horizontalBar" | "line" | "area" | "pie" | "donut" | "radar";

export type ModusChartPalette = "brand" | "notion" | "vivid" | "cool" | "warm" | "mono";

export type ModusChartHeight = "sm" | "md" | "lg";

export interface ModusChartSeries {
  key: string;
  label: string;
}

export type ModusChartDatum = {
  label: string;
} & Record<string, string | number>;

export interface ModusChartDoc {
  version: 1;
  type: ModusChartType;
  title: string;
  description: string;
  palette: ModusChartPalette;
  height: ModusChartHeight;
  showGrid: boolean;
  showLegend: boolean;
  showLabels: boolean;
  stacked: boolean;
  series: ModusChartSeries[];
  data: ModusChartDatum[];
}

export const MODUS_CHART_TYPE_OPTIONS: Array<{ value: ModusChartType; label: string }> = [
  { value: "bar", label: "Bar" },
  { value: "horizontalBar", label: "Horizontal bar" },
  { value: "line", label: "Line" },
  { value: "area", label: "Area" },
  { value: "pie", label: "Pie" },
  { value: "donut", label: "Donut" },
  { value: "radar", label: "Radar" },
];

export const MODUS_CHART_PALETTE_OPTIONS: Array<{ value: ModusChartPalette; label: string }> = [
  { value: "brand", label: "Brand" },
  { value: "notion", label: "Notion" },
  { value: "vivid", label: "Vivid" },
  { value: "cool", label: "Cool" },
  { value: "warm", label: "Warm" },
  { value: "mono", label: "Monochrome" },
];

export const MODUS_CHART_HEIGHT_OPTIONS: Array<{ value: ModusChartHeight; label: string }> = [
  { value: "sm", label: "Compact" },
  { value: "md", label: "Medium" },
  { value: "lg", label: "Tall" },
];

export const MODUS_CHART_PALETTES: Record<ModusChartPalette, readonly string[]> = {
  brand: [
    "var(--brand-purple)",
    "var(--chart-2)",
    "var(--chart-3)",
    "var(--brand-purple-muted)",
    "var(--chart-4)",
    "var(--chart-5)",
  ],
  notion: [
    "var(--notion-t-purple)",
    "var(--notion-t-blue)",
    "var(--notion-t-green)",
    "var(--notion-t-orange)",
    "var(--notion-t-pink)",
    "var(--notion-t-red)",
    "var(--notion-t-yellow)",
    "var(--notion-t-gray)",
  ],
  vivid: ["#7c3aed", "#2563eb", "#059669", "#d97706", "#db2777", "#dc2626", "#0891b2", "#4f46e5"],
  cool: ["#2563eb", "#0891b2", "#0d9488", "#059669", "#4f46e5", "#7c3aed"],
  warm: ["#dc2626", "#ea580c", "#d97706", "#ca8a04", "#db2777", "#be123c"],
  mono: [
    "var(--foreground)",
    "oklch(0.46 0.01 280)",
    "oklch(0.6 0.01 280)",
    "oklch(0.72 0.01 280)",
    "oklch(0.82 0.01 280)",
  ],
};

const VALID_CHART_TYPES = new Set<ModusChartType>(MODUS_CHART_TYPE_OPTIONS.map((o) => o.value));
const VALID_PALETTES = new Set<ModusChartPalette>(MODUS_CHART_PALETTE_OPTIONS.map((o) => o.value));
const VALID_HEIGHTS = new Set<ModusChartHeight>(MODUS_CHART_HEIGHT_OPTIONS.map((o) => o.value));

export const CHART_HEIGHT_CLASS: Record<ModusChartHeight, string> = {
  sm: "h-52",
  md: "h-68",
  lg: "h-88",
};

export function isPieLikeChart(type: ModusChartType): boolean {
  return type === "pie" || type === "donut";
}

export function supportsStacking(type: ModusChartType): boolean {
  return type === "bar" || type === "horizontalBar" || type === "area";
}

export function sanitizeSeriesKey(raw: string, fallbackIndex: number): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "");
  if (!cleaned || cleaned === "label") return `series_${fallbackIndex + 1}`;
  if (/^\d/.test(cleaned)) return `s_${cleaned}`;
  return cleaned;
}

export function makeUniqueSeriesKey(label: string, existingKeys: Set<string>): string {
  const base = sanitizeSeriesKey(label, existingKeys.size);
  let candidate = base;
  let counter = 2;
  while (existingKeys.has(candidate)) {
    candidate = `${base}_${counter}`;
    counter += 1;
  }
  return candidate;
}

export function createDefaultChartDoc(type: ModusChartType = "bar"): ModusChartDoc {
  if (isPieLikeChart(type)) {
    return {
      version: 1,
      type,
      title: type === "donut" ? "Time Breakdown" : "Distribution",
      description: "Share by category",
      palette: "brand",
      height: "md",
      showGrid: false,
      showLegend: true,
      showLabels: false,
      stacked: false,
      series: [{ key: "value", label: "Hours" }],
      data: [
        { label: "Writing", value: 42 },
        { label: "Research", value: 26 },
        { label: "Planning", value: 18 },
        { label: "Review", value: 14 },
      ],
    };
  }

  if (type === "radar") {
    return {
      version: 1,
      type,
      title: "Focus Areas",
      description: "Planned vs completed",
      palette: "brand",
      height: "md",
      showGrid: true,
      showLegend: true,
      showLabels: false,
      stacked: false,
      series: [
        { key: "target", label: "Target" },
        { key: "actual", label: "Actual" },
      ],
      data: [
        { label: "Writing", target: 85, actual: 78 },
        { label: "Research", target: 70, actual: 65 },
        { label: "Design", target: 75, actual: 82 },
        { label: "Planning", target: 60, actual: 58 },
        { label: "Review", target: 65, actual: 72 },
        { label: "Sharing", target: 50, actual: 45 },
      ],
    };
  }

  const titleByType: Record<ModusChartType, string> = {
    bar: "Monthly Overview",
    horizontalBar: "Category Comparison",
    line: "Trend Over Time",
    area: "Cumulative Progress",
    pie: "Distribution",
    donut: "Time Breakdown",
    radar: "Focus Areas",
  };

  return {
    version: 1,
    type,
    title: titleByType[type],
    description: "Click Edit to customize data and styling",
    palette: "brand",
    height: "md",
    showGrid: true,
    showLegend: true,
    showLabels: false,
    stacked: false,
    series: [
      { key: "primary", label: "Series A" },
      { key: "secondary", label: "Series B" },
    ],
    data:
      type === "horizontalBar"
        ? [
            { label: "Notes", primary: 42, secondary: 18 },
            { label: "Canvas", primary: 28, secondary: 22 },
            { label: "Tasks", primary: 35, secondary: 14 },
            { label: "Reading", primary: 24, secondary: 29 },
          ]
        : [
            { label: "Jan", primary: 18, secondary: 12 },
            { label: "Feb", primary: 24, secondary: 16 },
            { label: "Mar", primary: 21, secondary: 19 },
            { label: "Apr", primary: 31, secondary: 22 },
            { label: "May", primary: 28, secondary: 24 },
            { label: "Jun", primary: 36, secondary: 27 },
          ],
  };
}

function toFiniteNumber(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = Number(value.trim());
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}

export function normalizeChartDoc(
  raw: unknown,
  fallbackType: ModusChartType = "bar",
): ModusChartDoc {
  const defaults = createDefaultChartDoc(fallbackType);
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return defaults;
  }

  const obj = raw as Record<string, unknown>;
  const type: ModusChartType =
    typeof obj.type === "string" && VALID_CHART_TYPES.has(obj.type as ModusChartType)
      ? (obj.type as ModusChartType)
      : defaults.type;
  const palette: ModusChartPalette =
    typeof obj.palette === "string" && VALID_PALETTES.has(obj.palette as ModusChartPalette)
      ? (obj.palette as ModusChartPalette)
      : defaults.palette;
  const height: ModusChartHeight =
    typeof obj.height === "string" && VALID_HEIGHTS.has(obj.height as ModusChartHeight)
      ? (obj.height as ModusChartHeight)
      : defaults.height;

  const title = typeof obj.title === "string" ? obj.title : defaults.title;
  const description = typeof obj.description === "string" ? obj.description : "";
  const showGrid = typeof obj.showGrid === "boolean" ? obj.showGrid : defaults.showGrid;
  const showLegend = typeof obj.showLegend === "boolean" ? obj.showLegend : defaults.showLegend;
  const showLabels = typeof obj.showLabels === "boolean" ? obj.showLabels : false;
  const stacked = typeof obj.stacked === "boolean" ? obj.stacked : false;

  const rawSeries = Array.isArray(obj.series) ? obj.series : [];
  const usedKeys = new Set<string>();
  const series: ModusChartSeries[] = [];
  const keyRemap = new Map<string, string>();

  for (let i = 0; i < rawSeries.length; i++) {
    const entry = rawSeries[i];
    if (!entry || typeof entry !== "object") continue;
    const rec = entry as Record<string, unknown>;
    const rawKey = typeof rec.key === "string" ? rec.key : `series_${i + 1}`;
    const label =
      typeof rec.label === "string" && rec.label.trim()
        ? rec.label.trim()
        : rawKey.trim() || `Series ${i + 1}`;
    const safeBase = sanitizeSeriesKey(rawKey, i);
    let uniqueKey = safeBase;
    let counter = 2;
    while (usedKeys.has(uniqueKey)) {
      uniqueKey = `${safeBase}_${counter}`;
      counter += 1;
    }
    usedKeys.add(uniqueKey);
    keyRemap.set(rawKey, uniqueKey);
    series.push({ key: uniqueKey, label });
  }

  const finalSeries = series.length > 0 ? series : defaults.series;

  const hasDataArray = Array.isArray(obj.data);
  const rawData: unknown[] = hasDataArray ? (obj.data as unknown[]) : [];
  const data: ModusChartDatum[] = [];
  for (let i = 0; i < rawData.length; i++) {
    const entry = rawData[i];
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
    const rec = entry as Record<string, unknown>;
    const label =
      typeof rec.label === "string"
        ? rec.label
        : typeof rec.name === "string"
          ? rec.name
          : typeof rec.label === "number"
            ? String(rec.label)
            : `Item ${i + 1}`;
    const row: ModusChartDatum = { label };
    for (const s of finalSeries) {
      let sourceVal: unknown = rec[s.key];
      if (sourceVal === undefined) {
        for (const [origKey, mappedKey] of keyRemap.entries()) {
          if (mappedKey === s.key && origKey in rec) {
            sourceVal = rec[origKey];
            break;
          }
        }
      }
      row[s.key] = toFiniteNumber(sourceVal);
    }
    data.push(row);
  }

  return {
    version: 1,
    type,
    title,
    description,
    palette,
    height,
    showGrid,
    showLegend,
    showLabels,
    stacked,
    series: finalSeries,
    data: hasDataArray ? data : defaults.data,
  };
}

export function parseChartJson(raw: string, fallbackType: ModusChartType = "bar"): ModusChartDoc {
  const trimmed = raw.trim();
  if (!trimmed) return createDefaultChartDoc(fallbackType);
  try {
    return normalizeChartDoc(JSON.parse(trimmed), fallbackType);
  } catch {
    return createDefaultChartDoc(fallbackType);
  }
}

export function serializeChartJson(doc: ModusChartDoc): string {
  return JSON.stringify(doc, null, 2);
}
