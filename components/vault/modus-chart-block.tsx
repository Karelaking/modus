"use client";

import * as React from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Label,
  LabelList,
  Line,
  LineChart,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  XAxis,
  YAxis,
} from "recharts";
import { PikaIcon } from "@pikaicons/react";
import {
  CheckTickCircleIcon,
  DeleteDustbin01Icon,
  GraphBarLineIcon,
  MultipleCrossCancelIcon,
  PencilEditIcon,
  PlusIcon,
} from "@pikaicons/core-free";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  type ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  CHART_HEIGHT_CLASS,
  isPieLikeChart,
  makeUniqueSeriesKey,
  MODUS_CHART_HEIGHT_OPTIONS,
  MODUS_CHART_PALETTE_OPTIONS,
  MODUS_CHART_PALETTES,
  MODUS_CHART_TYPE_OPTIONS,
  type ModusChartDatum,
  type ModusChartDoc,
  type ModusChartHeight,
  type ModusChartPalette,
  type ModusChartSeries,
  type ModusChartType,
  normalizeChartDoc,
  parseChartJson,
  serializeChartJson,
  supportsStacking,
} from "@/lib/modus-chart";
import { cn } from "@/lib/utils";

type EditorTab = "data" | "style" | "json";

export interface ModusChartBlockViewProps {
  chartJson: string;
  editable: boolean;
  onChange: (nextChartJson: string) => void;
  onRemove?: () => void;
}

function getTypeLabel(type: ModusChartType): string {
  return MODUS_CHART_TYPE_OPTIONS.find((opt) => opt.value === type)?.label ?? "Chart";
}

const ChartCanvas = React.memo(function ChartCanvas({ doc }: { doc: ModusChartDoc }) {
  const gradPrefix = React.useId().replace(/:/g, "");
  const paletteColors = MODUS_CHART_PALETTES[doc.palette];
  const heightClass = CHART_HEIGHT_CLASS[doc.height];
  const primarySeries = doc.series[0] ?? { key: "value", label: "Value" };

  const seriesConfig = React.useMemo<ChartConfig>(() => {
    const cfg: ChartConfig = {};
    doc.series.forEach((s, idx) => {
      cfg[s.key] = {
        label: s.label,
        color: paletteColors[idx % paletteColors.length],
      };
    });
    return cfg;
  }, [doc.series, paletteColors]);

  const { pieData, pieConfig, pieTotal } = React.useMemo(() => {
    const cfg: ChartConfig = {
      [primarySeries.key]: { label: primarySeries.label },
    };
    let total = 0;
    const rows = doc.data.map((row, idx) => {
      const sliceKey = `slice_${idx}`;
      const rawVal = Number(row[primarySeries.key] ?? 0);
      const val = Number.isFinite(rawVal) ? Math.max(0, rawVal) : 0;
      total += val;
      cfg[sliceKey] = {
        label: row.label,
        color: paletteColors[idx % paletteColors.length],
      };
      return {
        sliceKey,
        label: row.label,
        value: val,
        fill: `var(--color-${sliceKey})`,
      };
    });
    return { pieData: rows, pieConfig: cfg, pieTotal: total };
  }, [doc.data, paletteColors, primarySeries.key, primarySeries.label]);

  if (doc.data.length === 0) {
    return (
      <div
        className={cn(
          heightClass,
          "flex w-full flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-border/80 bg-muted/20 px-4 text-center",
        )}
      >
        <PikaIcon icon={GraphBarLineIcon} className="size-5 text-muted-foreground/70" />
        <p className="text-xs font-medium text-foreground">No data points yet</p>
        <p className="text-[11px] text-muted-foreground">
          Open Edit to add rows or paste JSON data.
        </p>
      </div>
    );
  }

  if (isPieLikeChart(doc.type)) {
    const isDonut = doc.type === "donut";
    return (
      <ChartContainer
        config={pieConfig}
        className={cn(heightClass, "aspect-auto w-full min-w-0")}
      >
        <PieChart>
          <ChartTooltip content={<ChartTooltipContent nameKey="sliceKey" hideLabel />} />
          {doc.showLegend && (
            <ChartLegend
              content={<ChartLegendContent nameKey="sliceKey" />}
              className="flex-wrap gap-x-4 gap-y-1.5 text-[11px]"
            />
          )}
          <Pie
            isAnimationActive={false}
            data={pieData}
            dataKey="value"
            nameKey="sliceKey"
            innerRadius={isDonut ? "56%" : 0}
            outerRadius="82%"
            strokeWidth={2}
            stroke="var(--card)"
            paddingAngle={isDonut ? 2 : 0}
          >
            {doc.showLabels && (
              <LabelList
                dataKey="label"
                className="fill-foreground text-[11px]"
                stroke="none"
                fontSize={11}
              />
            )}
            {isDonut && (
              <Label
                content={({ viewBox }) => {
                  if (viewBox && "cx" in viewBox && "cy" in viewBox) {
                    return (
                      <text
                        x={viewBox.cx}
                        y={viewBox.cy}
                        textAnchor="middle"
                        dominantBaseline="middle"
                      >
                        <tspan
                          x={viewBox.cx}
                          y={viewBox.cy}
                          className="fill-foreground text-xl font-semibold tabular-nums"
                        >
                          {pieTotal.toLocaleString()}
                        </tspan>
                        <tspan
                          x={viewBox.cx}
                          y={(viewBox.cy ?? 0) + 19}
                          className="fill-muted-foreground text-[11px]"
                        >
                          {primarySeries.label}
                        </tspan>
                      </text>
                    );
                  }
                  return null;
                }}
              />
            )}
          </Pie>
        </PieChart>
      </ChartContainer>
    );
  }

  if (doc.type === "radar") {
    return (
      <ChartContainer
        config={seriesConfig}
        className={cn(heightClass, "aspect-auto w-full min-w-0")}
      >
        <RadarChart data={doc.data} outerRadius="72%">
          <ChartTooltip content={<ChartTooltipContent />} />
          {doc.showGrid && <PolarGrid />}
          <PolarAngleAxis dataKey="label" tick={{ fontSize: 11 }} />
          <PolarRadiusAxis tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
          {doc.showLegend && (
            <ChartLegend content={<ChartLegendContent />} className="flex-wrap text-[11px]" />
          )}
          {doc.series.map((s) => (
            <Radar
              isAnimationActive={false}
              key={s.key}
              dataKey={s.key}
              name={s.key}
              stroke={`var(--color-${s.key})`}
              fill={`var(--color-${s.key})`}
              fillOpacity={0.22}
              strokeWidth={2}
            />
          ))}
        </RadarChart>
      </ChartContainer>
    );
  }

  if (doc.type === "horizontalBar") {
    return (
      <ChartContainer
        config={seriesConfig}
        className={cn(heightClass, "aspect-auto w-full min-w-0")}
      >
        <BarChart
          accessibilityLayer
          data={doc.data}
          layout="vertical"
          margin={{ top: 8, right: doc.showLabels ? 36 : 14, left: 8, bottom: 4 }}
        >
          {doc.showGrid && <CartesianGrid horizontal={false} />}
          <XAxis type="number" tickLine={false} axisLine={false} fontSize={11} />
          <YAxis
            dataKey="label"
            type="category"
            tickLine={false}
            axisLine={false}
            fontSize={11}
            width={88}
          />
          <ChartTooltip content={<ChartTooltipContent indicator="dot" />} />
          {doc.showLegend && doc.series.length > 1 && (
            <ChartLegend content={<ChartLegendContent />} className="flex-wrap text-[11px]" />
          )}
          {doc.series.map((s, idx) => {
            const isLast = idx === doc.series.length - 1;
            const radius: [number, number, number, number] = doc.stacked
              ? isLast
                ? [0, 5, 5, 0]
                : [0, 0, 0, 0]
              : [0, 5, 5, 0];
            return (
              <Bar
                isAnimationActive={false}
                key={s.key}
                dataKey={s.key}
                name={s.key}
                stackId={doc.stacked ? "stack" : undefined}
                fill={`var(--color-${s.key})`}
                radius={radius}
              >
                {doc.showLabels && (!doc.stacked || isLast) && (
                  <LabelList
                    dataKey={s.key}
                    position="right"
                    className="fill-foreground text-[10px]"
                    offset={6}
                  />
                )}
              </Bar>
            );
          })}
        </BarChart>
      </ChartContainer>
    );
  }

  if (doc.type === "line") {
    return (
      <ChartContainer
        config={seriesConfig}
        className={cn(heightClass, "aspect-auto w-full min-w-0")}
      >
        <LineChart
          accessibilityLayer
          data={doc.data}
          margin={{ top: doc.showLabels ? 20 : 10, right: 14, left: 2, bottom: 4 }}
        >
          {doc.showGrid && <CartesianGrid vertical={false} />}
          <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} fontSize={11} />
          <YAxis tickLine={false} axisLine={false} tickMargin={6} fontSize={11} width={38} />
          <ChartTooltip content={<ChartTooltipContent indicator="line" />} />
          {doc.showLegend && doc.series.length > 1 && (
            <ChartLegend content={<ChartLegendContent />} className="flex-wrap text-[11px]" />
          )}
          {doc.series.map((s) => (
            <Line
              isAnimationActive={false}
              key={s.key}
              type="monotone"
              dataKey={s.key}
              name={s.key}
              stroke={`var(--color-${s.key})`}
              strokeWidth={2}
              dot={{ r: 3, fill: `var(--color-${s.key})`, strokeWidth: 0 }}
              activeDot={{ r: 5 }}
            >
              {doc.showLabels && (
                <LabelList
                  dataKey={s.key}
                  position="top"
                  className="fill-foreground text-[10px]"
                  offset={8}
                />
              )}
            </Line>
          ))}
        </LineChart>
      </ChartContainer>
    );
  }

  if (doc.type === "area") {
    return (
      <ChartContainer
        config={seriesConfig}
        className={cn(heightClass, "aspect-auto w-full min-w-0")}
      >
        <AreaChart
          accessibilityLayer
          data={doc.data}
          margin={{ top: doc.showLabels ? 20 : 10, right: 14, left: 2, bottom: 4 }}
        >
          <defs>
            {doc.series.map((s) => (
              <linearGradient key={s.key} id={`${gradPrefix}-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={`var(--color-${s.key})`} stopOpacity={0.36} />
                <stop offset="95%" stopColor={`var(--color-${s.key})`} stopOpacity={0.03} />
              </linearGradient>
            ))}
          </defs>
          {doc.showGrid && <CartesianGrid vertical={false} />}
          <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} fontSize={11} />
          <YAxis tickLine={false} axisLine={false} tickMargin={6} fontSize={11} width={38} />
          <ChartTooltip content={<ChartTooltipContent indicator="dot" />} />
          {doc.showLegend && doc.series.length > 1 && (
            <ChartLegend content={<ChartLegendContent />} className="flex-wrap text-[11px]" />
          )}
          {doc.series.map((s) => (
            <Area
              isAnimationActive={false}
              key={s.key}
              type="monotone"
              dataKey={s.key}
              name={s.key}
              stackId={doc.stacked ? "stack" : undefined}
              stroke={`var(--color-${s.key})`}
              strokeWidth={2}
              fill={`url(#${gradPrefix}-${s.key})`}
            >
              {doc.showLabels && (
                <LabelList
                  dataKey={s.key}
                  position="top"
                  className="fill-foreground text-[10px]"
                  offset={8}
                />
              )}
            </Area>
          ))}
        </AreaChart>
      </ChartContainer>
    );
  }

  // Default: vertical bar chart
  return (
    <ChartContainer
      config={seriesConfig}
      className={cn(heightClass, "aspect-auto w-full min-w-0")}
    >
      <BarChart
        accessibilityLayer
        data={doc.data}
        margin={{ top: doc.showLabels ? 20 : 10, right: 12, left: 2, bottom: 4 }}
      >
        {doc.showGrid && <CartesianGrid vertical={false} />}
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} fontSize={11} />
        <YAxis tickLine={false} axisLine={false} tickMargin={6} fontSize={11} width={38} />
        <ChartTooltip content={<ChartTooltipContent indicator="dashed" />} />
        {doc.showLegend && doc.series.length > 1 && (
          <ChartLegend content={<ChartLegendContent />} className="flex-wrap text-[11px]" />
        )}
        {doc.series.map((s, idx) => {
          const isLast = idx === doc.series.length - 1;
          const radius: [number, number, number, number] = doc.stacked
            ? isLast
              ? [5, 5, 0, 0]
              : [0, 0, 0, 0]
            : [5, 5, 0, 0];
          return (
            <Bar
              isAnimationActive={false}
              key={s.key}
              dataKey={s.key}
              name={s.key}
              stackId={doc.stacked ? "stack" : undefined}
              fill={`var(--color-${s.key})`}
              radius={radius}
            >
              {doc.showLabels && (!doc.stacked || isLast) && (
                <LabelList
                  dataKey={s.key}
                  position="top"
                  className="fill-foreground text-[10px]"
                  offset={6}
                />
              )}
            </Bar>
          );
        })}
      </BarChart>
    </ChartContainer>
  );
});

const CHART_SYNC_DEBOUNCE_MS = 120;

export const ModusChartBlockView = React.memo(function ModusChartBlockView({
  chartJson,
  editable,
  onChange,
  onRemove,
}: ModusChartBlockViewProps) {
  const hostRef = React.useRef<HTMLDivElement | null>(null);
  const [editing, setEditing] = React.useState(false);
  const [tab, setTab] = React.useState<EditorTab>("data");
  const [jsonDraft, setJsonDraft] = React.useState("");
  const [jsonError, setJsonError] = React.useState<string | null>(null);

  const initialDoc = React.useMemo(() => parseChartJson(chartJson), [chartJson]);
  const [doc, setDoc] = React.useState<ModusChartDoc>(initialDoc);

  const latestDocRef = React.useRef<ModusChartDoc>(doc);
  const lastCommittedJsonRef = React.useRef<string>(chartJson);
  const pendingJsonRef = React.useRef<string | null>(null);
  const syncTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const onChangeRef = React.useRef(onChange);

  React.useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  // Sync external updates (e.g. Raw Markdown / Split edits) without clobbering active typing
  React.useEffect(() => {
    if (chartJson === lastCommittedJsonRef.current) return;
    if (pendingJsonRef.current !== null) return;
    const parsed = parseChartJson(chartJson);
    lastCommittedJsonRef.current = chartJson;
    latestDocRef.current = parsed;
    setDoc(parsed);
  }, [chartJson]);

  const flushPendingCommit = React.useCallback(() => {
    if (syncTimerRef.current !== null) {
      clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }
    const nextJson = pendingJsonRef.current;
    if (nextJson === null) return;
    pendingJsonRef.current = null;
    if (nextJson === lastCommittedJsonRef.current) return;
    lastCommittedJsonRef.current = nextJson;
    onChangeRef.current(nextJson);
  }, []);

  // Flush any pending chart edits on unmount (e.g. page switch / close)
  React.useEffect(() => {
    return () => {
      flushPendingCommit();
    };
  }, [flushPendingCommit]);

  React.useEffect(() => {
    if (editing && tab === "json") {
      setJsonDraft(serializeChartJson(latestDocRef.current));
      setJsonError(null);
    }
  }, [editing, tab]);

  // Prevent ProseMirror from intercepting keystrokes inside chart block inputs, selects, or JSON editor
  React.useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const stopKey = (ev: Event) => {
      ev.stopPropagation();
    };
    el.addEventListener("keydown", stopKey);
    el.addEventListener("keyup", stopKey);
    el.addEventListener("keypress", stopKey);
    return () => {
      el.removeEventListener("keydown", stopKey);
      el.removeEventListener("keyup", stopKey);
      el.removeEventListener("keypress", stopKey);
    };
  }, []);

  const commitDoc = React.useCallback(
    (updater: (prev: ModusChartDoc) => ModusChartDoc, immediate = false) => {
      const next = updater(latestDocRef.current);
      latestDocRef.current = next;
      setDoc(next);
      const nextJson = serializeChartJson(next);
      pendingJsonRef.current = nextJson;
      if (immediate) {
        flushPendingCommit();
        return;
      }
      if (syncTimerRef.current !== null) {
        clearTimeout(syncTimerRef.current);
      }
      syncTimerRef.current = setTimeout(() => {
        flushPendingCommit();
      }, CHART_SYNC_DEBOUNCE_MS);
    },
    [flushPendingCommit],
  );

  const handleUpdateSeriesLabel = (seriesIndex: number, nextLabel: string) => {
    commitDoc((prev) => ({
      ...prev,
      series: prev.series.map((s, idx) => (idx === seriesIndex ? { ...s, label: nextLabel } : s)),
    }));
  };

  const handleAddSeries = () => {
    commitDoc((prev) => {
      const usedKeys = new Set(prev.series.map((s) => s.key));
      const label = `Series ${String.fromCharCode(65 + (prev.series.length % 26))}`;
      const key = makeUniqueSeriesKey(label, usedKeys);
      const nextSeries: ModusChartSeries[] = [...prev.series, { key, label }];
      const nextData: ModusChartDatum[] = prev.data.map((row) => ({ ...row, [key]: 0 }));
      return { ...prev, series: nextSeries, data: nextData };
    }, true);
  };

  const handleRemoveSeries = (seriesKey: string) => {
    commitDoc((prev) => {
      if (prev.series.length <= 1) return prev;
      const nextSeries = prev.series.filter((s) => s.key !== seriesKey);
      const nextData = prev.data.map((row) => {
        const clone: ModusChartDatum = { label: row.label };
        for (const s of nextSeries) {
          clone[s.key] = row[s.key] ?? 0;
        }
        return clone;
      });
      return { ...prev, series: nextSeries, data: nextData };
    }, true);
  };

  const handleUpdateCell = (rowIndex: number, fieldKey: string, rawVal: string) => {
    commitDoc((prev) => ({
      ...prev,
      data: prev.data.map((row, idx) => {
        if (idx !== rowIndex) return row;
        if (fieldKey === "label") {
          return { ...row, label: rawVal };
        }
        const num = Number(rawVal);
        return { ...row, [fieldKey]: Number.isFinite(num) ? num : 0 };
      }),
    }));
  };

  const handleAddRow = () => {
    commitDoc((prev) => {
      const newRow: ModusChartDatum = { label: `Item ${prev.data.length + 1}` };
      for (const s of prev.series) {
        newRow[s.key] = 0;
      }
      return { ...prev, data: [...prev.data, newRow] };
    }, true);
  };

  const handleRemoveRow = (rowIndex: number) => {
    commitDoc((prev) => ({
      ...prev,
      data: prev.data.filter((_, idx) => idx !== rowIndex),
    }), true);
  };

  const handleApplyJson = () => {
    try {
      const parsed = JSON.parse(jsonDraft);
      const normalized = normalizeChartDoc(parsed, doc.type);
      commitDoc(() => normalized, true);
      setJsonError(null);
    } catch (err) {
      setJsonError(err instanceof Error ? err.message : "Invalid JSON");
    }
  };

  const canStack = supportsStacking(doc.type) && doc.series.length > 1;
  const visibleSeries = isPieLikeChart(doc.type) ? doc.series.slice(0, 1) : doc.series;

  return (
    <div ref={hostRef} contentEditable={false} className="my-2.5 w-full">
      <Card
        data-slot="chart-card"
        size="sm"
        className="w-full rounded-xl border border-border bg-surface text-surface-foreground shadow-none"
      >
        <CardHeader className="gap-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="truncate">{doc.title || "Untitled Chart"}</CardTitle>
            <Badge variant="secondary" className="h-5 px-1.5 text-[10px] font-medium">
              {getTypeLabel(doc.type)}
            </Badge>
          </div>
          {doc.description && (
            <CardDescription className="text-xs">{doc.description}</CardDescription>
          )}
          {editable && (
            <CardAction className="flex items-center gap-1">
              <NativeSelect
                size="sm"
                aria-label="Chart type"
                value={doc.type}
                onChange={(e) =>
                  commitDoc(
                    (prev) => ({
                      ...prev,
                      type: e.target.value as ModusChartType,
                    }),
                    true,
                  )
                }
                className="w-32"
              >
                {MODUS_CHART_TYPE_OPTIONS.map((opt) => (
                  <NativeSelectOption key={opt.value} value={opt.value}>
                    {opt.label}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
              <Button
                type="button"
                variant={editing ? "secondary" : "ghost"}
                size="xs"
                aria-pressed={editing}
                onClick={() => setEditing((v) => !v)}
                className="h-7 gap-1 px-2 text-xs"
              >
                <PikaIcon icon={editing ? CheckTickCircleIcon : PencilEditIcon} />
                {editing ? "Done" : "Edit"}
              </Button>
              {onRemove && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label="Remove chart block"
                  onClick={onRemove}
                  className="size-7 text-muted-foreground hover:text-destructive"
                >
                  <PikaIcon icon={DeleteDustbin01Icon} />
                </Button>
              )}
            </CardAction>
          )}
        </CardHeader>

        <CardContent className="flex flex-col gap-3">
          <ChartCanvas doc={doc} />

          {editing && editable && (
            <>
              <Separator />
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1 rounded-lg bg-muted/60 p-0.5">
                    {(
                      [
                        { id: "data", label: "Data" },
                        { id: "style", label: "Style" },
                        { id: "json", label: "JSON" },
                      ] as const
                    ).map((item) => (
                      <Button
                        key={item.id}
                        type="button"
                        variant={tab === item.id ? "secondary" : "ghost"}
                        size="xs"
                        aria-pressed={tab === item.id}
                        onClick={() => setTab(item.id)}
                        className={cn(
                          "h-6 px-2.5 text-[11px]",
                          tab === item.id
                            ? "bg-background text-foreground shadow-xs"
                            : "text-muted-foreground",
                        )}
                      >
                        {item.label}
                      </Button>
                    ))}
                  </div>

                  {tab === "data" && (
                    <div className="flex items-center gap-1.5">
                      {!isPieLikeChart(doc.type) && doc.series.length < 6 && (
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          onClick={handleAddSeries}
                          className="h-6 gap-1 px-2 text-[11px]"
                        >
                          <PikaIcon icon={PlusIcon} />
                          Add series
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        onClick={handleAddRow}
                        className="h-6 gap-1 px-2 text-[11px]"
                      >
                        <PikaIcon icon={PlusIcon} />
                        Add row
                      </Button>
                    </div>
                  )}
                </div>

                {tab === "data" && (
                  <div className="overflow-x-auto rounded-lg border border-border">
                    <table className="w-full min-w-96 border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-border bg-muted/40">
                          <th className="min-w-32 px-2 py-1.5 text-left font-medium text-muted-foreground">
                            Label
                          </th>
                          {visibleSeries.map((s) => {
                            const origIdx = doc.series.findIndex((item) => item.key === s.key);
                            return (
                              <th key={s.key} className="min-w-28 px-1.5 py-1 text-left">
                                <div className="flex items-center gap-1">
                                  <Input
                                    value={s.label}
                                    aria-label={`Series name for ${s.key}`}
                                    onChange={(e) =>
                                      handleUpdateSeriesLabel(origIdx, e.target.value)
                                    }
                                    className="h-6 border-transparent bg-transparent px-1.5 text-xs font-medium shadow-none focus-visible:border-input focus-visible:bg-background"
                                  />
                                  {!isPieLikeChart(doc.type) && doc.series.length > 1 && (
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon-xs"
                                      aria-label={`Remove ${s.label} series`}
                                      onClick={() => handleRemoveSeries(s.key)}
                                      className="size-5 shrink-0 text-muted-foreground hover:text-destructive"
                                    >
                                      <PikaIcon icon={MultipleCrossCancelIcon} />
                                    </Button>
                                  )}
                                </div>
                              </th>
                            );
                          })}
                          <th className="w-8 px-1" aria-label="Row actions" />
                        </tr>
                      </thead>
                      <tbody>
                        {doc.data.map((row, rowIdx) => (
                          <tr
                            key={rowIdx}
                            className="border-b border-border/60 last:border-b-0 hover:bg-muted/20"
                          >
                            <td className="px-1.5 py-1">
                              <Input
                                value={row.label}
                                aria-label={`Row ${rowIdx + 1} label`}
                                onChange={(e) => handleUpdateCell(rowIdx, "label", e.target.value)}
                                className="h-7 px-2 text-xs"
                              />
                            </td>
                            {visibleSeries.map((s) => (
                              <td key={s.key} className="px-1.5 py-1">
                                <Input
                                  type="number"
                                  step="any"
                                  value={String(row[s.key] ?? 0)}
                                  aria-label={`${row.label || `Row ${rowIdx + 1}`} ${s.label}`}
                                  onChange={(e) => handleUpdateCell(rowIdx, s.key, e.target.value)}
                                  className="h-7 px-2 font-mono text-xs tabular-nums"
                                />
                              </td>
                            ))}
                            <td className="px-1 py-1 text-center">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-xs"
                                aria-label={`Delete row ${row.label || rowIdx + 1}`}
                                onClick={() => handleRemoveRow(rowIdx)}
                                className="size-6 text-muted-foreground hover:text-destructive"
                              >
                                <PikaIcon icon={DeleteDustbin01Icon} />
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {tab === "style" && (
                  <div className="flex flex-col gap-3">
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <label className="flex flex-col gap-1 text-xs">
                        <span className="font-medium text-muted-foreground">Title</span>
                        <Input
                          value={doc.title}
                          placeholder="Chart title"
                          onChange={(e) =>
                            commitDoc((prev) => ({ ...prev, title: e.target.value }))
                          }
                          className="h-8 text-xs"
                        />
                      </label>
                      <label className="flex flex-col gap-1 text-xs">
                        <span className="font-medium text-muted-foreground">Description</span>
                        <Input
                          value={doc.description}
                          placeholder="Optional subtitle"
                          onChange={(e) =>
                            commitDoc((prev) => ({ ...prev, description: e.target.value }))
                          }
                          className="h-8 text-xs"
                        />
                      </label>
                      <label className="flex flex-col gap-1 text-xs">
                        <span className="font-medium text-muted-foreground">Palette</span>
                        <NativeSelect
                          value={doc.palette}
                          aria-label="Color palette"
                          onChange={(e) =>
                            commitDoc(
                              (prev) => ({
                                ...prev,
                                palette: e.target.value as ModusChartPalette,
                              }),
                              true,
                            )
                          }
                          className="w-full"
                        >
                          {MODUS_CHART_PALETTE_OPTIONS.map((opt) => (
                            <NativeSelectOption key={opt.value} value={opt.value}>
                              {opt.label}
                            </NativeSelectOption>
                          ))}
                        </NativeSelect>
                      </label>
                      <label className="flex flex-col gap-1 text-xs">
                        <span className="font-medium text-muted-foreground">Height</span>
                        <NativeSelect
                          value={doc.height}
                          aria-label="Chart height"
                          onChange={(e) =>
                            commitDoc(
                              (prev) => ({
                                ...prev,
                                height: e.target.value as ModusChartHeight,
                              }),
                              true,
                            )
                          }
                          className="w-full"
                        >
                          {MODUS_CHART_HEIGHT_OPTIONS.map((opt) => (
                            <NativeSelectOption key={opt.value} value={opt.value}>
                              {opt.label}
                            </NativeSelectOption>
                          ))}
                        </NativeSelect>
                      </label>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-0.5 text-xs">
                      <label className="flex cursor-pointer items-center gap-2">
                        <Switch
                          size="sm"
                          checked={doc.showLegend}
                          onCheckedChange={(checked) =>
                            commitDoc((prev) => ({ ...prev, showLegend: checked }), true)
                          }
                        />
                        <span className="text-muted-foreground">Legend</span>
                      </label>
                      {!isPieLikeChart(doc.type) && (
                        <label className="flex cursor-pointer items-center gap-2">
                          <Switch
                            size="sm"
                            checked={doc.showGrid}
                            onCheckedChange={(checked) =>
                              commitDoc((prev) => ({ ...prev, showGrid: checked }), true)
                            }
                          />
                          <span className="text-muted-foreground">Grid</span>
                        </label>
                      )}
                      <label className="flex cursor-pointer items-center gap-2">
                        <Switch
                          size="sm"
                          checked={doc.showLabels}
                          onCheckedChange={(checked) =>
                            commitDoc((prev) => ({ ...prev, showLabels: checked }), true)
                          }
                        />
                        <span className="text-muted-foreground">Labels</span>
                      </label>
                      {canStack && (
                        <label className="flex cursor-pointer items-center gap-2">
                          <Switch
                            size="sm"
                            checked={doc.stacked}
                            onCheckedChange={(checked) =>
                              commitDoc((prev) => ({ ...prev, stacked: checked }), true)
                            }
                          />
                          <span className="text-muted-foreground">Stacked</span>
                        </label>
                      )}
                    </div>
                  </div>
                )}

                {tab === "json" && (
                  <div className="flex flex-col gap-2">
                    <Textarea
                      value={jsonDraft}
                      spellCheck={false}
                      aria-label="Chart JSON configuration"
                      onChange={(e) => {
                        setJsonDraft(e.target.value);
                        if (jsonError) setJsonError(null);
                      }}
                      className="min-h-44 font-mono text-xs leading-relaxed"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] text-destructive">{jsonError ?? ""}</span>
                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          onClick={() => {
                            setJsonDraft(serializeChartJson(doc));
                            setJsonError(null);
                          }}
                          className="h-7 px-2.5 text-xs"
                        >
                          Reset
                        </Button>
                        <Button
                          type="button"
                          variant="default"
                          size="xs"
                          onClick={handleApplyJson}
                          className="h-7 px-3 text-xs"
                        >
                          Apply JSON
                        </Button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
});
