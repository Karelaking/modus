"use client";

import * as React from "react";
import { PikaIcon } from "@pikaicons/react";
import {
  CalendarIcon,
  ClipboardCheckIcon,
  ClockIcon,
  DatabaseIcon,
  DeleteDustbin01Icon,
  DownloadBarDownIcon,
  File02Icon,
  FilterFunnelIcon,
  FilterHorizontalIcon,
  GraphBarLineIcon,
  GridDashboard02Icon,
  LayoutGridStackLeftIcon,
  PlusIcon,
  SearchIcon,
  Settings01Icon,
  SparkleAi01Icon,
  UploadBarUpIcon,
} from "@pikaicons/core-free";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  DbChartView,
  DbFeedView,
  DbFormView,
  DbTimelineView,
} from "@/components/vault/db-advanced-views";
import { DbBoardView } from "@/components/vault/db-board-view";
import { createNewOptionObject, nextOptionColorForProp } from "@/components/vault/db-cell-renderer";
import { DbCalendarView, DbGalleryView, DbListView } from "@/components/vault/db-extra-views";
import { DbRowPeek } from "@/components/vault/db-row-peek";
import { DbTableView } from "@/components/vault/db-table-view";
import {
  applyAutomationsToRow,
  createDatabaseRow,
  DB_PROP_LABELS,
  DB_RELATIVE_DATES,
  DB_VIEW_LABELS,
  type DbAutomation,
  type DbOptionColor,
  type DbProperty,
  type DbPropType,
  type DbPropValue,
  type DbRow,
  type DbSelectOption,
  type DbView,
  type DbViewType,
  defaultStatusOptions,
  exportDatabaseToCsv,
  FILTER_OPS_BY_KIND,
  getFilterOpKind,
  importCsvIntoDatabase,
  isOptionProp,
  makeDatabaseView,
  makeDbUid,
  type ModusDatabaseDoc,
  queryDatabaseRows,
} from "@/lib/modus-db";
import type { VaultEditorSettings, VaultFileRecord } from "@/lib/modus-vault";

export interface DatabaseWorkspaceProps {
  doc: ModusDatabaseDoc;
  onChangeDoc: (updater: (prev: ModusDatabaseDoc) => ModusDatabaseDoc) => void;
  allFiles: VaultFileRecord[];
  settings: VaultEditorSettings;
  currentFilePath: string;
  variant?: "page" | "inline";
  onOpenWikiLink: (target: string) => void;
  onCreateStandaloneNote?: (title: string, body: string, folder: string) => Promise<string | null>;
  onRemoveInlineBlock?: () => void;
}

export function getDbViewIcon(type: DbViewType) {
  switch (type) {
    case "board":
      return GridDashboard02Icon;
    case "timeline":
      return ClockIcon;
    case "chart":
      return GraphBarLineIcon;
    case "calendar":
      return CalendarIcon;
    case "gallery":
      return LayoutGridStackLeftIcon;
    case "form":
      return ClipboardCheckIcon;
    case "feed":
    case "list":
      return File02Icon;
    default:
      return DatabaseIcon;
  }
}

export function DatabaseWorkspace({
  doc,
  onChangeDoc,
  allFiles,
  settings,
  currentFilePath,
  variant = "page",
  onOpenWikiLink,
  onCreateStandaloneNote,
  onRemoveInlineBlock,
}: DatabaseWorkspaceProps) {
  const [activeViewId, setActiveViewId] = React.useState<string>(() => doc.views[0]?.id ?? "");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [peekRowId, setPeekRowId] = React.useState<string | null>(null);
  const csvInputRef = React.useRef<HTMLInputElement | null>(null);

  const lastPathRef = React.useRef(currentFilePath);
  React.useEffect(() => {
    if (lastPathRef.current !== currentFilePath) {
      lastPathRef.current = currentFilePath;
      setActiveViewId(doc.views[0]?.id ?? "");
      setSearchQuery("");
      setPeekRowId(null);
    }
  }, [currentFilePath, doc.views]);

  const activeView = React.useMemo(
    () => doc.views.find((v) => v.id === activeViewId) ?? doc.views[0],
    [activeViewId, doc.views],
  );

  const deferredSearch = React.useDeferredValue(searchQuery);
  const { rows: filteredRows, formulaCache } = React.useMemo(
    () => queryDatabaseRows(doc, activeView, deferredSearch),
    [activeView, deferredSearch, doc],
  );

  const handleUpdateValue = React.useCallback(
    (rowId: string, propId: string, nextVal: DbPropValue) => {
      const now = new Date().toISOString();
      onChangeDoc((prev) => ({
        ...prev,
        rows: prev.rows.map((r) => {
          if (r.id !== rowId) return r;
          if (propId === "title") {
            return { ...r, title: typeof nextVal === "string" ? nextVal : "", updatedAt: now };
          }
          const nextProps = { ...r.props };
          if (
            nextVal === null ||
            nextVal === undefined ||
            nextVal === "" ||
            nextVal === false ||
            (Array.isArray(nextVal) && nextVal.length === 0)
          ) {
            delete nextProps[propId];
          } else {
            nextProps[propId] = nextVal;
          }
          const updated: DbRow = { ...r, props: nextProps, updatedAt: now };
          return applyAutomationsToRow(prev, updated, { type: "edit", propId, newVal: nextVal });
        }),
      }));
    },
    [onChangeDoc],
  );

  const handleUpdateRowIcon = React.useCallback(
    (rowId: string, nextIcon: string) => {
      const now = new Date().toISOString();
      onChangeDoc((prev) => ({
        ...prev,
        rows: prev.rows.map((r) =>
          r.id === rowId ? { ...r, icon: nextIcon || undefined, updatedAt: now } : r,
        ),
      }));
    },
    [onChangeDoc],
  );

  const handleAddOption = React.useCallback(
    (propId: string, name: string, color?: DbOptionColor): DbSelectOption | null => {
      let created: DbSelectOption | null = null;
      onChangeDoc((prev) => ({
        ...prev,
        props: prev.props.map((p) => {
          if (p.id !== propId || !isOptionProp(p.type)) return p;
          const opt = createNewOptionObject(
            name,
            color ?? nextOptionColorForProp(p),
            p.type === "status",
          );
          created = opt;
          return { ...p, options: [...(p.options ?? []), opt] };
        }),
      }));
      return created;
    },
    [onChangeDoc],
  );

  const handleChangeOptionColor = React.useCallback(
    (propId: string, optionId: string, color: DbOptionColor) => {
      onChangeDoc((prev) => ({
        ...prev,
        props: prev.props.map((p) =>
          p.id !== propId || !p.options
            ? p
            : {
                ...p,
                options: p.options.map((o) => (o.id === optionId ? { ...o, color } : o)),
              },
        ),
      }));
    },
    [onChangeDoc],
  );

  const handleAddRow = React.useCallback(
    (preset?: Record<string, DbPropValue>, openPeek = false, title?: string) => {
      let createdId = "";
      onChangeDoc((prev) => {
        const res = createDatabaseRow(prev, activeView, { preset, title });
        createdId = res.row.id;
        return res.nextDoc;
      });
      if (openPeek && createdId) {
        setPeekRowId(createdId);
      }
    },
    [activeView, onChangeDoc],
  );

  const handleDeleteRows = React.useCallback(
    (rowIds: string[]) => {
      const targetSet = new Set(rowIds);
      onChangeDoc((prev) => ({
        ...prev,
        rows: prev.rows.filter((r) => !targetSet.has(r.id)),
      }));
    },
    [onChangeDoc],
  );

  const handleUpdateView = React.useCallback(
    (patch: Partial<DbView>) => {
      if (!activeView) return;
      onChangeDoc((prev) => ({
        ...prev,
        views: prev.views.map((v) => (v.id === activeView.id ? { ...v, ...patch } : v)),
      }));
    },
    [activeView, onChangeDoc],
  );

  const handleAddView = React.useCallback(
    (type: DbViewType) => {
      const view = makeDatabaseView(type, doc.props);
      onChangeDoc((prev) => ({
        ...prev,
        views: [...prev.views, view],
      }));
      setActiveViewId(view.id);
    },
    [doc.props, onChangeDoc],
  );

  const handleDeleteActiveView = React.useCallback(() => {
    if (!activeView || doc.views.length <= 1) return;
    const nextViews = doc.views.filter((v) => v.id !== activeView.id);
    onChangeDoc((prev) => ({
      ...prev,
      views: prev.views.filter((v) => v.id !== activeView.id),
    }));
    setActiveViewId(nextViews[0]?.id ?? "");
  }, [activeView, doc.views, onChangeDoc]);

  const handleAddProperty = React.useCallback(
    (type: DbPropType) => {
      const id = makeDbUid("p");
      const newProp: DbProperty = {
        id,
        name: DB_PROP_LABELS[type],
        type,
        ...(type === "status"
          ? { options: defaultStatusOptions(), defaultOption: "st_todo" }
          : type === "select" || type === "multi_select"
            ? { options: [] }
            : {}),
        ...(type === "number" || type === "formula" ? { format: "number" } : {}),
        ...(type === "formula" ? { expr: "" } : {}),
        ...(type === "unique_id" ? { prefix: "ID", next: 1 } : {}),
      };

      onChangeDoc((prev) => ({
        ...prev,
        props: [...prev.props, newProp],
        views: prev.views.map((v) => ({
          ...v,
          order: v.order.includes(id) ? v.order : [...v.order, id],
        })),
      }));
    },
    [onChangeDoc],
  );

  const handleUpdateProperty = React.useCallback(
    (propId: string, patch: Partial<DbProperty>) => {
      onChangeDoc((prev) => ({
        ...prev,
        props: prev.props.map((p) => (p.id === propId ? { ...p, ...patch } : p)),
      }));
    },
    [onChangeDoc],
  );

  const handleDeleteProperty = React.useCallback(
    (propId: string) => {
      if (propId === "title") return;
      onChangeDoc((prev) => ({
        ...prev,
        props: prev.props.filter((p) => p.id !== propId),
        views: prev.views.map((v) => ({
          ...v,
          order: v.order.filter((id) => id !== propId),
          hidden: v.hidden.filter((id) => id !== propId),
          filters: v.filters.filter((f) => f.prop !== propId),
          sorts: v.sorts.filter((s) => s.prop !== propId),
          freezeCol: v.freezeCol === propId ? undefined : v.freezeCol,
          group: v.group === propId ? undefined : v.group,
          dateProp: v.dateProp === propId ? undefined : v.dateProp,
        })),
      }));
    },
    [onChangeDoc],
  );

  const handleExportCsv = () => {
    const csv = exportDatabaseToCsv(doc, filteredRows, doc.props);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${doc.title || "database"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportCsvFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    const text = await f.text();
    onChangeDoc((prev) => importCsvIntoDatabase(prev, text));
  };

  const handlePromoteToNote = React.useCallback(
    async (row: DbRow) => {
      if (!onCreateStandaloneNote) return;
      const folder = currentFilePath.includes("/")
        ? currentFilePath.slice(0, currentFilePath.lastIndexOf("/"))
        : "";
      const body = `# ${row.title || "Untitled"}\n\n${row.body || ""}\n`;
      const createdPath = await onCreateStandaloneNote(
        row.title || "Untitled Row Note",
        body,
        folder,
      );
      if (createdPath) {
        onChangeDoc((prev) => ({
          ...prev,
          rows: prev.rows.map((r) => (r.id === row.id ? { ...r, linkedNotePath: createdPath } : r)),
        }));
      }
    },
    [currentFilePath, onChangeDoc, onCreateStandaloneNote],
  );

  const noValueOps = new Set(["empty", "not_empty", "checked", "unchecked"]);
  const groupableProps = doc.props.filter((p) => p.type === "status" || p.type === "select");
  const dateProps = doc.props.filter((p) => p.type === "date");

  return (
    <div className="flex w-full flex-col gap-3.5">
      <input
        ref={csvInputRef}
        type="file"
        accept=".csv,text/csv"
        onChange={(e) => void handleImportCsvFile(e)}
        className="hidden"
      />

      {variant === "page" ? (
        <header className="space-y-1">
          <Input
            value={doc.title}
            onChange={(e) => onChangeDoc((prev) => ({ ...prev, title: e.target.value }))}
            aria-label="Database title"
            className="h-auto border-0 bg-transparent px-0 font-heading text-2xl font-semibold tracking-tight shadow-none focus-visible:ring-0 sm:text-3xl"
          />
          {doc.description && <p className="text-xs text-muted-foreground">{doc.description}</p>}
        </header>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <PikaIcon
              icon={DatabaseIcon}
              className="size-4 shrink-0 text-brand-purple"
              aria-hidden="true"
            />
            <Input
              value={doc.title}
              onChange={(e) => onChangeDoc((prev) => ({ ...prev, title: e.target.value }))}
              aria-label="Inline database title"
              className="h-7 min-w-0 flex-1 border-0 bg-transparent px-1 font-heading text-base font-semibold tracking-tight shadow-none focus-visible:ring-1 focus-visible:ring-brand-purple/40"
            />
            <span className="hidden rounded-md bg-brand-purple-soft px-1.5 py-0.5 text-[10px] font-medium text-brand-purple sm:inline">
              Inline DB · {doc.rows.length} rows
            </span>
          </div>
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => csvInputRef.current?.click()}
              className="h-7 gap-1 px-2 text-[11px] text-muted-foreground"
            >
              <PikaIcon icon={UploadBarUpIcon} className="size-3" aria-hidden="true" />
              <span className="hidden sm:inline">Import</span>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleExportCsv}
              className="h-7 gap-1 px-2 text-[11px] text-muted-foreground"
            >
              <PikaIcon icon={DownloadBarDownIcon} className="size-3" aria-hidden="true" />
              <span className="hidden sm:inline">CSV</span>
            </Button>
            {onRemoveInlineBlock && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Remove inline database"
                title="Remove inline database block"
                onClick={onRemoveInlineBlock}
                className="size-7 text-muted-foreground hover:text-destructive"
              >
                <PikaIcon icon={DeleteDustbin01Icon} className="size-3.5" aria-hidden="true" />
              </Button>
            )}
          </div>
        </div>
      )}

      {/* View Switcher Tabs + Filter / Sort / Automations / Settings / Search / New Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-border/70 pb-2.5">
        <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto pb-0.5">
          {doc.views.map((view) => {
            const active = view.id === activeView?.id;
            const Icon = getDbViewIcon(view.type);
            return (
              <button
                key={view.id}
                type="button"
                onClick={() => setActiveViewId(view.id)}
                className={`inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                  active
                    ? "border-border bg-card text-foreground shadow-xs"
                    : "border-transparent text-muted-foreground hover:bg-surface hover:text-foreground"
                }`}
              >
                <PikaIcon
                  icon={Icon}
                  className={`size-3.5 ${active ? "text-brand-purple" : ""}`}
                  aria-hidden="true"
                />
                <span>{view.name}</span>
              </button>
            );
          })}

          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label="Add view"
              className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-lg px-2 text-xs text-muted-foreground hover:bg-surface hover:text-foreground"
            >
              <PikaIcon icon={PlusIcon} className="size-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Add view</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-40">
              {(Object.keys(DB_VIEW_LABELS) as DbViewType[]).map((type) => (
                <DropdownMenuItem key={type} onClick={() => handleAddView(type)}>
                  {DB_VIEW_LABELS[type]}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Right Toolbar */}
        <div className="flex flex-wrap items-center gap-1">
          {searchOpen && (
            <Input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter rows..."
              aria-label="Search database rows"
              className="h-8 w-36 text-xs"
            />
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Search rows"
            onClick={() => {
              if (searchOpen) setSearchQuery("");
              setSearchOpen((prev) => !prev);
            }}
            className={searchOpen ? "bg-surface text-foreground" : "text-muted-foreground"}
          >
            <PikaIcon icon={SearchIcon} className="size-3.5" aria-hidden="true" />
          </Button>

          {/* Filter Popover */}
          {activeView && (
            <Popover>
              <PopoverTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className={`h-8 gap-1 px-2 text-xs ${
                      activeView.filters.length > 0
                        ? "bg-brand-purple-soft text-brand-purple"
                        : "text-muted-foreground"
                    }`}
                  />
                }
              >
                <PikaIcon icon={FilterFunnelIcon} className="size-3.5" aria-hidden="true" />
                <span>
                  Filter
                  {activeView.filters.length > 0 ? ` (${activeView.filters.length})` : ""}
                </span>
              </PopoverTrigger>
              <PopoverContent
                align="end"
                className="w-[min(26rem,calc(100vw-2rem))] space-y-2.5 p-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-foreground">Filters</span>
                  {activeView.filters.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        handleUpdateView({
                          filterOp: activeView.filterOp === "and" ? "or" : "and",
                        })
                      }
                      className="cursor-pointer rounded border border-border px-2 py-0.5 text-[11px] font-medium hover:bg-surface"
                    >
                      Match: {activeView.filterOp.toUpperCase()}
                    </button>
                  )}
                </div>

                {activeView.filters.map((rule) => {
                  const prop = doc.props.find((p) => p.id === rule.prop) ?? doc.props[0];
                  const kind = getFilterOpKind(prop.type);
                  const ops = FILTER_OPS_BY_KIND[kind];
                  return (
                    <div key={rule.id} className="flex flex-wrap items-center gap-1.5">
                      <select
                        value={rule.prop}
                        aria-label="Filter property"
                        onChange={(e) => {
                          const nextProp = doc.props.find((p) => p.id === e.target.value);
                          const nextOps =
                            FILTER_OPS_BY_KIND[getFilterOpKind(nextProp?.type ?? "text")];
                          handleUpdateView({
                            filters: activeView.filters.map((f) =>
                              f.id === rule.id
                                ? {
                                    ...f,
                                    prop: e.target.value,
                                    op: nextOps[0]?.op ?? "contains",
                                    value: "",
                                  }
                                : f,
                            ),
                          });
                        }}
                        className="h-7 rounded border border-border bg-background px-1.5 text-xs"
                      >
                        {doc.props.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>

                      <select
                        value={rule.op}
                        aria-label="Filter operator"
                        onChange={(e) =>
                          handleUpdateView({
                            filters: activeView.filters.map((f) =>
                              f.id === rule.id ? { ...f, op: e.target.value } : f,
                            ),
                          })
                        }
                        className="h-7 rounded border border-border bg-background px-1.5 text-xs"
                      >
                        {ops.map((item) => (
                          <option key={item.op} value={item.op}>
                            {item.label}
                          </option>
                        ))}
                      </select>

                      {!noValueOps.has(rule.op) &&
                        (isOptionProp(prop.type) ? (
                          <select
                            value={rule.value}
                            aria-label="Filter option"
                            onChange={(e) =>
                              handleUpdateView({
                                filters: activeView.filters.map((f) =>
                                  f.id === rule.id ? { ...f, value: e.target.value } : f,
                                ),
                              })
                            }
                            className="h-7 flex-1 rounded border border-border bg-background px-1.5 text-xs"
                          >
                            <option value="">Any</option>
                            {(prop.options ?? []).map((o) => (
                              <option key={o.id} value={o.id}>
                                {o.name}
                              </option>
                            ))}
                          </select>
                        ) : kind === "date" ? (
                          <select
                            value={rule.value}
                            aria-label="Filter relative date"
                            onChange={(e) =>
                              handleUpdateView({
                                filters: activeView.filters.map((f) =>
                                  f.id === rule.id ? { ...f, value: e.target.value } : f,
                                ),
                              })
                            }
                            className="h-7 flex-1 rounded border border-border bg-background px-1.5 text-xs"
                          >
                            <option value="">Choose date…</option>
                            {Object.entries(DB_RELATIVE_DATES).map(([k, spec]) => (
                              <option key={k} value={k}>
                                {spec.label}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <Input
                            value={rule.value}
                            onChange={(e) =>
                              handleUpdateView({
                                filters: activeView.filters.map((f) =>
                                  f.id === rule.id ? { ...f, value: e.target.value } : f,
                                ),
                              })
                            }
                            placeholder="Value…"
                            className="h-7 flex-1 text-xs"
                          />
                        ))}

                      <button
                        type="button"
                        aria-label="Remove filter"
                        onClick={() =>
                          handleUpdateView({
                            filters: activeView.filters.filter((f) => f.id !== rule.id),
                          })
                        }
                        className="cursor-pointer rounded px-1.5 py-0.5 text-xs text-muted-foreground hover:text-destructive"
                      >
                        ×
                      </button>
                    </div>
                  );
                })}

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    handleUpdateView({
                      filters: [
                        ...activeView.filters,
                        { id: makeDbUid("flt"), prop: "title", op: "contains", value: "" },
                      ],
                    })
                  }
                  className="h-7 w-full text-xs"
                >
                  + Add filter rule
                </Button>
              </PopoverContent>
            </Popover>
          )}

          {/* Sort Popover */}
          {activeView && (
            <Popover>
              <PopoverTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className={`h-8 gap-1 px-2 text-xs ${
                      activeView.sorts.length > 0
                        ? "bg-brand-purple-soft text-brand-purple"
                        : "text-muted-foreground"
                    }`}
                  />
                }
              >
                <PikaIcon icon={FilterHorizontalIcon} className="size-3.5" aria-hidden="true" />
                <span>
                  Sort{activeView.sorts.length > 0 ? ` (${activeView.sorts.length})` : ""}
                </span>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-72 space-y-2.5 p-3">
                <div className="text-xs font-semibold text-foreground">Sort</div>
                {activeView.sorts.map((sort, idx) => (
                  <div key={`${sort.prop}-${idx}`} className="flex items-center gap-1.5">
                    <select
                      value={sort.prop}
                      aria-label="Sort property"
                      onChange={(e) =>
                        handleUpdateView({
                          sorts: activeView.sorts.map((s, i) =>
                            i === idx ? { ...s, prop: e.target.value } : s,
                          ),
                        })
                      }
                      className="h-7 flex-1 rounded border border-border bg-background px-1.5 text-xs"
                    >
                      {doc.props.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        handleUpdateView({
                          sorts: activeView.sorts.map((s, i) =>
                            i === idx ? { ...s, desc: !s.desc } : s,
                          ),
                        })
                      }
                      className="h-7 cursor-pointer rounded border border-border px-2 text-xs hover:bg-surface"
                    >
                      {sort.desc ? "Desc" : "Asc"}
                    </button>
                    <button
                      type="button"
                      aria-label="Remove sort"
                      onClick={() =>
                        handleUpdateView({
                          sorts: activeView.sorts.filter((_, i) => i !== idx),
                        })
                      }
                      className="cursor-pointer rounded px-1.5 text-xs text-muted-foreground hover:text-destructive"
                    >
                      ×
                    </button>
                  </div>
                ))}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    handleUpdateView({
                      sorts: [...activeView.sorts, { prop: "title", desc: false }],
                    })
                  }
                  className="h-7 w-full text-xs"
                >
                  + Add sort
                </Button>
              </PopoverContent>
            </Popover>
          )}

          {/* Automations Popover */}
          <Popover>
            <PopoverTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Database automations"
                  title="Automations"
                  className={
                    (doc.automations?.length ?? 0) > 0
                      ? "text-brand-purple"
                      : "text-muted-foreground"
                  }
                />
              }
            >
              <PikaIcon icon={SparkleAi01Icon} className="size-3.5" aria-hidden="true" />
            </PopoverTrigger>
            <PopoverContent align="end" className="w-72 space-y-2.5 p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-foreground">Automations</span>
                <span className="text-[11px] text-muted-foreground">
                  {(doc.automations ?? []).length} rules
                </span>
              </div>
              {(doc.automations ?? []).length === 0 ? (
                <p className="text-[11px] text-muted-foreground">
                  Add an automatic rule when a row is added or edited.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {(doc.automations ?? []).map((auto) => (
                    <div
                      key={auto.id}
                      className="flex items-center justify-between gap-2 rounded-md border border-border/70 bg-surface/60 px-2 py-1.5 text-xs"
                    >
                      <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={auto.enabled}
                          onChange={(e) =>
                            onChangeDoc((prev) => ({
                              ...prev,
                              automations: (prev.automations ?? []).map((a) =>
                                a.id === auto.id ? { ...a, enabled: e.target.checked } : a,
                              ),
                            }))
                          }
                          className="accent-brand-purple"
                        />
                        <span className="truncate font-medium">{auto.name}</span>
                      </label>
                      <button
                        type="button"
                        aria-label="Delete automation"
                        onClick={() =>
                          onChangeDoc((prev) => ({
                            ...prev,
                            automations: (prev.automations ?? []).filter((a) => a.id !== auto.id),
                          }))
                        }
                        className="cursor-pointer text-muted-foreground hover:text-destructive"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
              {dateProps[0] && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const statusProp = doc.props.find((p) => p.type === "status");
                    const doneOpt = statusProp?.options?.find((o) => o.group === "done");
                    const newRule: DbAutomation =
                      statusProp && doneOpt
                        ? {
                            id: makeDbUid("auto"),
                            name: `When Done → set ${dateProps[0].name} to Today`,
                            enabled: true,
                            trigger: { type: "edit", prop: statusProp.id, to: doneOpt.id },
                            actions: [{ prop: dateProps[0].id, now: true }],
                          }
                        : {
                            id: makeDbUid("auto"),
                            name: `On new row → set ${dateProps[0].name} to Today`,
                            enabled: true,
                            trigger: { type: "add" },
                            actions: [{ prop: dateProps[0].id, now: true }],
                          };
                    onChangeDoc((prev) => ({
                      ...prev,
                      automations: [...(prev.automations ?? []), newRule],
                    }));
                  }}
                  className="h-7 w-full text-xs"
                >
                  + Add smart date automation
                </Button>
              )}
            </PopoverContent>
          </Popover>

          {/* View Settings Popover */}
          {activeView && (
            <Popover>
              <PopoverTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label="View settings"
                    title="View settings"
                    className="text-muted-foreground"
                  />
                }
              >
                <PikaIcon icon={Settings01Icon} className="size-3.5" aria-hidden="true" />
              </PopoverTrigger>
              <PopoverContent align="end" className="w-64 space-y-3 p-3 text-xs">
                <div className="space-y-1">
                  <span className="font-semibold text-foreground">View name</span>
                  <Input
                    value={activeView.name}
                    onChange={(e) => handleUpdateView({ name: e.target.value })}
                    className="h-7 text-xs"
                  />
                </div>

                {activeView.type === "board" && groupableProps.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="font-semibold text-foreground">Group by</span>
                    <select
                      value={activeView.group ?? ""}
                      aria-label="Board group property"
                      onChange={(e) => handleUpdateView({ group: e.target.value })}
                      className="h-7 w-full rounded border border-border bg-background px-2 text-xs"
                    >
                      {groupableProps.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    {doc.props.find((p) => p.id === activeView.group)?.type === "status" && (
                      <label className="flex cursor-pointer items-center gap-1.5 pt-0.5">
                        <input
                          type="checkbox"
                          checked={Boolean(activeView.groupByStatusGroup)}
                          onChange={(e) =>
                            handleUpdateView({ groupByStatusGroup: e.target.checked })
                          }
                          className="accent-brand-purple"
                        />
                        <span>Group by To-do / In progress / Done</span>
                      </label>
                    )}
                  </div>
                )}

                {(activeView.type === "calendar" || activeView.type === "timeline") &&
                  dateProps.length > 0 && (
                    <div className="space-y-1">
                      <span className="font-semibold text-foreground">Date property</span>
                      <select
                        value={activeView.dateProp ?? ""}
                        aria-label="Date property"
                        onChange={(e) => handleUpdateView({ dateProp: e.target.value })}
                        className="h-7 w-full rounded border border-border bg-background px-2 text-xs"
                      >
                        {dateProps.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                {activeView.type === "gallery" && (
                  <div className="space-y-1">
                    <span className="font-semibold text-foreground">Card size</span>
                    <div className="grid grid-cols-3 gap-1">
                      {(["small", "medium", "large"] as const).map((sz) => (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => handleUpdateView({ cardSize: sz })}
                          className={`cursor-pointer rounded border py-1 capitalize ${
                            activeView.cardSize === sz
                              ? "border-brand-purple bg-brand-purple-soft text-brand-purple"
                              : "border-border bg-surface"
                          }`}
                        >
                          {sz}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-1">
                  <span className="font-semibold text-foreground">Visible properties</span>
                  <div className="max-h-36 space-y-1 overflow-y-auto">
                    {doc.props
                      .filter((p) => p.type !== "title")
                      .map((p) => {
                        const visible = !activeView.hidden.includes(p.id);
                        return (
                          <label
                            key={p.id}
                            className="flex cursor-pointer items-center justify-between rounded px-1.5 py-0.5 hover:bg-surface"
                          >
                            <span className="truncate">{p.name}</span>
                            <input
                              type="checkbox"
                              checked={visible}
                              onChange={(e) =>
                                handleUpdateView({
                                  hidden: e.target.checked
                                    ? activeView.hidden.filter((id) => id !== p.id)
                                    : [...activeView.hidden, p.id],
                                })
                              }
                              className="accent-brand-purple"
                            />
                          </label>
                        );
                      })}
                  </div>
                </div>

                {doc.views.length > 1 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleDeleteActiveView}
                    className="h-7 w-full border-destructive/30 text-xs text-destructive hover:bg-destructive/10"
                  >
                    Delete this view
                  </Button>
                )}
              </PopoverContent>
            </Popover>
          )}

          {variant === "page" && (
            <>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Import CSV"
                title="Import CSV into database"
                onClick={() => csvInputRef.current?.click()}
                className="text-muted-foreground"
              >
                <PikaIcon icon={UploadBarUpIcon} className="size-3.5" aria-hidden="true" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Export CSV"
                title="Export filtered rows to CSV"
                onClick={handleExportCsv}
                className="text-muted-foreground"
              >
                <PikaIcon icon={DownloadBarDownIcon} className="size-3.5" aria-hidden="true" />
              </Button>
            </>
          )}

          <Button
            type="button"
            size="sm"
            onClick={() => handleAddRow(undefined, activeView?.type !== "table")}
            className="h-8 gap-1.5 rounded-lg bg-brand-purple px-3 text-xs font-medium text-brand-purple-foreground hover:bg-brand-purple/90"
          >
            <PikaIcon icon={PlusIcon} className="size-3.5" aria-hidden="true" />
            <span>New</span>
          </Button>
        </div>
      </div>

      {/* Active View Body */}
      {activeView?.type === "table" && (
        <DbTableView
          doc={doc}
          view={activeView}
          rows={filteredRows}
          formulaCache={formulaCache}
          vaultFiles={allFiles}
          onUpdateValue={handleUpdateValue}
          onUpdateRowIcon={handleUpdateRowIcon}
          onAddOption={handleAddOption}
          onChangeOptionColor={handleChangeOptionColor}
          onAddRow={() => handleAddRow()}
          onDeleteRows={handleDeleteRows}
          onOpenRow={(id) => setPeekRowId(id)}
          onOpenVaultNote={onOpenWikiLink}
          onResizeColumn={(propId, width) =>
            handleUpdateView({ widths: { ...activeView.widths, [propId]: width } })
          }
          onUpdateView={handleUpdateView}
          onAddProperty={handleAddProperty}
          onUpdateProperty={handleUpdateProperty}
          onDeleteProperty={handleDeleteProperty}
        />
      )}

      {activeView?.type === "board" && (
        <DbBoardView
          doc={doc}
          view={activeView}
          rows={filteredRows}
          formulaCache={formulaCache}
          vaultFiles={allFiles}
          onUpdateValue={handleUpdateValue}
          onAddOption={handleAddOption}
          onChangeOptionColor={handleChangeOptionColor}
          onAddRowWithPreset={(preset) => handleAddRow(preset, true)}
          onOpenRow={(id) => setPeekRowId(id)}
          onOpenVaultNote={onOpenWikiLink}
        />
      )}

      {activeView?.type === "timeline" && (
        <DbTimelineView
          doc={doc}
          view={activeView}
          rows={filteredRows}
          onUpdateValue={handleUpdateValue}
          onUpdateView={handleUpdateView}
          onAddRowWithPreset={(preset) => handleAddRow(preset, true)}
          onOpenRow={(id) => setPeekRowId(id)}
        />
      )}

      {activeView?.type === "chart" && (
        <DbChartView
          doc={doc}
          view={activeView}
          rows={filteredRows}
          formulaCache={formulaCache}
          onUpdateView={handleUpdateView}
        />
      )}

      {activeView?.type === "list" && (
        <DbListView
          doc={doc}
          view={activeView}
          rows={filteredRows}
          formulaCache={formulaCache}
          vaultFiles={allFiles}
          onUpdateValue={handleUpdateValue}
          onAddOption={handleAddOption}
          onChangeOptionColor={handleChangeOptionColor}
          onAddRow={(preset) => handleAddRow(preset, true)}
          onOpenRow={(id) => setPeekRowId(id)}
          onOpenVaultNote={onOpenWikiLink}
        />
      )}

      {activeView?.type === "gallery" && (
        <DbGalleryView
          doc={doc}
          view={activeView}
          rows={filteredRows}
          formulaCache={formulaCache}
          vaultFiles={allFiles}
          onUpdateValue={handleUpdateValue}
          onAddOption={handleAddOption}
          onChangeOptionColor={handleChangeOptionColor}
          onAddRow={(preset) => handleAddRow(preset, true)}
          onOpenRow={(id) => setPeekRowId(id)}
          onOpenVaultNote={onOpenWikiLink}
        />
      )}

      {activeView?.type === "calendar" && (
        <DbCalendarView
          doc={doc}
          view={activeView}
          rows={filteredRows}
          formulaCache={formulaCache}
          vaultFiles={allFiles}
          onUpdateValue={handleUpdateValue}
          onAddOption={handleAddOption}
          onAddRow={(preset) => handleAddRow(preset, true)}
          onOpenRow={(id) => setPeekRowId(id)}
          onOpenVaultNote={onOpenWikiLink}
        />
      )}

      {activeView?.type === "feed" && (
        <DbFeedView
          doc={doc}
          view={activeView}
          rows={filteredRows}
          formulaCache={formulaCache}
          vaultFiles={allFiles}
          onUpdateValue={handleUpdateValue}
          onAddOption={handleAddOption}
          onChangeOptionColor={handleChangeOptionColor}
          onAddRow={() => handleAddRow(undefined, true)}
          onOpenRow={(id) => setPeekRowId(id)}
          onOpenVaultNote={onOpenWikiLink}
        />
      )}

      {activeView?.type === "form" && (
        <DbFormView
          doc={doc}
          view={activeView}
          onSubmitNewRow={(title, preset) => handleAddRow(preset, false, title)}
        />
      )}

      {/* Row Side Peek Drawer */}
      <DbRowPeek
        doc={doc}
        rows={filteredRows}
        activeRowId={peekRowId}
        formulaCache={formulaCache}
        vaultFiles={allFiles}
        settings={settings}
        currentFilePath={currentFilePath}
        onClose={() => setPeekRowId(null)}
        onSelectRow={(id) => setPeekRowId(id)}
        onUpdateRowTitle={(rowId, nextTitle) => handleUpdateValue(rowId, "title", nextTitle)}
        onUpdateValue={handleUpdateValue}
        onUpdateRowBody={(rowId, nextBody) => {
          const now = new Date().toISOString();
          onChangeDoc((prev) => ({
            ...prev,
            rows: prev.rows.map((r) =>
              r.id === rowId ? { ...r, body: nextBody, updatedAt: now } : r,
            ),
          }));
        }}
        onAddOption={handleAddOption}
        onChangeOptionColor={handleChangeOptionColor}
        onDeleteRow={(rowId) => handleDeleteRows([rowId])}
        onPromoteToNote={handlePromoteToNote}
        onOpenVaultNote={onOpenWikiLink}
      />
    </div>
  );
}
